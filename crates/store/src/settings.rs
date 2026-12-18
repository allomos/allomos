//! Allomos's per-user settings on this computer, outside any taskbag (Task-A01-21). For now it
//! holds one thing: the interface language the app last showed, so `alm language` can tell an
//! agent which language to write tasks in when the taskbag says "follow the app" (`ui`), and the
//! person's name, under which the app records the changes they make (Task-A01-18).

use std::fs;
use std::io;
use std::path::PathBuf;

use allomos_core::{Project, TASK_LANGUAGE_UI};
use serde::{Deserialize, Serialize};

/// The settings file, in the folder [`settings_dir`] names.
const SETTINGS_FILE: &str = "settings.json";

#[derive(Debug, Default, Serialize, Deserialize)]
struct Settings {
    /// The language the app's interface shows (`en`, `zh-CN`, `ja`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    ui_language: Option<String>,
    /// The person's name, asked once by the app; its task changes are recorded under it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    owner_name: Option<String>,
    /// The person chose "Don't ask again" for **Install the alm command** while Terminal's `alm`
    /// led to this path (resolved; empty when Terminal found none). Only that mismatch is silenced:
    /// when the `alm` in use changes, the app asks again (Task-A07-14). The older setting,
    /// `alm_offer_dismissed: true` (Task-A07-12), named no path: it is still read without error,
    /// silences nothing, and is dropped at the next save.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    alm_offer_dismissed_for: Option<String>,
    /// The last time the app asked GitHub for the newest release, and what it found (Task-A07-16).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    update_checked_at: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    update_latest: Option<String>,
    /// The version the person chose "Skip this version" for.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    update_skipped: Option<String>,
    /// "Allow devices on your network to view" is on (Task-A04-02-01, approver 2026-10-25: off by
    /// default, remembered). Missing: off.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    lan_viewing: Option<bool>,
    /// What the app opens when it starts again (Task-A01-marble320): `reopen`, `last` or `blank`.
    /// Missing or unknown: `reopen`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    start_with: Option<String>,
    /// **Check for updates automatically** (Task-A07-meter647, split by Task-A07-trunk220; on by
    /// default). Stored under the key the one **Automatic updates** switch used. Kept only when
    /// off (`false`); missing: on.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    auto_update: Option<bool>,
    /// **Download updates automatically** (Task-A07-trunk220, on by default). Kept only when off
    /// (`false`); missing: on.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    auto_download: Option<bool>,
    /// **Model list address** (A03-alto709): where the app reads the online list of each agent's
    /// models and reasoning efforts. Missing: Allomos's own address.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    models_url: Option<String>,
}

/// What Allomos opens when it starts again (Task-A01-marble320, approver 2026-10-29), the app's
/// **Settings… › General › When Allomos starts**.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StartWith {
    /// **Reopen windows and tabs** (the default): every window with the tabs it had.
    #[default]
    Reopen,
    /// **Open the last taskbag**: one window on the last taskbag.
    Last,
    /// **Open a blank window**: one window on the start page.
    Blank,
}

impl StartWith {
    /// The word kept in the settings file and sent to the interface.
    pub fn as_str(self) -> &'static str {
        match self {
            StartWith::Reopen => "reopen",
            StartWith::Last => "last",
            StartWith::Blank => "blank",
        }
    }

    /// The choice a word names; `None` for any other word.
    pub fn parse(word: &str) -> Option<StartWith> {
        [StartWith::Reopen, StartWith::Last, StartWith::Blank]
            .into_iter()
            .find(|s| s.as_str() == word)
    }
}

/// Allomos's settings folder for this user: `ALLOMOS_SETTINGS_DIR` when set (tests), else
/// the system's place for app settings (`~/Library/Application Support/io.allomos` on macOS,
/// `%APPDATA%\io.allomos` on Windows, `$XDG_CONFIG_HOME/allomos` or
/// `~/.config/allomos` elsewhere).
pub fn settings_dir() -> Option<PathBuf> {
    if let Some(dir) = std::env::var_os("ALLOMOS_SETTINGS_DIR") {
        return Some(PathBuf::from(dir));
    }
    let env = |name: &str| std::env::var_os(name).map(PathBuf::from);
    if cfg!(target_os = "macos") {
        env("HOME").map(|h| h.join("Library/Application Support/io.allomos"))
    } else if cfg!(windows) {
        env("APPDATA").map(|a| a.join("io.allomos"))
    } else {
        env("XDG_CONFIG_HOME")
            .or_else(|| env("HOME").map(|h| h.join(".config")))
            .map(|c| c.join("allomos"))
    }
}

