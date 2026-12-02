//! The automatic heartbeat for Claude Code (Task-A03-drama327, approver 2026-12-02): a hook that
//! runs after each step of a Claude Code (or Magpie Claude) session started in the project
//! folder, so a session holding a monitored task beats and shares its beat without having to
//! remember (`alm guide agent-files`, step 5). The app offers it when a quiet monitor run starts,
//! and its Heartbeat settings remove it.
//!
//! It lives on this computer only: the script in `<project>/.claude/allomos-heartbeat.sh` and one
//! `PostToolUse` entry in `<project>/.claude/settings.local.json`, Claude Code's settings for this
//! computer. Removing it takes out only that entry and the script; the person's other settings stay.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;
use serde_json::{Map, Value, json};

/// The script's version; raise it, and its first comment line, whenever the script changes.
pub const VERSION: u32 = 1;

/// The script's file name; also how the hook entry is told from the person's own.
pub const SCRIPT_NAME: &str = "allomos-heartbeat.sh";

/// The script this Allomos writes.
pub fn script_text() -> &'static str {
    include_str!("heartbeat_hook.sh")
}

/// Where the script goes in the project folder.
pub fn script_path(project: &Path) -> PathBuf {
    project.join(".claude").join(SCRIPT_NAME)
}

/// Claude Code's settings for this computer in the project folder.
pub fn settings_path(project: &Path) -> PathBuf {
    project.join(".claude").join("settings.local.json")
}

/// How the hook stands in a project folder.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum State {
    /// Neither the entry nor the script.
    Missing,
    /// The entry and this version's script.
    Current,
    /// Partly there, or an older or changed script: installing puts it right.
    Changed,
}

/// The command Claude Code runs: the script, given the taskbag's full path.
pub fn command(project: &Path, taskbag: &Path) -> String {
    format!(
        "bash {} {}",
        quoted(&script_path(project).display().to_string()),
        quoted(&taskbag.display().to_string())
    )
}

fn quoted(s: &str) -> String {
    format!("'{}'", s.replace('\'', r"'\''"))
}

fn is_ours(hook: &Value) -> bool {
    hook.get("command")
        .and_then(Value::as_str)
        .is_some_and(|c| c.contains(SCRIPT_NAME))
}

/// Read the settings file: an empty object when there is none. A file that is not a JSON object
/// is an error, so it is never overwritten.
fn read_settings(path: &Path) -> io::Result<Map<String, Value>> {
    let text = match fs::read_to_string(path) {
        Ok(t) => t,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Map::new()),
        Err(e) => return Err(e),
    };
    if text.trim().is_empty() {
        return Ok(Map::new());
    }
    match serde_json::from_str::<Value>(&text) {
        Ok(Value::Object(m)) => Ok(m),
        _ => Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "not a JSON object; fix or remove the file first",
        )),
    }
}

fn has_entry(settings: &Map<String, Value>) -> bool {
    settings
        .get("hooks")
        .and_then(|h| h.get("PostToolUse"))
        .and_then(Value::as_array)
        .is_some_and(|groups| {
            groups.iter().any(|g| {
                g.get("hooks")
                    .and_then(Value::as_array)
                    .is_some_and(|hs| hs.iter().any(is_ours))
            })
        })
}

/// The hook's state in `project`.
pub fn state(project: &Path) -> State {
    let entry = read_settings(&settings_path(project))
        .map(|s| has_entry(&s))
        .unwrap_or(false);
    let script = fs::read_to_string(script_path(project)).ok();
    match (entry, script) {
        (false, None) => State::Missing,
        (true, Some(s)) if s == script_text() => State::Current,
        _ => State::Changed,
    }
}

/// Take Allomos's hook out of the settings, leaving everything else; empty groups and lists it
/// leaves behind go too.
fn without_ours(mut settings: Map<String, Value>) -> Map<String, Value> {
    if let Some(Value::Object(hooks)) = settings.get_mut("hooks") {
        if let Some(Value::Array(groups)) = hooks.get_mut("PostToolUse") {
            for g in groups.iter_mut() {
                if let Some(Value::Array(hs)) = g.get_mut("hooks") {
                    hs.retain(|h| !is_ours(h));
                }
            }
            groups.retain(|g| {
                g.get("hooks")
                    .and_then(Value::as_array)
                    .is_none_or(|hs| !hs.is_empty())
            });
            if groups.is_empty() {
                hooks.remove("PostToolUse");
            }
        }
        if hooks.is_empty() {
            settings.remove("hooks");
        }
    }
    settings
}

