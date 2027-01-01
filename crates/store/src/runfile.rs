//! The temporary task-execution instruction file (Task-A03-fennel849).
//!
//! When a task is claimed, `alm claim` writes an instruction file for it under the taskbag's
//! `.tmp-briefs/` folder: the rules an agent working that task follows (what the Allomos section
//! in `AGENTS.md` used to hold), plus who holds the task and which session claimed it. The file
//! is never in version control (the taskbag's `.gitignore` keeps `.tmp-*` out). `alm done` and
//! `alm drop` delete the task's own file and sweep the folder of files whose task is finished or
//! whose registered holder is no longer the task's holder.

use super::*;

/// The folder under the taskbag that holds the instruction files. Its name starts with `.tmp-`,
/// so the taskbag's `.gitignore` line keeps it out of version control.
pub const BRIEFS_DIR: &str = ".tmp-briefs";

/// The `.gitignore` entry that keeps the folder out of version control, appended when missing.
const IGNORE_LINE: &str = ".tmp-*";

/// The instruction file of the task `task_id`, in the taskbag at `root`.
pub fn path(root: &Path, task_id: &str) -> PathBuf {
    root.join(BRIEFS_DIR).join(format!("{task_id}.md"))
}

/// Writes the instruction file for a task that was just claimed, and returns its path and whether
/// the taskbag's `.gitignore` was created or had [`IGNORE_LINE`] appended, so the caller can tell
/// the agent to commit that change.
///
/// The file holds the task's registration (its id, holder, claiming session and branches) and the
/// rules for working it: what [`agent_section_for`] prints for the project, so the file always
/// carries this Allomos's section. Writing the file also makes sure the taskbag's `.gitignore`
/// keeps `.tmp-*` out of version control, so the file is never committed.
pub fn write(
    root: &Path,
    task: &Task,
    base: Option<&str>,
    working: Option<&str>,
) -> io::Result<(PathBuf, bool)> {
    let folder = root.join(BRIEFS_DIR);
    fs::create_dir_all(&folder)?;
    let ignore_added = ensure_ignore(root)?;
    let project = versions::project_folder(root);
    let mut text = registration(task, base, working);
    // A separator ends the registration, so the rules below can never read as registration.
    text.push_str("---\n\n");
    text.push_str(&agent_section_for(&project, root));
    let file = path(root, &task.id);
    fs::write(&file, text)?;
    Ok((file, ignore_added))
}

/// The registration header: which task and rule version it is for, who holds the task, which
/// session claimed it, and its branches, so a sweep can tell whose file this is and whether the
/// holder still holds the task.
fn registration(task: &Task, base: Option<&str>, working: Option<&str>) -> String {
    let mut text = format!(
        "# Allomos task instructions: {}\n\n\
An agent working this task follows the rules below, written by `alm claim` when the task was \
claimed. The file is deleted when the task is done or dropped.\n\n\
task: {}\n",
        task.id, task.id
    );
    let title = task.title.lines().collect::<Vec<_>>().join(" ");
    if !title.trim().is_empty() {
        text.push_str(&format!("title: {title}\n"));
    }
    text.push_str(&format!("rules: v{}\n", versions::SECTION_VERSION));
    if let Some(holder) = task.holder.as_deref() {
        text.push_str(&format!("holder: {holder}\n"));
    }
    if let Some(session) = &task.session {
        let mut who = session.agent.as_deref().unwrap_or("").to_string();
        for part in [&session.id, &session.kind, &session.app_session_id] {
            if let Some(p) = part.as_deref().filter(|p| !p.is_empty()) {
                who.push(' ');
                who.push_str(p);
            }
        }
        if !who.trim().is_empty() {
            text.push_str(&format!("session: {}\n", who.trim()));
        }
    }
    if let Some(base) = base.filter(|b| !b.is_empty()) {
        text.push_str(&format!("base: {base}\n"));
    }
    if let Some(working) = working.filter(|w| !w.is_empty()) {
        text.push_str(&format!("working: {working}\n"));
    }
    text.push('\n');
    text
}

/// Appends [`IGNORE_LINE`] to the taskbag's `.gitignore` when it is not there already, so the
/// instruction files are never committed. An existing `.gitignore` is kept as it is; one that is
/// missing is created with Allomos's own default content. Returns whether the file was created or
/// changed, so the caller can tell the agent that a tracked file changed.
fn ensure_ignore(root: &Path) -> io::Result<bool> {
    let file = root.join(".gitignore");
    let text = read_text(&file).unwrap_or_default();
    if text.lines().any(|l| l.trim() == IGNORE_LINE) {
        return Ok(false);
    }
    if text.trim().is_empty() {
        fs::write(&file, super::GITIGNORE)?;
        return Ok(true);
    }
    let gap = if text.ends_with('\n') { "" } else { "\n" };
    let mut f = fs::OpenOptions::new()
        .append(true)
        .create(true)
        .open(&file)?;
    f.write_all(format!("{gap}{IGNORE_LINE}\n").as_bytes())?;
    Ok(true)
}

