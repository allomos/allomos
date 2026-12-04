//! Waking a monitored session that ended its turn early (Task-A03-fleet100). A monitored session
//! sometimes stops its reply mid-task (it ends the turn on a "Now I will…" line) and then sits
//! quiet at its prompt: with no heartbeats coming, the run would wait out the whole heartbeat
//! limit and hand the task to a new session. On macOS the monitor can see the tab instead: once
//! its output has been quiet past [`QUIET`] while its agent still runs, the monitor reads what the
//! tab shows ([`crate::session_tab::text_of`]) and — only when it recognises the agent's own
//! empty input prompt, in the exact layout captured from real sessions (approver 2026-12-04:
//! 做法 B, "send only when the safe screen is recognised") — types one "continue" line into it,
//! the way it types the exit command ([`crate::session_tab::type_line`]). A permission prompt, a
//! menu or any screen it does not recognise is never typed into: those sessions follow the
//! existing lost rules. One idle episode gets one nudge ([`crate::flow::Working::nudged`]): if
//! the nudge works the tab prints again, which ends the episode, so a later stop is a new one;
//! if it does not, the mark stays and the heartbeat rules take the task over. Windows cannot
//! read Terminal-style tabs this way, so nothing is scanned there ([`supported`]).

use allomos_core::State;

use crate::flow::Working;

/// How long the tab's output must be quiet before its agent is considered stopped mid-task
/// ("a few minutes", the card): well under the project's 30-minute lost limit, so the wake
/// attempt comes first; well over a minute, so a long thinking pause is not taken for a stop.
pub const QUIET: std::time::Duration = std::time::Duration::from_secs(180);

/// Whether this platform can read and type into the tab (macOS only so far, the card).
pub fn supported() -> bool {
    cfg!(target_os = "macos")
}

/// What to send, in the task language.
pub fn nudge_text(language: &str) -> &'static str {
    match crate::request::lang(language) {
        "zh-CN" => "继续",
        "ja" => "続行してください",
        _ => "continue",
    }
}

/// The tab of one session as the monitor sees it in one look.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Peek {
    /// The agent whose session the tab shows.
    pub agent: String,
    /// Seconds since the tab's output last moved (its terminal device's modification time).
    pub quiet_secs: u64,
    /// Whether the agent still runs in the tab (Terminal's `busy`); `None` when it was not
    /// asked, which never wakes anything: a decision is not made on a guess.
    pub running: Option<bool>,
    /// What the tab shows now (Terminal's `contents`); `None` when it was not asked or cannot
    /// be read.
    pub text: Option<String>,
}

/// What the monitor decides about one session from one look. `nudged` is when (ms) this episode
/// was woken before, from [`Working::nudged`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    /// The tab prints again: the episode is over, so a later stop may be woken once more.
    Clear,
    /// Nothing to do: leave the session to the heartbeat rules.
    Wait,
    /// An empty input prompt, quiet past [`QUIET`] and not woken yet: type [`nudge_text`].
    Nudge,
}

/// One look's decision.
pub fn decide(peek: &Peek, nudged: Option<i64>) -> Action {
    if peek.quiet_secs < QUIET.as_secs() {
        // Printing again: this episode (woken or not) is over.
        return if nudged.is_some() {
            Action::Clear
        } else {
            Action::Wait
        };
    }
    // Quiet past the limit. Only a running agent can be woken: one that exited is the tab
    // countdown's and the lost rules' business. Already woken once this episode and still
    // quiet: the card says the heartbeat rules take it over (只催一次), so the screen is
    // never even read again.
    if nudged.is_some() || peek.running != Some(true) {
        return Action::Wait;
    }
    // A tab whose screen cannot be read is never typed into.
    match peek.text.as_deref() {
        Some(text) if at_empty_prompt_for(&peek.agent, text) => Action::Nudge,
        // A prompt the monitor does not recognise (a permission box, a menu, an unknown
        // screen): never type blind; the heartbeat rules decide.
        _ => Action::Wait,
    }
}

/// Whether the task is still this session's to wake: in progress, claimed by it, and still
/// held under the same name — the same guard the lost rules use, minus the beat test (the
/// whole point is that no beat comes).
pub fn still_ours(w: &Working, tasks: &[allomos_core::Task]) -> bool {
    tasks.iter().find(|t| t.id == w.id).is_some_and(|t| {
        t.state == State::InProgress && w.seen_held && w.holder.is_some() && t.holder == w.holder
    })
}