fn read_settings() -> Settings {
    settings_dir()
        .and_then(|d| {
            fs::read_to_string(d.join(SETTINGS_FILE)).ok().or_else(|| {
                // Before the rename the app was FlipHopper (`io.fliphopper`); read its settings
                // until Allomos saves its own. Not when a test chose the folder.
                if std::env::var_os("ALLOMOS_SETTINGS_DIR").is_some() {
                    return None;
                }
                let old = d
                    .parent()?
                    .join(if cfg!(any(target_os = "macos", windows)) {
                        "io.fliphopper"
                    } else {
                        "fliphopper"
                    });
                fs::read_to_string(old.join(SETTINGS_FILE)).ok()
            })
        })
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

/// Save the app's interface language. Called by the app whenever its language is chosen.
pub fn save_ui_language(language: &str) -> io::Result<()> {
    let mut settings = read_settings();
    if settings.ui_language.as_deref() == Some(language) {
        return Ok(());
    }
    settings.ui_language = Some(language.to_string());
    write_settings(&settings)
}

/// Save the person's name for the app's task changes (Task-A01-18). Empty text removes it.
pub fn save_owner_name(name: &str) -> io::Result<()> {
    let mut settings = read_settings();
    let name = name.trim();
    settings.owner_name = (!name.is_empty()).then(|| name.to_string());
    write_settings(&settings)
}

/// The person's name the app saved, if it has asked for it.
pub fn saved_owner_name() -> Option<String> {
    read_settings().owner_name
}

/// The `alm` path for which the person chose "Don't ask again" for **Install the alm command**,
/// if they did (Task-A07-12, A07-14).
pub fn alm_offer_dismissed_for() -> Option<String> {
    read_settings().alm_offer_dismissed_for
}

/// Remember "Don't ask again" for **Install the alm command**, for the mismatch it was clicked for:
/// `mismatch` is the path Terminal's `alm` led to then (empty when Terminal found none).
pub fn dismiss_alm_offer(mismatch: &str) -> io::Result<()> {
    let mut settings = read_settings();
    settings.alm_offer_dismissed_for = Some(mismatch.to_string());
    write_settings(&settings)
}

/// What the app remembers about checking for a newer Allomos (Task-A07-16).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct UpdateMemory {
    /// When GitHub last answered, in seconds since 1970.
    pub checked_at: Option<u64>,
    /// The newest version GitHub named then, without a leading `v`.
    pub latest: Option<String>,
    /// The version the person chose to skip.
    pub skipped: Option<String>,
}

pub fn update_memory() -> UpdateMemory {
    let s = read_settings();
    UpdateMemory {
        checked_at: s.update_checked_at,
        latest: s.update_latest,
        skipped: s.update_skipped,
    }
}

/// Remember that GitHub named `latest` as the newest release at `checked_at`.
pub fn save_update_check(checked_at: u64, latest: &str) -> io::Result<()> {
    let mut settings = read_settings();
    settings.update_checked_at = Some(checked_at);
    settings.update_latest = Some(latest.to_string());
    write_settings(&settings)
}

/// Put the update check back as `before` was (Task-A07-fact210): a check whose download was
/// cancelled never happened, so no last-check time and no remembered version is kept for it.
pub fn restore_update_check(before: &UpdateMemory) -> io::Result<()> {
    let mut settings = read_settings();
    settings.update_checked_at = before.checked_at;
    settings.update_latest = before.latest.clone();
    write_settings(&settings)
}

/// Remember "Skip this version" for `version`.
pub fn skip_update(version: &str) -> io::Result<()> {
    let mut settings = read_settings();
    settings.update_skipped = Some(version.to_string());
    write_settings(&settings)
}

/// Whether "Allow devices on your network to view" is on (Task-A04-02-01); off until the person
/// turns it on.
pub fn lan_viewing() -> bool {
    read_settings().lan_viewing == Some(true)
}

