//! Reopen the agent session a task records (Task-A03-hive049): **Open in Claude** for a session
//! in the Claude desktop app, **Resume in terminal** for one in a terminal. Allomos reads only
//! what the agent passed at `alm claim`; it never reads the Claude app's or Claude Code's own
//! files, so it cannot know whether the session still exists or opened (approver, 2026-10-26).
//!
//! A session in the Magpie Claude desktop app opens there, on macOS (Task-A03-owl401,
//! `magpie_app.rs`). Without that app, or for a Magpie terminal session, it resumes through Magpie
//! in a terminal (Task-A03-market195); a desktop one with `CLAUDE_CONFIG_DIR` pointing at Magpie's
//! own config directory, where it lives instead of the default `~/.claude`.

use std::path::{Path, PathBuf};

use allomos_core::{AgentSession, Problem};

use crate::agents::{
    applescript_string, command, new_console, open_link, powershell, powershell_quote, shell_quote,
};

/// How a recorded session is reopened.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Reopen {
    /// The Claude desktop app's link for its `local_…` session.
    App(String),
    /// The same link, for the Magpie Claude desktop app at `app`, which is started first when it
    /// is not running (Task-A03-owl401). Never handed to the plain Claude app.
    MagpieApp { app: PathBuf, url: String },
    /// `<resume> <id>` in a terminal, in this folder: `claude --resume`, or Antigravity's
    /// `agy --conversation` (Task-A03-queen969). With `config_dir`, `CLAUDE_CONFIG_DIR` is set
    /// to it first (Task-A03-market195).
    Terminal {
        id: String,
        folder: PathBuf,
        resume: &'static str,
        config_dir: Option<&'static str>,
    },
}

/// Magpie's own config directory (Task-A03-market195): the Magpie Claude desktop app keeps its
/// sessions there instead of the default `~/.claude`, so resuming one in a terminal must point
/// `CLAUDE_CONFIG_DIR` at it; Magpie passes it through to the Claude it starts.
const MAGPIE_DESKTOP_CONFIG_DIR: &str = "$HOME/.claude-magpie-desktop";

/// The command that resumes a terminal session of `agent` (what `--session-agent` recorded):
/// Antigravity's `agy --conversation <id>`; Magpie Claude's `magpie claude run --resume <id>`;
/// Claude Code's `claude --resume <id>` for every other agent, as before.
fn resume_command(agent: Option<&str>) -> &'static str {
    match agent.map(allomos_store::quota_agent_id).as_deref() {
        Some("antigravity") => "agy --conversation",
        Some("claude-magpie") => "magpie claude run --resume",
        _ => "claude --resume",
    }
}

