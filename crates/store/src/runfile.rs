//! The temporary task-execution instruction file (Task-A03-fennel849; JSON since
//! Task-A03-linden253, approver 2027-01-02).
//!
//! The instruction file for a task lives under the taskbag's `.tmp-briefs/` folder, and two
//! writers complete it in turn (Task-A03-iron206, approver 2027-01-02). Before a claim, the app's
//! "Work on it…" and the monitor write the **pre-claim** part with [`prepare`]: a JSON document
//! with the task's id, title and the rules an agent working that task follows (what [`write`]
//! also carries), and no registration. `alm claim` then completes the **same** file with
//! [`write`]: the registration fields (its holder, claiming session, branches) join the ones
//! already there, and no second file is made.
//!
//! The file is JSON: the registration fields (its task id, title, rule version, holder, claiming
//! session, branches and where the taskbag is) are structured, so a later feature can tell whose
//! file this is and whether the holder still holds the task, and its `instructions` string holds
//! the rules an agent working that task follows (what the Allomos section in `AGENTS.md` used to
//! hold), kept exactly as they are. The file is never in version control (the taskbag's
//! `.gitignore` keeps `.tmp-*` out). Any change that finishes or drops a task deletes its own file
//! and sweeps the folder of files whose task is finished or whose registered holder is no longer
//! the task's holder: the sweep hangs on the store's shared change ([`super::tasks`]), so
//! `alm done` / `alm drop` and the app's own edits do it alike (Task-A03-zephyr894, approver
//! 2027-01-02). A pre-claim file left behind when the claim never happens (refused, push failed,
//! window closed) registers no holder, so the sweep keeps it while its task is unheld and deletes
//! it once the task is done or dropped — one file per task, never piling up.

use super::*;
use serde_json::{Map, Value, json};

/// The folder under the taskbag that holds the instruction files. Its name starts with `.tmp-`,
/// so the taskbag's `.gitignore` line keeps it out of version control.
pub const BRIEFS_DIR: &str = ".tmp-briefs";

/// The `.gitignore` entry that keeps the folder out of version control, appended when missing.
const IGNORE_LINE: &str = ".tmp-*";

/// The instruction file of the task `task_id`, in the taskbag at `root`.
pub fn path(root: &Path, task_id: &str) -> PathBuf {
    root.join(BRIEFS_DIR).join(format!("{task_id}.json"))
}

/// Writes the instruction file for a task that was just claimed, and returns its path and whether
/// the taskbag's `.gitignore` was created or had [`IGNORE_LINE`] appended, so the caller can tell
/// the agent to commit that change.
///
/// The file is JSON: the task's registration (its id, title, rule version, holder, claiming
/// session, branches and where the taskbag is) as structured fields, plus the rules for working
/// it exactly as [`agent_section_for`] prints them, in the `instructions` string. Writing the
/// file also makes sure the taskbag's `.gitignore` keeps `.tmp-*` out of version control, so the
/// file is never committed.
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
    let doc = registration(task, base, working, root, &project);
    let text = serde_json::to_string_pretty(&doc)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    let file = path(root, &task.id);
    fs::write(&file, format!("{text}\n"))?;
    Ok((file, ignore_added))
}

/// Writes the **pre-claim** part of the task's instruction file (Task-A03-iron206), and returns
/// its path and whether the taskbag's `.gitignore` was created or had [`IGNORE_LINE`] appended.
///
/// The app's "Work on it…" and the monitor call this before a claim, so the request they type can
/// name the file's path: the agent reads it and follows it, then claims. The file carries the task
/// (its id, title, rule version and the rules), and **no registration** — no holder, session or
/// branches. `alm claim` later completes the same file with [`write`], adding the registration; no
/// second file is made (the path is [`path`], keyed by the task id alone). Writing also makes sure
/// the taskbag's `.gitignore` keeps `.tmp-*` out of version control, as [`write`] does.
pub fn prepare(root: &Path, task: &Task) -> io::Result<(PathBuf, bool)> {
    let folder = root.join(BRIEFS_DIR);
    fs::create_dir_all(&folder)?;
    let ignore_added = ensure_ignore(root)?;
    let project = versions::project_folder(root);
    let doc = pre_registration(task, root, &project);
    let text = serde_json::to_string_pretty(&doc)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    let file = path(root, &task.id);
    fs::write(&file, format!("{text}\n"))?;
    Ok((file, ignore_added))
}

