//! The project notes' size reminder (Task-A03-glider865, approver 2026-12-18):
//! `project.json`'s `project_notes`. The notes are a current-state snapshot, not a dated log;
//! when the file grows past the limit `alm` says so as a fact in `alm next`, `alm handoff` and
//! `alm audit` and points to the trimming rules. `alm` measures the file and reports the two
//! numbers; trimming is the agent's and the person's work.

use serde::{Deserialize, Serialize};

use crate::model::{Extra, Project};
use crate::problem::Problem;

/// The line limit when the project sets none: 200 lines.
pub const DEFAULT_LIMIT_LINES: u32 = 200;
/// The byte limit when the project sets none: 20 KB (20,000 bytes).
pub const DEFAULT_LIMIT_BYTES: u64 = 20_000;

/// `project.json`'s `project_notes`. A missing limit is the default; only a limit the project set
/// is written.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct Settings {
    /// The line limit for `project-notes.md`. Missing: 200.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub limit_lines: Option<u32>,
    /// The byte limit for `project-notes.md`. Missing: 20000.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub limit_bytes: Option<u64>,
    /// Fields this Allomos does not know, kept as they are.
    #[serde(flatten)]
    pub extra: Extra,
}

/// One limit as it applies: the project's, or the default. A 0 (refused when written, reported by
/// validation) is read as the default.
pub fn limit_lines(project: &Project) -> u32 {
    project
        .project_notes
        .as_ref()
        .and_then(|s| s.limit_lines)
        .filter(|n| *n > 0)
        .unwrap_or(DEFAULT_LIMIT_LINES)
}

pub fn limit_bytes(project: &Project) -> u64 {
    project
        .project_notes
        .as_ref()
        .and_then(|s| s.limit_bytes)
        .filter(|n| *n > 0)
        .unwrap_or(DEFAULT_LIMIT_BYTES)
}

/// A limit as written for `alm project-notes-settings --limit-lines`: a whole number, at least 1.
pub fn parse_lines(text: &str) -> Result<u32, Problem> {
    let t = text.trim();
    t.parse::<u32>()
        .ok()
        .filter(|n| *n > 0 && t.chars().all(|c| c.is_ascii_digit()))
        .ok_or_else(|| Problem::ProjectNotesLimitInvalid {
            field: "limit_lines".to_string(),
            value: text.to_string(),
        })
}

/// A limit as written for `alm project-notes-settings --limit-bytes`: a whole number, at least 1.
pub fn parse_bytes(text: &str) -> Result<u64, Problem> {
    let t = text.trim();
    t.parse::<u64>()
        .ok()
        .filter(|n| *n > 0 && t.chars().all(|c| c.is_ascii_digit()))
        .ok_or_else(|| Problem::ProjectNotesLimitInvalid {
            field: "limit_bytes".to_string(),
            value: text.to_string(),
        })
}

/// The project with the notes limits changed: `clear` first goes back to the defaults, then the
/// given limits are set. `project_notes` goes away when nothing is left in it.
pub fn set_limits(
    project: &Project,
    lines: Option<&str>,
    bytes: Option<&str>,
    clear: bool,
) -> Result<Project, Problem> {
    let lines = lines.map(parse_lines).transpose()?;
    let bytes = bytes.map(parse_bytes).transpose()?;
    let mut s = project.project_notes.clone().unwrap_or_default();
    if clear {
        s.limit_lines = None;
        s.limit_bytes = None;
    }
    if lines.is_some() {
        s.limit_lines = lines;
    }
    if bytes.is_some() {
        s.limit_bytes = bytes;
    }
    let mut project = project.clone();
    project.project_notes = (s != Settings::default()).then_some(s);
    Ok(project)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn project(json: &str) -> Project {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn the_limits_are_kept_shown_and_cleared_with_unknown_fields_kept() {
        let bare = project(r#"{"format":"allomos/9","id":"p","name":"P"}"#);
        assert_eq!(limit_lines(&bare), DEFAULT_LIMIT_LINES);
        assert_eq!(limit_bytes(&bare), DEFAULT_LIMIT_BYTES);
        assert!(
            !serde_json::to_string(&bare)
                .unwrap()
                .contains("project_notes")
        );

        let set = set_limits(&bare, Some("300"), Some("30000"), false).unwrap();
        assert_eq!(limit_lines(&set), 300);
        assert_eq!(limit_bytes(&set), 30000);
        let json = serde_json::to_value(&set).unwrap();
        assert_eq!(json["project_notes"]["limit_lines"], 300);

        let back = set_limits(&set, None, None, true).unwrap();
        assert_eq!(back.project_notes, None);
        assert_eq!(limit_lines(&back), DEFAULT_LIMIT_LINES);

        // An unknown field under project_notes stays when the limits are cleared.
        let newer = project(
            r#"{"format":"allomos/9","id":"p","name":"P","project_notes":{"limit_lines":80,"later":true}}"#,
        );
        assert_eq!(limit_lines(&newer), 80);
        let cleared = set_limits(&newer, None, None, true).unwrap();
        let json = serde_json::to_value(&cleared).unwrap();
        assert_eq!(json["project_notes"], serde_json::json!({ "later": true }));

        // A 0 written by hand reads as the default.
        let zero = project(
            r#"{"format":"allomos/9","id":"p","name":"P","project_notes":{"limit_lines":0,"limit_bytes":0}}"#,
        );
        assert_eq!(limit_lines(&zero), DEFAULT_LIMIT_LINES);
        assert_eq!(limit_bytes(&zero), DEFAULT_LIMIT_BYTES);
    }

    #[test]
    fn only_a_whole_number_is_a_limit() {
        assert_eq!(parse_lines(" 1500 ").unwrap(), 1500);
        assert_eq!(parse_bytes(" 20000 ").unwrap(), 20000);
        for bad in ["0", "-5", "1.5", "abc", "", "+10", "99999999999999999999"] {
            assert!(
                matches!(
                    parse_lines(bad),
                    Err(Problem::ProjectNotesLimitInvalid { .. })
                ),
                "{bad}"
            );
            assert!(
                matches!(
                    parse_bytes(bad),
                    Err(Problem::ProjectNotesLimitInvalid { .. })
                ),
                "{bad}"
            );
        }
    }
}
