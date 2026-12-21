//! The online prompt library (A03-donkey561; renamed from "AI Skills" in
//! A03-cape056): one JSON file on the web, by default
//! `https://www.allomos.com/prompts/index.json`. The app reads it with one plain GET,
//! carrying no personal details, when the Prompt library opens and when Refresh is clicked.
//! A list read whole is kept on this computer and used when the web cannot be read,
//! or when `version` is not one this app knows. Fields this app does not know are
//! ignored. Nothing here names a particular skill: the list is data.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use serde::Serialize;
use serde_json::Value;

/// Allomos's own list.
pub const DEFAULT_URL: &str = "https://www.allomos.com/prompts/index.json";
/// Format `version` this app reads. A newer version is left unread and the saved copy is used.
const FORMAT: u64 = 1;
/// The copy kept on this computer, in the settings folder.
const CACHE_FILE: &str = "skills.json";

/// One skill. Each map is language to text; languages this app does not speak are kept.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Skill {
    pub id: String,
    pub title: BTreeMap<String, String>,
    pub summary: BTreeMap<String, String>,
    pub prompt: BTreeMap<String, String>,
}

/// A list this app could read.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct SkillsList {
    pub updated: Option<String>,
    pub skills: Vec<Skill>,
}

/// What the dialog gets.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct SkillsRead {
    pub skills: Option<Vec<Skill>>,
    pub updated: Option<String>,
    /// `online`, `cache` or `none`.
    pub from: &'static str,
    /// `fetch` or `format`. None: read from the web.
    pub failed: Option<&'static str>,
}

/// The list in `text`, or `format` when it is not one this app reads. A skill without an id or
/// without any text for its title, summary or prompt is left out. Unknown fields are ignored.
pub fn parse(text: &str) -> Result<SkillsList, &'static str> {
    let v: Value = serde_json::from_str(text).map_err(|_| "format")?;
    if v["version"].as_u64() != Some(FORMAT) {
        return Err("format");
    }
    let skills = v["skills"].as_array().ok_or("format")?;
    Ok(SkillsList {
        updated: v["updated"].as_str().map(str::to_string),
        skills: skills.iter().filter_map(skill_of).collect(),
    })
}

fn texts(v: &Value) -> Option<BTreeMap<String, String>> {
    let map: BTreeMap<_, _> = v
        .as_object()?
        .iter()
        .filter_map(|(k, val)| {
            let text = val.as_str()?.trim();
            (!text.is_empty()).then(|| (k.clone(), text.to_string()))
        })
        .collect();
    (!map.is_empty()).then_some(map)
}

fn skill_of(v: &Value) -> Option<Skill> {
    let id = v["id"].as_str()?.trim();
    if id.is_empty() {
        return None;
    }
    Some(Skill {
        id: id.to_string(),
        title: texts(&v["title"])?,
        summary: texts(&v["summary"])?,
        prompt: texts(&v["prompt"])?,
    })
}

fn read_with(url: &str, dir: Option<&Path>, fetch: impl Fn(&str) -> Option<String>) -> SkillsRead {
    let failed = match fetch(url) {
        Some(text) => match parse(&text) {
            Ok(list) => {
                if let Some(dir) = dir {
                    save_copy(dir, url, &text);
                }
                return SkillsRead {
                    skills: Some(list.skills),
                    updated: list.updated,
                    from: "online",
                    failed: None,
                };
            }
            Err(why) => why,
        },
        None => "fetch",
    };
    let copy = dir.and_then(|d| read_copy(d, url));
    let from = if copy.is_some() { "cache" } else { "none" };
    let (skills, updated) = match copy {
        Some(list) => (Some(list.skills), list.updated),
        None => (None, None),
    };
    SkillsRead {
        skills,
        updated,
        from,
        failed: Some(failed),
    }
}

fn cache_path(dir: &Path) -> PathBuf {
    dir.join(CACHE_FILE)
}

/// The copy holds the address it was read from and the list as it came, unknown fields included.
fn save_copy(dir: &Path, url: &str, text: &str) {
    let body = serde_json::json!({ "url": url, "list": text }).to_string();
    let path = cache_path(dir);
    if std::fs::read_to_string(&path).ok().as_deref() == Some(body.as_str()) {
        return;
    }
    let _ = std::fs::create_dir_all(dir);
    let tmp = dir.join(format!("{CACHE_FILE}.tmp-{}", std::process::id()));
    if std::fs::write(&tmp, &body).is_ok() {
        let _ = std::fs::rename(&tmp, &path);
    }
}

fn read_copy(dir: &Path, url: &str) -> Option<SkillsList> {
    let v: Value = serde_json::from_str(&std::fs::read_to_string(cache_path(dir)).ok()?).ok()?;
    if v["url"].as_str() != Some(url) {
        return None;
    }
    parse(v["list"].as_str()?).ok()
}

/// Prompt library: read the list now.
#[tauri::command]
pub async fn skills_list() -> SkillsRead {
    let dir = allomos_store::settings_dir();
    tauri::async_runtime::spawn_blocking(move || {
        read_with(DEFAULT_URL, dir.as_deref(), crate::agent_models::curl)
    })
    .await
    .unwrap_or(SkillsRead {
        skills: None,
        updated: None,
        from: "none",
        failed: Some("fetch"),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const LIST: &str = r#"{"version":1,"updated":"2026-12-08","extra":true,"skills":[
        {"id":"axiomatic-design","title":{"en":"Design","zh-CN":"设计"},"summary":{"en":"A short line"},"prompt":{"en":"Read only.","note":"  "},"later":1},
        {"id":"","title":{"en":"no"}},
        {"title":{"en":"no id"}}]}"#;

    fn dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("allomos-skills-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        d
    }

    #[test]
    fn a_version_1_list_keeps_every_language_and_skips_a_broken_skill() {
        let list = parse(LIST).unwrap();
        assert_eq!(list.updated.as_deref(), Some("2026-12-08"));
        assert_eq!(list.skills.len(), 1);
        assert_eq!(list.skills[0].id, "axiomatic-design");
        assert_eq!(list.skills[0].title["zh-CN"], "设计");
        assert_eq!(list.skills[0].summary["en"], "A short line");
        assert_eq!(list.skills[0].prompt["en"], "Read only.");
        assert!(!list.skills[0].prompt.contains_key("note"));
        assert_eq!(parse("not json"), Err("format"));
        assert_eq!(parse(r#"{"version":2,"skills":[]}"#), Err("format"));
        assert_eq!(parse(r#"{"version":1}"#), Err("format"));
    }

    #[test]
    fn a_list_read_is_kept_and_used_when_the_web_or_the_format_fails() {
        let d = dir("cache");
        let none = read_with(DEFAULT_URL, Some(&d), |_| None);
        assert_eq!(
            (none.from, none.failed, none.skills),
            ("none", Some("fetch"), None)
        );
        let online = read_with(DEFAULT_URL, Some(&d), |_| Some(LIST.to_string()));
        assert_eq!((online.from, online.failed), ("online", None));
        assert_eq!(online.skills.as_ref().unwrap()[0].id, "axiomatic-design");
        let cached = read_with(DEFAULT_URL, Some(&d), |_| None);
        assert_eq!((cached.from, cached.failed), ("cache", Some("fetch")));
        assert_eq!(cached.skills, online.skills);
        let newer = read_with(DEFAULT_URL, Some(&d), |_| Some(r#"{"version":9}"#.into()));
        assert_eq!(
            (newer.from, newer.failed, newer.skills),
            ("cache", Some("format"), online.skills)
        );
        let _ = std::fs::remove_dir_all(&d);
    }
}