/// Horizontal rule of box-drawing dashes, as these prompts draw it (at least 20 wide).
fn is_rule(line: &str) -> bool {
    line.chars().all(|c| c == '─') && line.chars().count() >= 20
}

/// The tab's contents as plain lines: terminal escapes stripped, blank lines dropped.
pub fn plain_lines(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut chars = text.chars().peekable();
    let mut line = String::new();
    while let Some(c) = chars.next() {
        if c != '\x1b' {
            if c == '\r' || c == '\n' {
                if !line.trim().is_empty() {
                    out.push(line.trim().to_string());
                }
                line.clear();
            } else {
                line.push(c);
            }
            continue;
        }
        // An escape sequence: CSI `ESC [ … <final>`, OSC `ESC ] … <BEL|ST>`, or a short form.
        match chars.next() {
            Some('[') => {
                // The final byte of a CSI sequence is in `@`–`~`.
                for c in chars.by_ref() {
                    if ('@'..='~').contains(&c) {
                        break;
                    }
                }
            }
            Some(']') => {
                while let Some(c) = chars.next() {
                    if c == '\x07' {
                        break;
                    }
                    if c == '\x1b' {
                        chars.next(); // the second byte of a two-byte ST
                        break;
                    }
                }
            }
            Some('(') | Some(')') | Some('#') | Some('%') => {
                chars.next();
            }
            _ => {}
        }
    }
    if !line.trim().is_empty() {
        out.push(line.trim().to_string());
    }
    out
}