/// Deletes the instruction file of `task_id` and sweeps the folder: every other file whose task
/// is done or dropped, or whose registered holder is no longer the task's holder, is deleted.
/// A file whose task is gone from the taskbag is kept. Returns the ids of the deleted files.
///
/// The task's own file goes even when it does not parse: `alm done` and `alm drop` run it once
/// the task's own change has gone through, so its file is finished whatever it holds. Called
/// inside the change, while the taskbag still holds its lock.
pub fn finish(root: &Path, bag: &Taskbag, task_id: &str) -> io::Result<Vec<String>> {
    let folder = root.join(BRIEFS_DIR);
    let mut deleted = Vec::new();
    if !folder.is_dir() {
        return Ok(deleted);
    }
    let own = path(root, task_id);
    if own.is_file() {
        fs::remove_file(&own)?;
        deleted.push(task_id.to_string());
    }
    for entry in fs::read_dir(&folder)? {
        let entry = entry?;
        let file = entry.path();
        if file.extension().and_then(|e| e.to_str()) != Some("md") {
            continue;
        }
        let text = match fs::read_to_string(&file) {
            Ok(text) => text,
            Err(_) => continue,
        };
        // Any file whose task is done or dropped goes; so does any file whose registered holder
        // no longer holds the task.
        let stale = match registered(&text) {
            Some((id, holder)) => match ops::find_task(bag, id) {
                Ok(task) => {
                    let finished = task.state == State::Done || task.state == State::Dropped;
                    finished || task.holder.as_deref() != holder
                }
                // The task is gone from the taskbag: keep the file.
                Err(_) => false,
            },
            // No readable registration: keep the file.
            None => false,
        };
        if stale {
            fs::remove_file(&file)?;
            deleted.push(
                file.file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or_default()
                    .to_string(),
            );
        }
    }
    Ok(deleted)
}

/// The task id and registered holder a file registers; the holder is `None` when the file
/// registers none (its task was held by no one when it was written). Only the registration above
/// the `---` separator counts, so the rules below can never read as registration.
fn registered(text: &str) -> Option<(&str, Option<&str>)> {
    let mut task = None;
    let mut holder = None;
    for line in text.lines() {
        if line.trim() == "---" {
            break;
        }
        if let Some(v) = line.strip_prefix("task:") {
            task = Some(v.trim());
        } else if let Some(v) = line.strip_prefix("holder:") {
            holder = Some(v.trim());
        }
    }
    Some((task?, holder))
}

#[cfg(test)]
mod tests {
    use super::*;
    use allomos_core::AgentSession;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn tmp(name: &str) -> PathBuf {
        let n = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let p = std::env::temp_dir().join(format!("allomos-test-{name}-{n}"));
        fs::create_dir_all(&p).unwrap();
        p
    }

    fn task(id: &str, state: State, holder: Option<&str>, session: Option<&str>) -> Task {
        Task {
            id: id.to_string(),
            title: format!("Task {id}"),
            area: "A01".to_string(),
            state,
            labels: Vec::new(),
            holder: holder.map(str::to_string),
            waiting_on: None,
            who: None,
            blocked_by: Vec::new(),
            next_dependency: None,
            iteration: None,
            difficulty: None,
            handoff_note: None,
            without_human_check: None,
            human_check_steps: None,
            folders: Vec::new(),
            session: session.map(|s| AgentSession {
                agent: Some("claude-code".to_string()),
                id: Some(s.to_string()),
                ..Default::default()
            }),
            heartbeat: None,
            handover_request: None,
            extra: Default::default(),
            description: String::new(),
        }
    }

    /// A taskbag with one in-progress task held by `holder`, whose session is `session`.
    fn held_taskbag(base: &Path, holder: &str, session: Option<&str>) -> (PathBuf, Taskbag) {
        let root = base.join(".allomos/taskbag");
        init(&root, "p", "P").unwrap();
        let mut bag = load(&root).taskbag.unwrap();
        bag.tasks
            .push(task("A01-1", State::InProgress, Some(holder), session));
        (root, bag)
    }

