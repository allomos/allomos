//! The automatic heartbeat hook in the app (Task-A03-drama327, approver 2026-12-02): Monitor
//! ready tasks… offers it when a quiet run starts, and the Heartbeat settings show it and remove
//! it. It goes into the taskbag's project folder on this computer (`allomos_store::heartbeat_hook`);
//! each install and removal is recorded in the project's history (command `heartbeat-hook`).

use std::path::{Path, PathBuf};

use allomos_core::Problem;
use allomos_store::heartbeat_hook::{self, State};
use serde::Serialize;

use crate::LOCK_WAIT;

/// What the app shows: the project folder it goes into, and how it stands there.
#[derive(Debug, Serialize)]
pub(crate) struct HeartbeatHook {
    folder: String,
    state: State,
}

fn of(project: &Path) -> HeartbeatHook {
    HeartbeatHook {
        folder: project.display().to_string(),
        state: heartbeat_hook::state(project),
    }
}

fn project_of(root: &Path) -> PathBuf {
    allomos_store::versions::project_folder(root)
}

#[tauri::command(async)]
pub(crate) fn heartbeat_hook_status(root: PathBuf) -> Result<HeartbeatHook, Problem> {
    Ok(of(&project_of(&root)))
}

/// `install` adds the hook (or puts a changed one right), `remove` takes it out; nothing is
/// written or recorded when it already stands that way.
#[tauri::command(async)]
pub(crate) fn heartbeat_hook_apply(
    root: PathBuf,
    action: String,
) -> Result<HeartbeatHook, Problem> {
    apply(&root, &project_of(&root), &action)
}

fn apply(root: &Path, project: &Path, action: &str) -> Result<HeartbeatHook, Problem> {
    let before = heartbeat_hook::state(project);
    let as_text = |s: &State| match s {
        State::Missing => None,
        State::Current => Some(heartbeat_hook::VERSION.into()),
        State::Changed => Some("changed".into()),
    };
    let to = match action {
        "install" if before == State::Current => return Ok(of(project)),
        "install" => Some(heartbeat_hook::VERSION.into()),
        "remove" if before == State::Missing => return Ok(of(project)),
        "remove" => None,
        other => {
            return Err(Problem::WriteFailed {
                path: project.display().to_string(),
                detail: format!("unknown action {other}"),
            });
        }
    };
    let taskbag = allomos_store::plain_path(
        &std::fs::canonicalize(root).unwrap_or_else(|_| root.to_path_buf()),
    );
    let name = allomos_store::saved_owner_name();
    let actor =
        crate::task_commands::app_actor(name.as_deref()).unwrap_or(allomos_store::Actor::APP);
    let lock = allomos_store::Lock::acquire(root, LOCK_WAIT)?;
    let loaded = lock.load();
    let bag = loaded
        .taskbag
        .ok_or_else(|| loaded.issues[0].problem.clone())?;
    let event = actor.event(
        "heartbeat-hook",
        allomos_core::event::Kind::Project,
        Some(&bag.project.id),
        vec![allomos_core::event::Change {
            field: "heartbeat_hook".into(),
            from: as_text(&before),
            to,
            extra: Default::default(),
        }],
    );
    let failed = |e: std::io::Error| Problem::WriteFailed {
        path: heartbeat_hook::settings_path(project).display().to_string(),
        detail: e.to_string(),
    };
    lock.record(&event, |_| {
        if action == "install" {
            heartbeat_hook::install(project, &taskbag).map_err(failed)
        } else {
            heartbeat_hook::remove(project).map_err(failed)
        }
    })?;
    Ok(of(project))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn install_and_remove_are_recorded_once_each() {
        let dir = std::env::temp_dir().join(format!("allomos-desktop-hook-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let root = dir.join(allomos_store::DEFAULT_DIR);
        allomos_store::init(&root, "p", "P").unwrap();
        let project = dir.join("code");
        std::fs::create_dir_all(&project).unwrap();
        let events = || {
            allomos_store::events::list(&root)
                .0
                .into_iter()
                .filter(|e| e.command == "heartbeat-hook")
                .map(|e| (e.changes[0].from.clone(), e.changes[0].to.clone()))
                .collect::<Vec<_>>()
        };
        assert_eq!(
            apply(&root, &project, "install").unwrap().state,
            State::Current
        );
        apply(&root, &project, "install").unwrap();
        assert_eq!(events(), [(None, Some(1.into()))]);
        assert_eq!(
            apply(&root, &project, "remove").unwrap().state,
            State::Missing
        );
        apply(&root, &project, "remove").unwrap();
        assert_eq!(events()[1], (Some(1.into()), None));
        assert_eq!(events().len(), 2);
        assert!(apply(&root, &project, "other").is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