/// The fields every instruction file carries before the registration (Task-A03-iron206): which
/// task and rule version it is for. The pre-claim file ([`prepare`]) carries these too, so the
/// sweep can read its `task` field even before a claim registers a holder.
fn head(task: &Task, doc: &mut Map<String, Value>) {
    doc.insert("task".to_string(), json!(task.id));
    let title = task.title.lines().collect::<Vec<_>>().join(" ");
    if !title.trim().is_empty() {
        doc.insert("title".to_string(), json!(title));
    }
    doc.insert(
        "rules".to_string(),
        json!(format!("v{}", versions::SECTION_VERSION)),
    );
}

/// The fields every instruction file carries after the registration: where the taskbag is (one
/// pointer line, never a copy of what the taskbag holds, so the repositories an agent needs are
/// read from the taskbag's own `project-notes.md`, approver 2027-01-02, Task-A03-linden253), and
/// the rules, kept exactly as [`agent_section_for`] prints them.
fn tail(root: &Path, project: &Path, doc: &mut Map<String, Value>) {
    doc.insert(
        "taskbag".to_string(),
        json!(plain_path(root).display().to_string()),
    );
    doc.insert(
        "instructions".to_string(),
        json!(agent_section_for(project, root)),
    );
}

/// The instruction file's document: [`head`] (which task and rule version it is for), the
/// registration (who holds the task, which session claimed it, its branches), then [`tail`] (where
/// the taskbag is and the rules). A sweep reads only the `task` and `holder` fields.
fn registration(
    task: &Task,
    base: Option<&str>,
    working: Option<&str>,
    root: &Path,
    project: &Path,
) -> Value {
    let mut doc = Map::new();
    head(task, &mut doc);
    if let Some(holder) = task.holder.as_deref() {
        doc.insert("holder".to_string(), json!(holder));
    }
    if let Some(session) = &task.session {
        let mut who = Map::new();
        for (field, part) in [
            ("agent", session.agent.as_deref()),
            ("id", session.id.as_deref()),
            ("kind", session.kind.as_deref()),
            ("app_session_id", session.app_session_id.as_deref()),
        ] {
            if let Some(p) = part.filter(|p| !p.is_empty()) {
                who.insert((*field).to_string(), json!(p));
            }
        }
        if !who.is_empty() {
            doc.insert("session".to_string(), Value::Object(who));
        }
    }
    if let Some(base) = base.filter(|b| !b.is_empty()) {
        doc.insert("base".to_string(), json!(base));
    }
    if let Some(working) = working.filter(|w| !w.is_empty()) {
        doc.insert("working".to_string(), json!(working));
    }
    tail(root, project, &mut doc);
    Value::Object(doc)
}