/// Remember "Allow devices on your network to view" on or off.
pub fn save_lan_viewing(on: bool) -> io::Result<()> {
    let mut settings = read_settings();
    settings.lan_viewing = on.then_some(true);
    write_settings(&settings)
}

/// What the app opens when it starts again; **Reopen windows and tabs** until the person chooses.
pub fn start_with() -> StartWith {
    read_settings()
        .start_with
        .as_deref()
        .and_then(StartWith::parse)
        .unwrap_or_default()
}

/// Remember what the app opens when it starts again.
pub fn save_start_with(choice: StartWith) -> io::Result<()> {
    let mut settings = read_settings();
    settings.start_with = (choice != StartWith::Reopen).then(|| choice.as_str().to_string());
    write_settings(&settings)
}

/// Whether **Check for updates automatically** is on: the app asks GitHub once a day by itself
/// (Task-A07-meter647, split by Task-A07-trunk220). On until the person turns it off.
pub fn auto_check() -> bool {
    read_settings().auto_update != Some(false)
}

/// Remember **Check for updates automatically** on or off.
pub fn save_auto_check(on: bool) -> io::Result<()> {
    let mut settings = read_settings();
    settings.auto_update = (!on).then_some(false);
    write_settings(&settings)
}

/// Whether **Download updates automatically** is on: after a check finds a newer version, its
/// installer is downloaded and checked in the background (Task-A07-trunk220). On until turned off.
pub fn auto_download() -> bool {
    read_settings().auto_download != Some(false)
}

/// Remember **Download updates automatically** on or off.
pub fn save_auto_download(on: bool) -> io::Result<()> {
    let mut settings = read_settings();
    settings.auto_download = (!on).then_some(false);
    write_settings(&settings)
}

/// The **Model list address** the person set (A03-alto709); none: Allomos's own address.
pub fn models_url() -> Option<String> {
    read_settings().models_url.filter(|u| !u.trim().is_empty())
}

/// Remember the **Model list address**; none (or empty) goes back to Allomos's own address.
pub fn save_models_url(url: Option<&str>) -> io::Result<()> {
    let mut settings = read_settings();
    settings.models_url = url
        .map(str::trim)
        .filter(|u| !u.is_empty())
        .map(str::to_string);
    write_settings(&settings)
}

fn write_settings(settings: &Settings) -> io::Result<()> {
    let dir = settings_dir().ok_or_else(|| io::Error::other("no settings folder"))?;
    fs::create_dir_all(&dir)?;
    let text = serde_json::to_string_pretty(settings).map_err(io::Error::other)?;
    let tmp = dir.join(format!("{SETTINGS_FILE}.tmp-{}", std::process::id()));
    fs::write(&tmp, text + "\n")?;
    crate::replace_file(&tmp, &dir.join(SETTINGS_FILE))
}

/// The interface language the app last saved, if it has run on this computer.
pub fn saved_ui_language() -> Option<String> {
    read_settings().ui_language
}

/// The interface language the app picks from the computer's preferred languages: the first it
/// speaks (English, Japanese, Chinese as Simplified Chinese), English otherwise. The same rule
/// as `pickLanguage` in `apps/web/src/i18n`.
pub fn pick_ui_language<S: AsRef<str>>(preferred: &[S]) -> &'static str {
    for tag in preferred {
        let t = tag.as_ref().to_lowercase().replace('_', "-");
        if t == "en" || t.starts_with("en-") {
            return "en";
        }
        if t == "ja" || t.starts_with("ja-") {
            return "ja";
        }
        if t == "zh" || t.starts_with("zh-") {
            return "zh-CN";
        }
    }
    "en"
}

/// The language tasks are written in, and why.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct TaskLanguage {
    /// The language code to write in.
    pub language: String,
    /// What the taskbag says: `ui` or a language code.
    pub setting: String,
    /// Where `language` came from: `taskbag` (a code set there), `app` (the app's saved interface
    /// language) or `system` (the computer's language, before the app has run).
    pub source: &'static str,
}