fn write_settings(path: &Path, settings: &Map<String, Value>) -> io::Result<()> {
    let mut text = serde_json::to_string_pretty(settings).map_err(io::Error::other)?;
    text.push('\n');
    fs::write(path, text)
}

/// Add the hook to `project` for the taskbag at `taskbag` (a full path): the script, and the
/// entry in the settings (replacing an earlier one of Allomos's).
pub fn install(project: &Path, taskbag: &Path) -> io::Result<()> {
    let settings_file = settings_path(project);
    let settings = without_ours(read_settings(&settings_file)?);
    let script = script_path(project);
    fs::create_dir_all(script.parent().unwrap_or(project))?;
    fs::write(&script, script_text())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&script, fs::Permissions::from_mode(0o755))?;
    }
    let mut settings = settings;
    let hooks = settings
        .entry("hooks")
        .or_insert_with(|| Value::Object(Map::new()));
    if !hooks.is_object() {
        *hooks = Value::Object(Map::new());
    }
    let groups = hooks
        .as_object_mut()
        .expect("an object")
        .entry("PostToolUse")
        .or_insert_with(|| Value::Array(Vec::new()));
    if !groups.is_array() {
        *groups = Value::Array(Vec::new());
    }
    groups.as_array_mut().expect("an array").push(json!({
        "hooks": [{ "type": "command", "command": command(project, taskbag) }]
    }));
    write_settings(&settings_file, &settings)
}

/// Take the hook out of `project`: its entry (a settings file left empty is removed) and the
/// script. The person's own settings stay.
pub fn remove(project: &Path) -> io::Result<()> {
    let settings_file = settings_path(project);
    if settings_file.exists() {
        let settings = without_ours(read_settings(&settings_file)?);
        if settings.is_empty() {
            fs::remove_file(&settings_file)?;
        } else {
            write_settings(&settings_file, &settings)?;
        }
    }
    match fs::remove_file(script_path(project)) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!(
            "allomos-heartbeat-hook-{name}-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn install_and_remove_keep_the_persons_own_settings() {
        let project = dir("keep");
        let file = settings_path(&project);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        let own = r#"{"permissions":{"allow":["Bash(ls)"]},"hooks":{"PostToolUse":[{"matcher":"Edit","hooks":[{"type":"command","command":"echo mine"}]}]}}"#;
        fs::write(&file, own).unwrap();
        assert_eq!(state(&project), State::Missing);

        install(&project, Path::new("/tb/.allomos/taskbag")).unwrap();
        assert_eq!(state(&project), State::Current);
        let text = fs::read_to_string(&file).unwrap();
        assert!(text.contains("echo mine") && text.contains("Bash(ls)"));
        assert!(text.contains("allomos-heartbeat.sh' '/tb/.allomos/taskbag'"));

        // A second install replaces the entry instead of adding another.
        install(&project, Path::new("/tb/.allomos/taskbag")).unwrap();
        let again = fs::read_to_string(&file).unwrap();
        assert_eq!(again.matches(SCRIPT_NAME).count(), 1);

        remove(&project).unwrap();
        assert_eq!(state(&project), State::Missing);
        let after: Value = serde_json::from_str(&fs::read_to_string(&file).unwrap()).unwrap();
        let before: Value = serde_json::from_str(own).unwrap();
        assert_eq!(after, before);
        let _ = fs::remove_dir_all(&project);
    }

    #[test]
    fn a_settings_file_only_allomos_wrote_goes_on_remove() {
        let project = dir("only");
        install(&project, Path::new("/tb")).unwrap();
        assert!(settings_path(&project).exists());
        remove(&project).unwrap();
        assert!(!settings_path(&project).exists());
        assert!(!script_path(&project).exists());
        let _ = fs::remove_dir_all(&project);
    }

    #[test]
    fn a_changed_script_shows_as_changed_and_a_broken_file_is_not_overwritten() {
        let project = dir("changed");
        install(&project, Path::new("/tb")).unwrap();
        fs::write(script_path(&project), "edited").unwrap();
        assert_eq!(state(&project), State::Changed);

        fs::write(settings_path(&project), "{ not json").unwrap();
        assert!(install(&project, Path::new("/tb")).is_err());
        assert_eq!(
            fs::read_to_string(settings_path(&project)).unwrap(),
            "{ not json"
        );
        let _ = fs::remove_dir_all(&project);
    }

    #[test]
    fn quoting_keeps_a_path_with_a_quote_whole() {
        assert_eq!(quoted("a'b"), r"'a'\''b'");
    }
}
