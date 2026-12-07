//! The automatic heartbeat for Claude Code (Task-A03-drama327, approver 2026-12-02; Windows
//! PowerShell script in Task-A03-shirt483): a hook that runs after each step of a Claude Code (or
//! Magpie Claude) session started in the project folder, so a session holding a monitored task
//! beats and shares its beat without having to remember (`alm guide agent-files`, step 5). The app
//! offers it when a quiet monitor run starts, and its Heartbeat settings remove it.
//!
//! It lives on this computer only: the script in `<project>/.claude/allomos-heartbeat.sh` (Unix)
//! or `<project>/.claude/allomos-heartbeat.ps1` (Windows) and one `PostToolUse` entry in
//! `<project>/.claude/settings.local.json`, Claude Code's settings for this computer. Removing it
//! takes out only that entry and the script; the person's other settings stay.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;
use serde_json::{Map, Value, json};

/// The script's version; raise it, and its first comment line, whenever the script changes.
pub const VERSION: u32 = 1;

const SH_SCRIPT_NAME: &str = "allomos-heartbeat.sh";
const PS1_SCRIPT_NAME: &str = "allomos-heartbeat.ps1";
const ALL_SCRIPT_NAMES: &[&str] = &[SH_SCRIPT_NAME, PS1_SCRIPT_NAME];

/// The script's file name for this platform; also how the hook entry is told from the person's own.
#[cfg(windows)]
pub const SCRIPT_NAME: &str = PS1_SCRIPT_NAME;
/// The script's file name for this platform; also how the hook entry is told from the person's own.
#[cfg(not(windows))]
pub const SCRIPT_NAME: &str = SH_SCRIPT_NAME;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Target {
    Unix,
    Windows,
}

impl Target {
    const CURRENT: Self = if cfg!(windows) {
        Self::Windows
    } else {
        Self::Unix
    };

    const fn script_name(self) -> &'static str {
        match self {
            Self::Unix => SH_SCRIPT_NAME,
            Self::Windows => PS1_SCRIPT_NAME,
        }
    }

    const fn script_text(self) -> &'static str {
        match self {
            Self::Unix => include_str!("heartbeat_hook.sh"),
            Self::Windows => include_str!("heartbeat_hook.ps1"),
        }
    }
}

/// The script this Allomos writes.
pub fn script_text() -> &'static str {
    Target::CURRENT.script_text()
}

/// Where the script goes in the project folder.
pub fn script_path(project: &Path) -> PathBuf {
    script_path_for(project, Target::CURRENT)
}

fn script_path_for(project: &Path, target: Target) -> PathBuf {
    project.join(".claude").join(target.script_name())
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
    command_for(project, taskbag, Target::CURRENT)
}

fn command_for(project: &Path, taskbag: &Path, target: Target) -> String {
    let script = script_path_for(project, target);
    match target {
        Target::Unix => format!(
            "bash {} {}",
            quoted(&script.display().to_string()),
            quoted(&taskbag.display().to_string())
        ),
        Target::Windows => format!(
            "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File {} {}",
            quoted_windows(&script.display().to_string()),
            quoted_windows(&taskbag.display().to_string())
        ),
    }
}

fn quoted(s: &str) -> String {
    format!("'{}'", s.replace('\'', r"'\''"))
}

fn quoted_windows(s: &str) -> String {
    let plain = crate::plain_windows(s);
    let mut out = String::with_capacity(plain.len() + 2);
    out.push('"');
    let mut backslashes = 0usize;
    for ch in plain.chars() {
        match ch {
            '\\' => {
                backslashes += 1;
                out.push('\\');
            }
            '"' => {
                for _ in 0..backslashes {
                    out.push('\\');
                }
                backslashes = 0;
                out.push('\\');
                out.push('"');
            }
            _ => {
                backslashes = 0;
                out.push(ch);
            }
        }
    }
    for _ in 0..backslashes {
        out.push('\\');
    }
    out.push('"');
    out
}

fn is_ours(hook: &Value) -> bool {
    hook.get("command")
        .and_then(Value::as_str)
        .is_some_and(|c| ALL_SCRIPT_NAMES.iter().any(|name| c.contains(name)))
}