    #[test]
    fn write_creates_the_file_with_its_registration_and_the_rules() {
        let base = tmp("runfile-write");
        let (root, bag) = held_taskbag(&base, "claude/sess", Some("local_1"));
        let held = bag.tasks[0].clone();
        let (file, ignore_added) = write(&root, &held, Some("main"), Some("claude/work")).unwrap();
        assert_eq!(file, root.join(BRIEFS_DIR).join("A01-1.md"));
        assert!(!ignore_added, "the .gitignore already keeps the line");
        let text = fs::read_to_string(&file).unwrap();
        assert!(
            text.starts_with("# Allomos task instructions: A01-1\n"),
            "{text}"
        );
        assert!(text.contains("task: A01-1\n"));
        assert!(text.contains("title: Task A01-1\n"));
        assert!(text.contains(&format!("rules: v{}\n", versions::SECTION_VERSION)));
        assert!(text.contains("holder: claude/sess\n"));
        assert!(text.contains("session: claude-code local_1\n"));
        assert!(text.contains("base: main\n"));
        assert!(text.contains("working: claude/work\n"));
        // The rules an agent working the task follows: this Allomos's section.
        assert!(text.contains(AGENT_SECTION_HEADING), "{text}");
        assert!(text.contains("alm claim"), "{text}");
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn write_overwrites_and_updates_the_registration_on_a_new_claim() {
        let base = tmp("runfile-reclaim");
        let (root, bag) = held_taskbag(&base, "claude/old", Some("old_id"));
        let held = bag.tasks[0].clone();
        write(&root, &held, None, None).unwrap();
        // A new claim by another session: the file is rewritten with the new holder.
        let next = task(
            "A01-1",
            State::InProgress,
            Some("claude/new"),
            Some("new_id"),
        );
        let (file, _) = write(&root, &next, Some("main"), Some("claude/new-work")).unwrap();
        let text = fs::read_to_string(&file).unwrap();
        assert!(text.contains("holder: claude/new\n"));
        assert!(text.contains("session: claude-code new_id\n"));
        assert!(text.contains("working: claude/new-work\n"));
        assert!(!text.contains("claude/old"), "{text}");
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn write_keeps_the_gitignore_out_of_version_control() {
        let base = tmp("runfile-ignore");
        let (root, bag) = held_taskbag(&base, "claude/sess", None);
        // A taskbag whose .gitignore has the line already: kept as it is, nothing appended.
        fs::write(
            root.join(".gitignore"),
            "# Allomos's own working files. Never commit them.\n.lock\n.tmp-*\n",
        )
        .unwrap();
        write(&root, &bag.tasks[0], None, None).unwrap();
        assert_eq!(
            fs::read_to_string(root.join(".gitignore")).unwrap(),
            "# Allomos's own working files. Never commit them.\n.lock\n.tmp-*\n"
        );
        // One without the line: it is appended once, earlier content kept, and the caller is
        // told the tracked file changed.
        fs::write(root.join(".gitignore"), "other\n").unwrap();
        assert!(
            write(&root, &bag.tasks[0], None, None).unwrap().1,
            "appended: reported"
        );
        assert_eq!(
            fs::read_to_string(root.join(".gitignore")).unwrap(),
            "other\n.tmp-*\n"
        );
        assert!(
            !write(&root, &bag.tasks[0], None, None).unwrap().1,
            "never twice"
        );
        assert_eq!(
            fs::read_to_string(root.join(".gitignore")).unwrap(),
            "other\n.tmp-*\n",
            "never twice"
        );
        // A CRLF checkout still counts: the line is there, nothing appended.
        fs::write(root.join(".gitignore"), "other\r\n.tmp-*\r\n").unwrap();
        assert!(
            !write(&root, &bag.tasks[0], None, None).unwrap().1,
            "CRLF counts"
        );
        assert_eq!(
            fs::read_to_string(root.join(".gitignore")).unwrap(),
            "other\r\n.tmp-*\r\n"
        );
        // No .gitignore at all: it is created with Allomos's own content, and reported.
        fs::remove_file(root.join(".gitignore")).unwrap();
        assert!(
            write(&root, &bag.tasks[0], None, None).unwrap().1,
            "created: reported"
        );
        assert_eq!(
            fs::read_to_string(root.join(".gitignore")).unwrap(),
            super::GITIGNORE
        );
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn finish_deletes_the_tasks_own_file_and_reports_it() {
        let base = tmp("runfile-finish");
        let (root, mut bag) = held_taskbag(&base, "claude/sess", None);
        write(&root, &bag.tasks[0], None, None).unwrap();
        let mut done = bag.tasks[0].clone();
        done.state = State::Done;
        bag.tasks[0] = done;
        assert_eq!(
            finish(&root, &bag, "A01-1").unwrap(),
            vec!["A01-1".to_string()]
        );
        assert!(!path(&root, "A01-1").exists());
        // No file at all: nothing to delete, no error.
        assert!(finish(&root, &bag, "A01-1").unwrap().is_empty());
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn finish_sweeps_finished_and_stale_files_and_keeps_the_rest() {
        let base = tmp("runfile-sweep");
        let (root, mut bag) = held_taskbag(&base, "claude/current", None);
        // A second task, done, held by someone else: its file goes.
        let finished = task("A01-2", State::Done, Some("claude/old"), None);
        // A third task, dropped: its file goes.
        let dropped = task("A01-3", State::Dropped, None, None);
        // A fourth task, still held by the same session that registered its file: it stays.
        let kept = task("A01-4", State::InProgress, Some("claude/current"), None);
        // A fifth task, still in progress but held by a different session than the file's
        // registration: its file goes as stale.
        let stale = task("A01-5", State::InProgress, Some("claude/other"), None);
        let stale_file = task("A01-5", State::InProgress, Some("claude/was"), None);
        // A file whose task is gone from the taskbag: it stays.
        let gone = task("A01-9", State::InProgress, Some("claude/anyone"), None);
        bag.tasks.push(finished.clone());
        bag.tasks.push(dropped.clone());
        bag.tasks.push(kept.clone());
        bag.tasks.push(stale.clone());
        // The task whose own file finishes it: its file is written, then its task is done.
        write(&root, &bag.tasks[0], None, None).unwrap();
        bag.tasks[0].state = State::Done;
        for written in [&finished, &dropped, &kept, &stale_file, &gone] {
            write(&root, written, None, None).unwrap();
        }
        let mut deleted = finish(&root, &bag, "A01-1").unwrap();
        deleted.sort();
        assert_eq!(deleted, vec!["A01-1", "A01-2", "A01-3", "A01-5"]);
        assert!(
            !path(&root, "A01-1").exists(),
            "the finished task's own file goes"
        );
        assert!(!path(&root, "A01-2").exists(), "a done task's file goes");
        assert!(!path(&root, "A01-3").exists(), "a dropped task's file goes");
        assert!(!path(&root, "A01-5").exists(), "a stale holder's file goes");
        assert!(
            path(&root, "A01-4").exists(),
            "the same holder's file stays"
        );
        assert!(path(&root, "A01-9").exists(), "a gone task's file stays");
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn finish_deletes_a_file_whose_registered_holder_no_longer_holds_the_task() {
        let base = tmp("runfile-stale");
        let (root, bag) = held_taskbag(&base, "claude/new", None);
        // The file was written when "claude/old" held the task; now another session holds it.
        let old = task("A01-1", State::InProgress, Some("claude/old"), None);
        write(&root, &old, None, None).unwrap();
        let deleted = finish(&root, &bag, "A01-1").unwrap();
        assert_eq!(deleted, vec!["A01-1".to_string()]);
        assert!(!path(&root, "A01-1").exists());
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn finish_deletes_the_tasks_own_file_even_when_it_does_not_parse() {
        let base = tmp("runfile-corrupt");
        let (root, bag) = held_taskbag(&base, "claude/sess", None);
        fs::create_dir_all(root.join(BRIEFS_DIR)).unwrap();
        fs::write(path(&root, "A01-1"), "garbage without a registration\n").unwrap();
        let deleted = finish(&root, &bag, "A01-1").unwrap();
        assert_eq!(deleted, vec!["A01-1".to_string()]);
        assert!(!path(&root, "A01-1").exists());
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn only_the_registration_above_the_separator_counts() {
        let text = "task: A01-1\nholder: claude/x\n---\n\n## Tasks: Allomos (v56)\n\ntask: A01-2\nholder: claude/y\n";
        assert_eq!(registered(text), Some(("A01-1", Some("claude/x"))));
    }

    #[test]
    fn finish_keeps_files_it_cannot_read_and_files_that_are_not_markdown() {
        let base = tmp("runfile-unreadable");
        let (root, bag) = held_taskbag(&base, "claude/sess", None);
        fs::create_dir_all(root.join(BRIEFS_DIR)).unwrap();
        fs::write(
            root.join(BRIEFS_DIR).join("junk.md"),
            "not a registration at all\n",
        )
        .unwrap();
        fs::write(
            root.join(BRIEFS_DIR).join("notes.txt"),
            "task: A01-1\nholder: nobody\n",
        )
        .unwrap();
        let deleted = finish(&root, &bag, "A01-1").unwrap();
        assert!(deleted.is_empty(), "{deleted:?}");
        assert!(root.join(BRIEFS_DIR).join("junk.md").exists());
        assert!(root.join(BRIEFS_DIR).join("notes.txt").exists());
        fs::remove_dir_all(&base).unwrap();
    }
}