/// The pre-claim file's document (Task-A03-iron206): [`head`] and [`tail`], with no registration
/// between them — no holder, session or branches. `alm claim` completes the same file with
/// [`registration`], so the registration fields join the ones already there.
fn pre_registration(task: &Task, root: &Path, project: &Path) -> Value {
    let mut doc = Map::new();
    head(task, &mut doc);
    tail(root, project, &mut doc);
    Value::Object(doc)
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
/// The task's own file goes even when it does not parse: a change runs it once the task's own
/// change has gone through, so its file is finished whatever it holds. Called inside the change,
/// while the taskbag still holds its lock, by the store's shared change for every task that became
/// done or dropped (Task-A03-zephyr894).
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
        if file.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        let text = match fs::read_to_string(&file) {
            Ok(text) => text,
            Err(_) => continue,
        };
        // Any file whose task is done or dropped goes; so does any file whose registered holder
        // no longer holds the task.
        let stale = match registered(&text) {
            Some((id, holder)) => match ops::find_task(bag, &id) {
                Ok(task) => {
                    let finished = task.state == State::Done || task.state == State::Dropped;
                    finished || task.holder.as_deref() != holder.as_deref()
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
/// registers none (its task was held by no one when it was written). The file is JSON
/// (Task-A03-linden253): only its `task` and `holder` fields count. A file that does not parse
/// as JSON, or holds no `task` field, is `None`, and the sweep keeps it.
fn registered(text: &str) -> Option<(String, Option<String>)> {
    let doc: Value = serde_json::from_str(text).ok()?;
    let task = doc.get("task")?.as_str()?.to_string();
    let holder = doc
        .get("holder")
        .and_then(|h| h.as_str())
        .map(str::to_string);
    Some((task, holder))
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
        assert_eq!(file, root.join(BRIEFS_DIR).join("A01-1.json"));
        assert!(!ignore_added, "the .gitignore already keeps the line");
        let text = fs::read_to_string(&file).unwrap();
        // Task-A03-linden253: the file is valid JSON, and its registration fields are readable.
        let doc: Value = serde_json::from_str(&text).unwrap_or_else(|e| panic!("{e}: {text}"));
        assert_eq!(doc["task"], json!("A01-1"));
        assert_eq!(doc["title"], json!("Task A01-1"));
        assert_eq!(
            doc["rules"],
            json!(format!("v{}", versions::SECTION_VERSION))
        );
        assert_eq!(doc["holder"], json!("claude/sess"));
        assert_eq!(doc["session"]["agent"], json!("claude-code"));
        assert_eq!(doc["session"]["id"], json!("local_1"));
        assert_eq!(doc["base"], json!("main"));
        assert_eq!(doc["working"], json!("claude/work"));
        // Where the taskbag is: one pointer line to the taskbag itself, never a copy of it.
        assert_eq!(
            doc["taskbag"],
            json!(plain_path(&root).display().to_string())
        );
        // The rules an agent working the task follows: this Allomos's section, kept as it is.
        let rules = doc["instructions"].as_str().unwrap();
        assert!(rules.contains(AGENT_SECTION_HEADING), "{rules}");
        assert!(rules.contains("alm claim"), "{rules}");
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
        let doc: Value = serde_json::from_str(&text).unwrap();
        assert_eq!(doc["holder"], json!("claude/new"));
        assert_eq!(doc["session"]["id"], json!("new_id"));
        assert_eq!(doc["working"], json!("claude/new-work"));
        assert!(!text.contains("claude/old"), "{text}");
        fs::remove_dir_all(&base).unwrap();
    }

    /// Task-A03-iron206 (criterion b): the pre-claim file carries the task, its title, the rule
    /// version, where the taskbag is and the rules — and NO registration.
    #[test]
    fn prepare_writes_the_pre_claim_part_without_registration() {
        let base = tmp("runfile-prepare");
        let (root, _bag) = held_taskbag(&base, "nobody", None);
        let ready = task("A01-1", State::Ready, None, None);
        let (file, ignore_added) = prepare(&root, &ready).unwrap();
        assert_eq!(
            file,
            path(&root, "A01-1"),
            "same source as the claim's path"
        );
        assert!(!ignore_added, "the .gitignore already keeps the line");
        let text = fs::read_to_string(&file).unwrap();
        let doc: Value = serde_json::from_str(&text).unwrap_or_else(|e| panic!("{e}: {text}"));
        assert_eq!(doc["task"], json!("A01-1"));
        assert_eq!(doc["title"], json!("Task A01-1"));
        assert_eq!(
            doc["rules"],
            json!(format!("v{}", versions::SECTION_VERSION))
        );
        assert_eq!(
            doc["taskbag"],
            json!(plain_path(&root).display().to_string())
        );
        assert!(
            doc["instructions"]
                .as_str()
                .unwrap()
                .contains(AGENT_SECTION_HEADING)
        );
        assert!(doc.get("holder").is_none(), "no holder before the claim");
        assert!(doc.get("session").is_none(), "no session before the claim");
        assert!(doc.get("base").is_none(), "no base before the claim");
        assert!(
            doc.get("working").is_none(),
            "no working branch before the claim"
        );
        fs::remove_dir_all(&base).unwrap();
    }

    /// Task-A03-iron206 (criterion b): `alm claim`'s write completes the SAME file — the
    /// registration joins what `prepare` already wrote, and no second file appears.
    #[test]
    fn claim_completes_the_same_file_prepare_wrote() {
        let base = tmp("runfile-prepare-claim");
        let (root, _bag) = held_taskbag(&base, "claude/new", Some("new_id"));
        let ready = task("A01-1", State::Ready, None, None);
        let (pre_file, _) = prepare(&root, &ready).unwrap();
        let held = task(
            "A01-1",
            State::InProgress,
            Some("claude/new"),
            Some("new_id"),
        );
        let (claim_file, _) = write(&root, &held, Some("main"), Some("claude/new")).unwrap();
        assert_eq!(pre_file, claim_file, "the claim completes the same file");
        let text = fs::read_to_string(&claim_file).unwrap();
        let doc: Value = serde_json::from_str(&text).unwrap();
        assert_eq!(
            doc["task"],
            json!("A01-1"),
            "the pre-claim part is still there"
        );
        assert_eq!(doc["title"], json!("Task A01-1"));
        assert_eq!(
            doc["holder"],
            json!("claude/new"),
            "the registration is completed"
        );
        assert_eq!(doc["session"]["id"], json!("new_id"));
        assert_eq!(doc["base"], json!("main"));
        assert_eq!(doc["working"], json!("claude/new"));
        let one_file = fs::read_dir(root.join(BRIEFS_DIR))
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| e.path().extension().and_then(|x| x.to_str()) == Some("json"))
            .count();
        assert_eq!(one_file, 1, "no second file");
        fs::remove_dir_all(&base).unwrap();
    }

    /// Task-A03-iron206 (criterion c): a file `prepare` left behind when the claim never happens
    /// registers no holder, so the existing sweep keeps it while the task is unheld and deletes it
    /// once the task is done or dropped; a re-prepare overwrites the same file, so files never
    /// pile up.
    #[test]
    fn a_prepare_leftover_is_kept_unheld_and_swept_once_done_or_dropped() {
        let base = tmp("runfile-prepare-leftover");
        let (root, mut bag) = held_taskbag(&base, "claude/current", None);
        // A second task, ready, whose pre-claim file the launch wrote; the bag keeps A01-1.
        bag.tasks.push(task("A01-8", State::Ready, None, None));
        bag.tasks.push(task("A01-9", State::Ready, None, None));
        let ready = bag.tasks[1].clone();
        prepare(&root, &ready).unwrap();
        // The claim never happens: A01-9's change runs the sweep — the leftover stays, its task
        // still exists and holds no one different from its registration.
        finish(&root, &bag, "A01-9").unwrap();
        assert!(
            path(&root, "A01-8").exists(),
            "kept while the task is unheld"
        );
        // Launching again overwrites the same file: still one file.
        prepare(&root, &ready).unwrap();
        let one_file = fs::read_dir(root.join(BRIEFS_DIR)).unwrap().count();
        assert_eq!(one_file, 1, "one file per task, never piling up");
        // The task becomes done: its change deletes the leftover.
        let mut done = ready.clone();
        done.state = State::Done;
        bag.tasks.push(done);
        finish(&root, &bag, "A01-8").unwrap();
        assert!(
            !path(&root, "A01-8").exists(),
            "a done task's leftover goes"
        );
        // Same for a dropped task.
        prepare(&root, &ready).unwrap();
        let mut dropped = ready.clone();
        dropped.state = State::Dropped;
        bag.tasks.push(dropped);
        finish(&root, &bag, "A01-8").unwrap();
        assert!(
            !path(&root, "A01-8").exists(),
            "a dropped task's leftover goes"
        );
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
    fn registered_reads_the_json_registration_fields() {
        // Task-A03-linden253: the sweep reads the JSON `task` and `holder` fields; text that
        // looks like the registration inside the rules does not count, and so does not parse.
        assert_eq!(
            registered(
                "{\"task\":\"A01-1\",\"holder\":\"claude/x\",\"instructions\":\"task: A01-2\\nholder: claude/y\\n\"}"
            ),
            Some(("A01-1".to_string(), Some("claude/x".to_string())))
        );
        // No holder registered: the holder is `None`.
        assert_eq!(
            registered("{\"task\":\"A01-1\"}"),
            Some(("A01-1".to_string(), None))
        );
        // Not JSON at all, or JSON without a `task` field: the sweep keeps the file.
        assert_eq!(registered("task: A01-1\nholder: claude/x\n"), None);
        assert_eq!(registered("{\"holder\":\"claude/x\"}"), None);
        assert_eq!(registered("[1, 2]"), None);
    }

    #[test]
    fn finish_keeps_files_it_cannot_read_and_files_that_are_not_json() {
        let base = tmp("runfile-unreadable");
        let (root, bag) = held_taskbag(&base, "claude/sess", None);
        fs::create_dir_all(root.join(BRIEFS_DIR)).unwrap();
        // JSON that holds no registration: kept.
        fs::write(
            root.join(BRIEFS_DIR).join("junk.json"),
            "{\"holder\":\"claude/x\"}\n",
        )
        .unwrap();
        // Text that is not JSON: kept.
        fs::write(
            root.join(BRIEFS_DIR).join("junk2.json"),
            "task: A01-1\nholder: claude/x\n",
        )
        .unwrap();
        // The old Markdown registration format: not this taskbag's format any more, kept.
        fs::write(
            root.join(BRIEFS_DIR).join("notes.txt"),
            "task: A01-1\nholder: nobody\n",
        )
        .unwrap();
        let deleted = finish(&root, &bag, "A01-1").unwrap();
        assert!(deleted.is_empty(), "{deleted:?}");
        assert!(root.join(BRIEFS_DIR).join("junk.json").exists());
        assert!(root.join(BRIEFS_DIR).join("junk2.json").exists());
        assert!(root.join(BRIEFS_DIR).join("notes.txt").exists());
        fs::remove_dir_all(&base).unwrap();
    }
}
