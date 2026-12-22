//! Code Review… (Task-A03-oar836, approver 2026-12-21): the desktop command behind the task
//! pane's Code Review… button. The interface writes the review prompt (the default wording of
//! 2026-12-21, perhaps edited by the person) and gives it here; the chosen agent is opened in the
//! project folder with it typed in ([`crate::agents::ask`]). Nothing is sent: the person sends it.
//! The review session starts with normal permissions, never quiet mode; the review agent reads the
//! taskbag itself and the review is not written back to the task.

use std::path::PathBuf;

use allomos_core::Problem;

use crate::agents;

/// Open the chosen agent in the project folder of the taskbag at `taskbag` with `request` (written
/// by the interface, perhaps edited by the person) typed in.
#[tauri::command]
pub(crate) fn review_with_agent(
    agent: String,
    taskbag: PathBuf,
    request: String,
) -> Result<(), Problem> {
    let project = allomos_store::versions::project_folder(&taskbag);
    if !project.is_dir() {
        return Err(Problem::StartupNotAFolder {
            path: project.display().to_string(),
        });
    }
    let found = agents::find_agents();
    let Some(chosen) = found.iter().find(|a| a.id == agent) else {
        return Err(Problem::AgentNotFound { agent });
    };
    agents::ask(chosen, &project, &taskbag, &request)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Task-A03-oar836: an agent that was not found is refused in Rust's words, like the other
    /// open-with-agent commands; a taskbag whose project folder is not a folder is reported too.
    #[test]
    fn review_refuses_an_unknown_agent_and_a_missing_project_folder() {
        let dir = std::env::temp_dir().join(format!("allomos-review-{}", std::process::id()));
        std::fs::create_dir_all(dir.join(".allomos/taskbag")).unwrap();
        let taskbag = dir.join(".allomos/taskbag");
        match review_with_agent("no-such-agent".into(), taskbag.clone(), "Review.".into()) {
            Err(Problem::AgentNotFound { agent }) => assert_eq!(agent, "no-such-agent"),
            other => panic!("expected AgentNotFound, got {other:?}"),
        }
        // The taskbag's folder removed: its project folder is no longer a folder.
        std::fs::remove_dir_all(&dir).unwrap();
        match review_with_agent("claude_cli".into(), taskbag, "Review.".into()) {
            Err(Problem::StartupNotAFolder { .. }) => {}
            other => panic!("expected StartupNotAFolder, got {other:?}"),
        }
    }
}