/// An ID only ever has letters, digits, `_`, `-` and `.`: anything else is not put in a link or
/// a command line.
fn plain_id(id: &str) -> Option<&str> {
    let id = id.trim();
    (!id.is_empty()
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.')))
    .then_some(id)
}

/// The folder a terminal opens in: where `alm claim` ran when it is still there, else `base`.
fn claim_folder(session: &AgentSession, base: &Path) -> PathBuf {
    session
        .folder
        .as_deref()
        .map(|f| base.join(f.replace('\\', "/")))
        .filter(|f| f.is_dir())
        .unwrap_or_else(|| base.to_path_buf())
}

/// The Claude app's link for its session `id`.
pub(crate) fn claude_link(id: &str) -> String {
    format!("claude://code/continue?session={id}")
}

fn is_magpie(session: &AgentSession) -> bool {
    let agent = session.agent.as_deref().map(allomos_store::quota_agent_id);
    agent.as_deref() == Some("claude-magpie")
}

fn is_desktop(session: &AgentSession) -> bool {
    let kind = session.kind.as_deref();
    kind.is_some_and(|k| k.trim().eq_ignore_ascii_case("desktop"))
}

/// Whether `session` opens in the Magpie Claude desktop app when this computer has it.
pub fn wants_magpie_app(session: &AgentSession) -> bool {
    is_magpie(session)
        && is_desktop(session)
        && (session.app_session_id.as_deref())
            .and_then(plain_id)
            .is_some()
}

/// What the button does for `session`: the app's link when an app session ID is recorded, else a
/// terminal when a session ID is; `None` when neither (no button). `base` is the folder holding
/// `.allomos/`; the terminal opens in the folder `alm claim` ran in when it is still there.
/// `magpie_app` is the Magpie Claude desktop app, when this computer has it. `sessionPlace` in
/// `sessionFlow.ts` names the button and must agree with this.
pub fn reopen(session: &AgentSession, base: &Path, magpie_app: Option<&Path>) -> Option<Reopen> {
    let app_id = session.app_session_id.as_deref().and_then(plain_id);
    if is_magpie(session) {
        if let (true, Some(app), Some(id)) = (wants_magpie_app(session), magpie_app, app_id) {
            return Some(Reopen::MagpieApp {
                app: app.to_path_buf(),
                url: claude_link(id),
            });
        }
        // With no session ID there is nothing to resume, and the plain Claude app, which would
        // get the link, does not hold Magpie's sessions.
        return Some(Reopen::Terminal {
            id: plain_id(session.id.as_deref()?)?.to_string(),
            folder: claim_folder(session, base),
            resume: "magpie claude run --resume",
            config_dir: is_desktop(session).then_some(MAGPIE_DESKTOP_CONFIG_DIR),
        });
    }
    if let Some(id) = app_id {
        return Some(Reopen::App(claude_link(id)));
    }
    let id = plain_id(session.id.as_deref()?)?.to_string();
    Some(Reopen::Terminal {
        id,
        folder: claim_folder(session, base),
        resume: resume_command(session.agent.as_deref()),
        config_dir: None,
    })
}

fn failed(detail: impl ToString) -> Problem {
    Problem::SessionOpenFailed {
        detail: detail.to_string(),
    }
}

/// Do it. The app link is handed to the system; whether the Claude app opened it cannot be known.
/// The Magpie app is waited for while it starts, so call this off the main thread. A terminal shows
/// any error of `claude --resume` itself.
pub fn open(how: &Reopen) -> Result<(), Problem> {
    match how {
        Reopen::App(url) => open_link(url).map_err(failed),
        Reopen::MagpieApp { app, url } => crate::magpie_app::open(app, url),
        Reopen::Terminal {
            id,
            folder,
            resume,
            config_dir,
        } => open_terminal(id, folder, resume, *config_dir),
    }
}

fn open_terminal(
    id: &str,
    folder: &Path,
    resume: &str,
    config_dir: Option<&'static str>,
) -> Result<(), Problem> {
    if cfg!(windows) {
        let env = match config_dir {
            Some(dir) => format!(
                "$env:CLAUDE_CONFIG_DIR = \"{}\"; ",
                dir.replace("$HOME", "$env:USERPROFILE")
            ),
            None => String::new(),
        };
        let script = format!(
            "Set-Location -LiteralPath {}; {env}{resume} {}",
            powershell_quote(&folder.display().to_string()),
            powershell_quote(id)
        );
        return new_console(powershell())
            .args(["-NoExit", "-NoLogo", "-Command", &script])
            .spawn()
            .map(drop)
            .map_err(failed);
    }
    if !cfg!(target_os = "macos") {
        return Err(failed("not available on this system yet"));
    }
    let script = format!(
        "tell application \"Terminal\"\nactivate\ndo script {}\nend tell",
        applescript_string(&terminal_line(id, folder, resume, config_dir))
    );
    let status = command("/usr/bin/osascript")
        .args(["-e", &script])
        .status()
        .map_err(failed)?;
    status
        .success()
        .then_some(())
        .ok_or_else(|| failed("Terminal did not open"))
}

/// What the new Terminal window types (macOS).
fn terminal_line(
    id: &str,
    folder: &Path,
    resume: &str,
    config_dir: Option<&'static str>,
) -> String {
    let env = match config_dir {
        Some(dir) => format!("CLAUDE_CONFIG_DIR=\"{dir}\" "),
        None => String::new(),
    };
    format!(
        "cd {} && {env}{resume} {}",
        shell_quote(&folder.display().to_string()),
        shell_quote(id)
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn session(id: Option<&str>, app: Option<&str>, folder: Option<&str>) -> AgentSession {
        AgentSession {
            id: id.map(str::to_string),
            app_session_id: app.map(str::to_string),
            folder: folder.map(str::to_string),
            ..Default::default()
        }
    }

    /// A Magpie session of `kind` (Task-A03-market195).
    fn magpie(id: Option<&str>, app: Option<&str>, kind: Option<&str>) -> AgentSession {
        AgentSession {
            agent: Some("claude-magpie".into()),
            id: id.map(str::to_string),
            app_session_id: app.map(str::to_string),
            kind: kind.map(str::to_string),
            ..Default::default()
        }
    }

    #[test]
    fn an_app_session_opens_the_claude_app_link() {
        let s = session(Some("abc"), Some("local_12-ab"), None);
        assert_eq!(
            reopen(&s, Path::new("/p"), None),
            Some(Reopen::App(
                "claude://code/continue?session=local_12-ab".into()
            ))
        );
    }

    #[test]
    fn a_terminal_session_resumes_in_the_claim_folder_or_the_project() {
        let base = std::env::temp_dir().join(format!("allomos-sessions-{}", std::process::id()));
        std::fs::create_dir_all(base.join("wt/a")).unwrap();
        let s = session(Some("9ad4-1e"), None, Some("wt/a"));
        assert_eq!(
            reopen(&s, &base, None),
            Some(Reopen::Terminal {
                id: "9ad4-1e".into(),
                folder: base.join("wt/a"),
                resume: "claude --resume",
                config_dir: None,
            })
        );
        // The folder is gone (a removed worktree): the project folder.
        let gone = session(Some("9ad4-1e"), None, Some("wt/b"));
        assert_eq!(
            reopen(&gone, &base, None),
            Some(Reopen::Terminal {
                id: "9ad4-1e".into(),
                folder: base.clone(),
                resume: "claude --resume",
                config_dir: None,
            })
        );
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn no_session_or_an_odd_id_gives_no_button() {
        assert_eq!(
            reopen(&session(None, None, None), Path::new("/p"), None),
            None
        );
        assert_eq!(
            reopen(
                &session(Some("a; rm -rf ~"), None, None),
                Path::new("/p"),
                None
            ),
            None
        );
        // An odd app ID falls back to the terminal when a plain session ID is recorded.
        assert!(matches!(
            reopen(
                &session(Some("ok"), Some("local_x&y=1"), None),
                Path::new("/p"),
                None
            ),
            Some(Reopen::Terminal { .. })
        ));
    }

    #[test]
    fn the_terminal_line_quotes_the_folder() {
        assert_eq!(
            terminal_line("ab-1", Path::new("/a b/it's"), "claude --resume", None),
            "cd '/a b/it'\\''s' && claude --resume 'ab-1'"
        );
    }

    /// Task-A03-queen969: an Antigravity session resumes with `agy --conversation <id>`.
    #[test]
    fn an_antigravity_session_resumes_with_agy() {
        let mut s = session(Some("c0nv-42"), None, None);
        s.agent = Some("antigravity".into());
        assert_eq!(
            reopen(&s, Path::new("/p"), None),
            Some(Reopen::Terminal {
                id: "c0nv-42".into(),
                folder: PathBuf::from("/p"),
                resume: "agy --conversation",
                config_dir: None,
            })
        );
        assert_eq!(
            terminal_line("c0nv-42", Path::new("/p"), "agy --conversation", None),
            "cd '/p' && agy --conversation 'c0nv-42'"
        );
        // Recorded under another spelling: the same agent.
        assert_eq!(resume_command(Some("Antigravity")), "agy --conversation");
        assert_eq!(
            resume_command(Some("claude-magpie")),
            "magpie claude run --resume"
        );
        assert_eq!(
            resume_command(Some("magpie-claude")),
            "magpie claude run --resume"
        );
        assert_eq!(resume_command(Some("claude-code")), "claude --resume");
        assert_eq!(resume_command(None), "claude --resume");
    }

    #[test]
    fn a_magpie_claude_session_resumes_through_magpie() {
        let mut s = session(Some("m4g-99"), None, None);
        s.agent = Some("claude-magpie".into());
        assert_eq!(
            reopen(&s, Path::new("/p"), None),
            Some(Reopen::Terminal {
                id: "m4g-99".into(),
                folder: PathBuf::from("/p"),
                resume: "magpie claude run --resume",
                config_dir: None,
            })
        );
        assert_eq!(
            terminal_line(
                "m4g-99",
                Path::new("/p"),
                "magpie claude run --resume",
                None
            ),
            "cd '/p' && magpie claude run --resume 'm4g-99'"
        );
    }

    const MAGPIE_APP: &str = "/A/Claude Magpie.app";

    /// Task-A03-owl401: a Magpie desktop session opens in the Magpie app, never the plain one.
    #[test]
    fn a_magpie_desktop_session_opens_in_the_magpie_app() {
        let app = Some(Path::new(MAGPIE_APP));
        let opens = Some(Reopen::MagpieApp {
            app: MAGPIE_APP.into(),
            url: "claude://code/continue?session=local_12-ab".into(),
        });
        let s = magpie(Some("d33-4d"), Some("local_12-ab"), Some("desktop"));
        assert_eq!(reopen(&s, Path::new("/p"), app), opens);
        // The app session ID is enough.
        let s = magpie(None, Some("local_12-ab"), Some("Desktop"));
        assert_eq!(reopen(&s, Path::new("/p"), app), opens);
    }

    /// Task-A03-market195: without the Magpie app (or on Windows), or without an app session ID,
    /// a Magpie desktop session resumes in a terminal through Magpie, with `CLAUDE_CONFIG_DIR` at
    /// Magpie's own config directory.
    #[test]
    fn a_magpie_desktop_session_falls_back_to_a_terminal_with_its_config_dir() {
        let terminal = Some(Reopen::Terminal {
            id: "d33-4d".into(),
            folder: PathBuf::from("/p"),
            resume: "magpie claude run --resume",
            config_dir: Some("$HOME/.claude-magpie-desktop"),
        });
        let s = magpie(Some("d33-4d"), Some("local_12-ab"), Some("desktop"));
        assert_eq!(reopen(&s, Path::new("/p"), None), terminal);
        for app_id in [None, Some(" "), Some("local_x&y=1")] {
            let s = magpie(Some("d33-4d"), app_id, Some("desktop"));
            assert_eq!(
                reopen(&s, Path::new("/p"), Some(Path::new(MAGPIE_APP))),
                terminal
            );
        }
        assert_eq!(
            terminal_line(
                "d33-4d",
                Path::new("/p"),
                "magpie claude run --resume",
                Some("$HOME/.claude-magpie-desktop")
            ),
            "cd '/p' && CLAUDE_CONFIG_DIR=\"$HOME/.claude-magpie-desktop\" magpie claude run --resume 'd33-4d'"
        );
        // Nothing to resume and no Magpie app: no button, rather than the plain Claude app.
        let s = magpie(None, Some("local_12-ab"), Some("desktop"));
        assert_eq!(reopen(&s, Path::new("/p"), None), None);
    }

    #[test]
    fn magpie_terminal_and_plain_claude_sessions_do_not_open_in_the_magpie_app() {
        let app = Some(Path::new(MAGPIE_APP));
        // A Magpie terminal session keeps the default config directory, app ID or not.
        for kind in [Some("terminal"), None] {
            let s = magpie(Some("m4g-99"), Some("local_12-ab"), kind);
            assert_eq!(
                reopen(&s, Path::new("/p"), app),
                Some(Reopen::Terminal {
                    id: "m4g-99".into(),
                    folder: PathBuf::from("/p"),
                    resume: "magpie claude run --resume",
                    config_dir: None,
                })
            );
        }
        // A plain Claude desktop session keeps the app link.
        let claude = AgentSession {
            agent: Some("claude-code".into()),
            id: Some("ab-1".into()),
            app_session_id: Some("local_12-ab".into()),
            kind: Some("desktop".into()),
            ..Default::default()
        };
        assert_eq!(
            reopen(&claude, Path::new("/p"), app),
            Some(Reopen::App(
                "claude://code/continue?session=local_12-ab".into()
            ))
        );
    }
}