fn is_current_hook(hook: &Value, target: Target) -> bool {
    let Some(cmd) = hook.get("command").and_then(Value::as_str) else {
        return false;
    };
    cmd.contains(target.script_name())
        && match target {
            Target::Unix => true,
            Target::Windows => cmd.starts_with("powershell.exe "),
        }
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

fn entry_status(settings: &Map<String, Value>, target: Target) -> (bool, bool) {
    let mut any_ours = false;
    let mut has_current = false;
    let mut has_legacy = false;
    if let Some(groups) = settings
        .get("hooks")
        .and_then(|h| h.get("PostToolUse"))
        .and_then(Value::as_array)
    {
        for g in groups {
            if let Some(hs) = g.get("hooks").and_then(Value::as_array) {
                for h in hs {
                    if is_ours(h) {
                        any_ours = true;
                        if is_current_hook(h, target) {
                            has_current = true;
                        } else {
                            has_legacy = true;
                        }
                    }
                }
            }
        }
    }
    (any_ours, has_current && !has_legacy)
}

/// The hook's state in `project`.
pub fn state(project: &Path) -> State {
    state_for(project, Target::CURRENT)
}

fn state_for(project: &Path, target: Target) -> State {
    let (any_entry, current_entry) = read_settings(&settings_path(project))
        .map(|s| entry_status(&s, target))
        .unwrap_or((false, false));
    let current_script = fs::read_to_string(script_path_for(project, target)).ok();
    let has_other_script = ALL_SCRIPT_NAMES
        .iter()
        .filter(|&&name| name != target.script_name())
        .any(|name| project.join(".claude").join(name).exists());
    match (any_entry, current_entry, current_script, has_other_script) {
        (false, _, None, false) => State::Missing,
        (true, true, Some(s), false) if s == target.script_text() => State::Current,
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

fn remove_script_files(project: &Path, keep: Option<&str>) -> io::Result<()> {
    for &name in ALL_SCRIPT_NAMES {
        if keep == Some(name) {
            continue;
        }
        match fs::remove_file(project.join(".claude").join(name)) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e),
            _ => {}
        }
    }
    Ok(())
}

/// Add the hook to `project` for the taskbag at `taskbag` (a full path): the script, and the
/// entry in the settings (replacing an earlier one of Allomos's).
pub fn install(project: &Path, taskbag: &Path) -> io::Result<()> {
    install_for(project, taskbag, Target::CURRENT)
}

fn install_for(project: &Path, taskbag: &Path, target: Target) -> io::Result<()> {
    let settings_file = settings_path(project);
    let settings = without_ours(read_settings(&settings_file)?);
    let script = script_path_for(project, target);
    fs::create_dir_all(script.parent().unwrap_or(project))?;
    fs::write(&script, target.script_text())?;
    #[cfg(unix)]
    if target == Target::Unix {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&script, fs::Permissions::from_mode(0o755))?;
    }
    remove_script_files(project, Some(target.script_name()))?;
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
        "hooks": [{ "type": "command", "command": command_for(project, taskbag, target) }]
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
    remove_script_files(project, None)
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
        assert!(text.contains(SCRIPT_NAME));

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

    #[test]
    fn windows_command_uses_powershell_and_plain_paths() {
        let cmd = command_for(
            Path::new(r"\\?\C:\Users\My User\proj"),
            Path::new(r"\\?\C:\Users\My User\proj/.allomos/taskbag"),
            Target::Windows,
        );
        assert_eq!(
            cmd,
            r#"powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "C:\Users\My User\proj\.claude\allomos-heartbeat.ps1" "C:\Users\My User\proj\.allomos\taskbag""#
        );
        assert_eq!(quoted_windows(r"C:\foo\bar\"), r#""C:\foo\bar\\""#);
    }

    #[test]
    fn unix_command_keeps_bash_and_sh_script() {
        let project = Path::new("/work/proj");
        let taskbag = Path::new("/tb/.allomos/taskbag");
        let expected_script = script_path_for(project, Target::Unix);
        let cmd = command_for(project, taskbag, Target::Unix);
        assert_eq!(
            cmd,
            format!(
                "bash '{}' '/tb/.allomos/taskbag'",
                expected_script.display()
            )
        );
    }

    #[test]
    fn windows_migrates_legacy_bash_hook_and_cleans_up_on_install_and_remove() {
        let project = dir("win-migrate");
        let taskbag = Path::new(r"C:\allomos-test\quiz\.allomos\taskbag");

        // Legacy install (old bash/.sh hook on Windows).
        install_for(&project, taskbag, Target::Unix).unwrap();
        assert!(script_path_for(&project, Target::Unix).exists());
        assert_eq!(state_for(&project, Target::Windows), State::Changed);

        // Reinstalling for Windows replaces the entry and removes the old .sh script.
        install_for(&project, taskbag, Target::Windows).unwrap();
        assert_eq!(state_for(&project, Target::Windows), State::Current);
        assert!(!script_path_for(&project, Target::Unix).exists());
        assert!(script_path_for(&project, Target::Windows).exists());
        let text = fs::read_to_string(settings_path(&project)).unwrap();
        assert!(
            text.contains(
                "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File"
            )
        );
        assert!(text.contains(PS1_SCRIPT_NAME));
        assert!(!text.contains(SH_SCRIPT_NAME));

        // Even if an old .sh script is left behind alongside .ps1, state reports Changed,
        // and remove cleans both scripts and the settings entry.
        fs::write(script_path_for(&project, Target::Unix), "old").unwrap();
        assert_eq!(state_for(&project, Target::Windows), State::Changed);
        remove(&project).unwrap();
        assert_eq!(state_for(&project, Target::Windows), State::Missing);
        assert!(!script_path_for(&project, Target::Unix).exists());
        assert!(!script_path_for(&project, Target::Windows).exists());
        assert!(!settings_path(&project).exists());
        let _ = fs::remove_dir_all(&project);
    }

    #[test]
    fn remove_cleans_legacy_sh_hook_without_reinstalling() {
        let project = dir("win-remove-legacy");
        install_for(&project, Path::new("/tb"), Target::Unix).unwrap();
        assert_eq!(state_for(&project, Target::Windows), State::Changed);
        remove(&project).unwrap();
        assert_eq!(state_for(&project, Target::Windows), State::Missing);
        assert!(!script_path_for(&project, Target::Unix).exists());
        assert!(!settings_path(&project).exists());
        let _ = fs::remove_dir_all(&project);
    }
}