/// Whether the tab shows `agent`'s own empty input prompt, in the layout captured from real
/// sessions (macOS Terminal, 2026-12-04). Each family matches its prompt's exact last lines;
/// anything else — a permission prompt, a trust or option menu, an unknown screen — says no,
/// and nothing is typed on it.
pub fn at_empty_prompt_for(agent: &str, text: &str) -> bool {
    let lines = plain_lines(text);
    let has = |needle: &str| lines.iter().any(|l| l.contains(needle));
    let from_end = |n: usize| lines.len().checked_sub(n).and_then(|i| lines.get(i));
    match crate::accounts::base_agent(agent) {
        // Claude Code and Magpie Claude: rule, the `❯` input line (its placeholder text
        // allowed), rule, and a mode footer. Mid-turn the footer adds "esc to interrupt"; a
        // trust or permission menu puts its options after `❯` instead of the closing rule.
        "claude_cli" | "claude_magpie_cli" => {
            lines.len() >= 4
                && is_rule(from_end(4).unwrap())
                && from_end(3).unwrap().starts_with('❯')
                && is_rule(from_end(2).unwrap())
                && from_end(1).unwrap().contains("shift+tab to cycle")
                && !has("esc to interrupt")
        }
        // Codex: its input line starts with `›` (empty, or with its "Ask Codex to do anything"
        // placeholder), within the last three lines, its ` · ` footer below it and nothing
        // under the footer. An approval prompt asks y/n; a menu marks a row with `❯`: either
        // refuses the nudge.
        "codex_cli" => {
            !has("❯")
                && !has("y/n")
                && lines.len() >= 3
                && (2..=3).any(|n| {
                    lines[lines.len() - n]
                        .strip_prefix('›')
                        .is_some_and(|rest| {
                            rest.trim().is_empty() || rest.trim() == "Ask Codex to do anything"
                        })
                        && lines[lines.len() - n + 1..]
                            .iter()
                            .all(|f| f.contains(" · "))
                })
        }
        // Antigravity: rule, the `>` prompt line (it carries the mode text), rule, and a
        // footer with "? for shortcuts". A trust or confirmation menu puts its options after
        // the `>` line, where the closing rule would be.
        "antigravity_cli" => {
            lines.len() >= 4
                && is_rule(from_end(4).unwrap())
                && from_end(3).unwrap().starts_with("> ")
                && is_rule(from_end(2).unwrap())
                && from_end(1).unwrap().contains("for shortcuts")
        }
        // The app agents have no tab of ours to read.
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A Claude Code tab stopped at its empty prompt (captured 2026-12-04, a real session).
    const CLAUDE_IDLE: &str = concat!(
        " ▘▘   ▝▝   ~/coding/glidepace/allomos\n",
        "────────────────────────────────────────────────────────────────────────\n",
        "❯ Try \"how does runner.rs work?\"\n",
        "────────────────────────────────────────────────────────────────────────\n",
        "  ⏵⏵ auto mode on (shift+tab to cycle)\n",
    );

    /// A Claude Code tab mid-turn (captured from a busy window): spinner and esc to interrupt.
    const CLAUDE_WORKING: &str = concat!(
        "✽ Gitifying… (16m 34s · ↓ 57.2k tokens · thought for 6s)\n",
        "────────────────────────────────────────────────────────────────────────\n",
        "❯ \n",
        "────────────────────────────────────────────────────────────────────────\n",
        "  ⏵⏵ auto mode on (shift+tab to cycle) · esc to interrupt\n",
    );

    /// A Claude Code folder-trust menu (captured from a real window): options, not a prompt.
    const CLAUDE_TRUST: &str = concat!(
        " Security guide\n",
        " ❯ No, exit\n",
        "   Yes, I trust this folder\n",
        " Enter to confirm · Esc to cancel\n",
    );

    /// A Codex tab at its empty input box with the footer below it (captured, overlay closed).
    const CODEX_IDLE: &str = concat!(
        "›\n",
        "  GPT-6.2-Sol medium · /private/tmp\n",
        "                              ⚠ 2 warnings · f2 to view\n",
    );

    /// Codex's first screen: the same box with its placeholder text.
    const CODEX_STARTUP: &str = concat!(
        "› Ask Codex to do anything\n",
        "  GPT-6.2-Sol medium · /private/tmp\n",
        "  ← for agents · ? for shortcuts          ⚠ 2 warnings · f2 to view\n",
    );

    /// A Codex approval prompt asking y/n: never nudge.
    const CODEX_APPROVAL: &str = concat!(
        "  Run this command? (y/n)\n",
        "›\n",
        "  GPT-6.2-Sol medium · /private/tmp\n",
    );

    /// An Antigravity tab at its prompt (captured from a real window).
    const AGY_IDLE: &str = concat!(
        "────────────────────────────────────────────────────────────────────────\n",
        "> Auto mode: edits & safe commands auto-approved (shift+tab to cycle)\n",
        "────────────────────────────────────────────────────────────────────────\n",
        "? for shortcuts                        auto · Gemini 4 Neon · medium\n",
    );

    /// Antigravity's trust menu (captured from a real window): options after the `>` line.
    const AGY_TRUST: &str = concat!(
        "Do you trust the contents of this project?\n",
        "> Yes, I trust this folder\n",
        "  No, exit\n",
        " ↑/↓ Navigate · enter Confirm\n",
        "                                   auto · Gemini 4 Neon · medium\n",
    );

    fn peek(agent: &str, quiet_secs: u64, running: Option<bool>, text: Option<&str>) -> Peek {
        Peek {
            agent: agent.into(),
            running,
            quiet_secs,
            text: text.map(|t| t.to_string()),
        }
    }

    #[test]
    fn each_agents_empty_prompt_is_recognised() {
        for (agent, screen) in [
            ("claude_cli", CLAUDE_IDLE),
            ("claude_magpie_cli", CLAUDE_IDLE),
            ("codex_cli", CODEX_IDLE),
            ("codex_cli", CODEX_STARTUP),
            ("antigravity_cli", AGY_IDLE),
        ] {
            assert!(
                at_empty_prompt_for(agent, screen),
                "{agent} should match:\n{screen}"
            );
        }
        // An extra account's agent shows the same screen as its base.
        assert!(at_empty_prompt_for("claude_cli:a1", CLAUDE_IDLE));
    }

    #[test]
    fn a_working_screen_a_menu_or_anything_unrecognised_is_never_a_prompt() {
        for (agent, screen) in [
            ("claude_cli", CLAUDE_WORKING),
            ("claude_cli", CLAUDE_TRUST),
            ("claude_magpie_cli", CLAUDE_TRUST),
            ("codex_cli", CODEX_APPROVAL),
            ("antigravity_cli", AGY_TRUST),
            // A bare shell prompt, an empty tab, a box with no footer, another agent.
            ("claude_cli", "wanghui@WANGs-MBA-2023 ~ %"),
            ("codex_cli", ""),
            (
                "antigravity_cli",
                "────────────────────────────────────────────────────────────────────────\n❯ \n",
            ),
            ("claude_app", CLAUDE_IDLE),
        ] {
            assert!(
                !at_empty_prompt_for(agent, screen),
                "{agent} should not match:\n{screen}"
            );
        }
    }

    #[test]
    fn escapes_and_carriage_returns_do_not_hide_the_prompt() {
        let raw = "\x1b[7m banner \x1b[0m\r\n\x1b]0;window title\x07────────────────────────────────────────────────────────────────────────\r❯ \r\n────────────────────────────────────────────────────────────────────────\n  ⏵⏵ auto mode on (shift+tab to cycle)\n";
        assert!(at_empty_prompt_for("claude_cli", raw));
    }

    #[test]
    fn quiet_past_the_limit_at_the_prompt_nudges_once() {
        let p = peek("claude_cli", 200, Some(true), Some(CLAUDE_IDLE));
        assert_eq!(decide(&p, None), Action::Nudge);
        // Already woken this episode and still quiet: no second nudge; the heartbeat rules
        // take it over at the project's limit (催过仍不动：按失联规则).
        assert_eq!(decide(&p, Some(1000)), Action::Wait);
    }

    #[test]
    fn a_session_still_printing_or_gone_is_left_alone() {
        // Not quiet long enough yet: nothing to do.
        let busy = peek("claude_cli", 30, Some(true), Some(CLAUDE_WORKING));
        assert_eq!(decide(&busy, None), Action::Wait);
        // An earlier episode's nudge is forgotten once the tab prints again.
        assert_eq!(decide(&busy, Some(1000)), Action::Clear);
        // Quiet, but its agent exited (busy false): the countdown and the lost rules decide.
        let gone = peek("claude_cli", 400, Some(false), Some(CLAUDE_IDLE));
        assert_eq!(decide(&gone, None), Action::Wait);
        // A tab whose screen cannot be read is never typed into.
        let blind = peek("claude_cli", 400, Some(true), None);
        assert_eq!(decide(&blind, None), Action::Wait);
        // A tab whose busy flag cannot be told: not guessed at.
        let unsure = peek("claude_cli", 400, None, Some(CLAUDE_IDLE));
        assert_eq!(decide(&unsure, None), Action::Wait);
    }

    #[test]
    fn an_unrecognised_screen_never_gets_a_nudge_even_when_quiet() {
        let p = peek("codex_cli", 400, Some(true), Some(CODEX_APPROVAL));
        assert_eq!(decide(&p, None), Action::Wait);
        let p = peek("claude_cli", 400, Some(true), Some(CLAUDE_TRUST));
        assert_eq!(decide(&p, None), Action::Wait);
    }

    #[test]
    fn the_nudge_word_follows_the_task_language() {
        assert_eq!(nudge_text("zh-CN"), "继续");
        assert_eq!(nudge_text("ja"), "続行してください");
        assert_eq!(nudge_text("en"), "continue");
        assert_eq!(nudge_text("de"), "continue");
    }

    #[test]
    fn only_a_session_holding_its_own_in_progress_task_can_be_woken() {
        use allomos_core::{Task, heartbeat};
        let w = Working {
            agent: "claude_cli".into(),
            id: "T-1".into(),
            session_id: None,
            tab: None,
            at: 0,
            seen_held: true,
            seen: String::new(),
            changed: 0,
            holder: Some("me".into()),
            prior: None,
            prior_session: None,
            awaiting_approval: None,
            nudged: None,
        };
        let task = |state: &str, holder: Option<&str>| {
            let mut t: Task = serde_json::from_value(serde_json::json!({
                "id": "T-1", "title": "x", "area": "A01", "state": state,
                "heartbeat": {"by": "me", "at": heartbeat::format_utc(1)},
            }))
            .unwrap();
            t.holder = holder.map(String::from);
            t
        };
        // Its own, in progress: wakeable.
        assert!(still_ours(&w, &[task("in_progress", Some("me"))]));
        // Finished states and another holder are the follow's business, not a wake's.
        for (state, holder) in [
            ("done", Some("me")),
            ("dropped", Some("me")),
            ("waiting", Some("me")),
            ("in_progress", Some("someone else")),
            ("ready", None),
        ] {
            assert!(
                !still_ours(&w, &[task(state, holder)]),
                "{state}/{holder:?}"
            );
        }
    }
}