/// The task language for `project`: its own code, or with `ui` (or nothing set) the app's saved
/// interface language, else the one the app would pick from `system` (the computer's preferred
/// languages).
pub fn task_language<S: AsRef<str>>(project: &Project, system: &[S]) -> TaskLanguage {
    let setting = project
        .task_language
        .clone()
        .unwrap_or_else(|| TASK_LANGUAGE_UI.to_string());
    if setting != TASK_LANGUAGE_UI {
        return TaskLanguage {
            language: setting.clone(),
            setting,
            source: "taskbag",
        };
    }
    match saved_ui_language() {
        Some(language) => TaskLanguage {
            language,
            setting,
            source: "app",
        },
        None => TaskLanguage {
            language: pick_ui_language(system).to_string(),
            setting,
            source: "system",
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use allomos_core::{FORMAT, default_labels};
    use std::sync::Mutex;
    use std::time::{SystemTime, UNIX_EPOCH};

    /// Tests that set ALLOMOS_SETTINGS_DIR run one at a time.
    static ENV: Mutex<()> = Mutex::new(());

    fn project(language: Option<&str>) -> Project {
        Project {
            project_folders: Default::default(),
            extra: Default::default(),
            format: FORMAT.into(),
            id: "p".into(),
            name: "P".into(),
            labels: default_labels(),
            project_folder: None,
            task_language: language.map(String::from),
            handoff: None,
            audit: None,
            heartbeat: None,
            risk: None,
            file_size: None,
            project_notes: None,
            new_tasks: None,
        }
    }

    #[test]
    fn the_app_language_wins_over_the_system_and_a_code_wins_over_both() {
        let _guard = ENV.lock().unwrap_or_else(|e| e.into_inner());
        let n = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("allomos-settings-{n}"));
        // SAFETY: the variable is set and read only by these tests, one at a time (the lock).
        unsafe { std::env::set_var("ALLOMOS_SETTINGS_DIR", &dir) };

        // Before the app has run: the computer's language, picked as the app picks.
        let l = task_language(&project(None), &["ja-JP", "en-US"]);
        assert_eq!(
            (l.language.as_str(), l.setting.as_str(), l.source),
            ("ja", "ui", "system")
        );
        assert_eq!(
            task_language(&project(Some("ui")), &["fr-FR"]).language,
            "en"
        );

        // After the app saved Chinese.
        save_ui_language("zh-CN").unwrap();
        let l = task_language(&project(Some("ui")), &["ja-JP"]);
        assert_eq!((l.language.as_str(), l.source), ("zh-CN", "app"));

        // "Don't ask again" for the alm command is kept beside the language, with the path it
        // was clicked for (Task-A07-12, A07-14).
        assert_eq!(alm_offer_dismissed_for(), None);
        dismiss_alm_offer("/Users/me/.cargo/bin/alm").unwrap();
        assert_eq!(
            alm_offer_dismissed_for().as_deref(),
            Some("/Users/me/.cargo/bin/alm")
        );
        assert_eq!(saved_ui_language().as_deref(), Some("zh-CN"));

        // The older setting (a plain "yes", no path) still reads, silences nothing, and the next
        // save drops it while keeping everything else.
        fs::write(
            dir.join(SETTINGS_FILE),
            "{\"ui_language\": \"zh-CN\", \"alm_offer_dismissed\": true}\n",
        )
        .unwrap();
        assert_eq!(alm_offer_dismissed_for(), None);
        assert_eq!(saved_ui_language().as_deref(), Some("zh-CN"));
        dismiss_alm_offer("").unwrap();
        assert_eq!(alm_offer_dismissed_for().as_deref(), Some(""));
        let saved = fs::read_to_string(dir.join(SETTINGS_FILE)).unwrap();
        assert!(!saved.contains("\"alm_offer_dismissed\""), "{saved}");
        assert_eq!(saved_ui_language().as_deref(), Some("zh-CN"));

        // A code in the taskbag wins.
        let l = task_language(&project(Some("fr")), &["ja-JP"]);
        assert_eq!(
            (l.language.as_str(), l.setting.as_str(), l.source),
            ("fr", "fr", "taskbag")
        );

        // The person's name is kept beside the language, and saving one keeps the other.
        assert_eq!(saved_owner_name(), None);
        save_owner_name("  Will  ").unwrap();
        assert_eq!(saved_owner_name().as_deref(), Some("Will"));
        assert_eq!(saved_ui_language().as_deref(), Some("zh-CN"));
        save_ui_language("ja").unwrap();
        assert_eq!(saved_owner_name().as_deref(), Some("Will"));
        save_owner_name(" ").unwrap();
        assert_eq!(saved_owner_name(), None);

        // The update check is kept beside the rest (Task-A07-16).
        assert_eq!(update_memory(), UpdateMemory::default());
        save_update_check(1_000, "0.1.6").unwrap();
        skip_update("0.1.6").unwrap();
        assert_eq!(
            update_memory(),
            UpdateMemory {
                checked_at: Some(1_000),
                latest: Some("0.1.6".into()),
                skipped: Some("0.1.6".into()),
            }
        );
        assert_eq!(saved_ui_language().as_deref(), Some("ja"));

        // "Allow devices on your network to view": off until turned on, then remembered
        // (Task-A04-02-01).
        assert!(!lan_viewing());
        save_lan_viewing(true).unwrap();
        assert!(lan_viewing());
        save_lan_viewing(false).unwrap();
        assert!(!lan_viewing());
        assert_eq!(saved_ui_language().as_deref(), Some("ja"));

        // When Allomos starts (Task-A01-marble320): reopen until chosen, then remembered.
        assert_eq!(start_with(), StartWith::Reopen);
        save_start_with(StartWith::Blank).unwrap();
        assert_eq!(start_with(), StartWith::Blank);
        save_start_with(StartWith::Last).unwrap();
        assert_eq!(start_with(), StartWith::Last);
        save_start_with(StartWith::Reopen).unwrap();
        assert_eq!(start_with(), StartWith::Reopen);
        assert_eq!(StartWith::parse("tabs"), None);
        assert_eq!(saved_ui_language().as_deref(), Some("ja"));

        // Check and download for updates (Task-A07-meter647, Task-A07-trunk220): on until turned
        // off, then remembered on their own; the update check beside them is kept.
        assert!(auto_check());
        assert!(auto_download());
        save_auto_check(false).unwrap();
        assert!(!auto_check());
        assert!(auto_download());
        assert!(
            fs::read_to_string(dir.join(SETTINGS_FILE))
                .unwrap()
                .contains("\"auto_update\": false")
        );
        save_auto_download(false).unwrap();
        assert!(!auto_download());
        save_auto_check(true).unwrap();
        assert!(auto_check());
        assert!(!auto_download());
        save_auto_download(true).unwrap();
        assert!(auto_download());
        assert!(
            !fs::read_to_string(dir.join(SETTINGS_FILE))
                .unwrap()
                .contains("auto_update")
        );
        assert!(
            !fs::read_to_string(dir.join(SETTINGS_FILE))
                .unwrap()
                .contains("auto_download")
        );
        assert_eq!(update_memory().latest.as_deref(), Some("0.1.6"));

        // The model list address (A03-alto709): missing is Allomos's own; set, then back.
        assert_eq!(models_url(), None);
        save_models_url(Some(" https://example.org/m.json ")).unwrap();
        assert_eq!(models_url().as_deref(), Some("https://example.org/m.json"));
        save_models_url(Some("")).unwrap();
        assert_eq!(models_url(), None);
        save_models_url(Some("https://example.org/m.json")).unwrap();
        save_models_url(None).unwrap();
        assert_eq!(models_url(), None);
        assert!(
            !fs::read_to_string(dir.join(SETTINGS_FILE))
                .unwrap()
                .contains("models_url")
        );

        // A cancelled check is put back as it was (Task-A07-fact210): the answer and its time go,
        // and the skipped version stays.
        restore_update_check(&UpdateMemory {
            checked_at: None,
            latest: None,
            skipped: Some("0.1.6".into()),
        })
        .unwrap();
        assert_eq!(
            update_memory(),
            UpdateMemory {
                checked_at: None,
                latest: None,
                skipped: Some("0.1.6".into()),
            }
        );

        // SAFETY: as above.
        unsafe { std::env::remove_var("ALLOMOS_SETTINGS_DIR") };
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn picking_matches_the_app() {
        assert_eq!(pick_ui_language(&["zh_TW"]), "zh-CN");
        assert_eq!(pick_ui_language(&["de-DE", "ja"]), "ja");
        assert_eq!(pick_ui_language::<&str>(&[]), "en");
    }
}
