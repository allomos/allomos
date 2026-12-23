//! Which client this session runs in (Task-A03-market195): a Magpie client — its terminal
//! launcher (`magpie claude run`, `claude-magpie`) or the Magpie Claude desktop app — starts
//! Claude through Magpie, so an `alm` command running inside such a session can look at its own
//! process ancestry and say so. Alm tells; it never refuses.

use std::process::Command;

use allomos_core::AgentSession;

/// Whether an executable path names a Magpie client: the launcher execs Magpie's own binary and
/// the Magpie Claude desktop app runs under an app whose path contains its name, so any ancestor
/// whose path contains `magpie` means this session runs under Magpie.
fn names_magpie(comm: &str) -> bool {
    comm.to_ascii_lowercase().contains("magpie")
}

/// Whether `alm session` (what it was given, and what the task records) is about the session it runs
/// in, `own`, gives no agent, and leaves the record saying plain Claude. Another session's record is
/// never corrected: this process's ancestry says nothing about that one. `own` or the record's ID
/// unknown: false.
pub fn says_plain_claude(
    given: &AgentSession,
    recorded: Option<&AgentSession>,
    own: Option<&str>,
) -> bool {
    let id = given
        .id
        .as_deref()
        .or_else(|| recorded.and_then(|s| s.id.as_deref()));
    let agent = recorded
        .and_then(|s| s.agent.as_deref())
        .map(allomos_store::quota_agent_id);
    given.agent.is_none()
        && own.is_some()
        && id.map(str::trim) == own
        && agent.as_deref() == Some("claude-code")
}

/// True when this process runs under a Magpie client: walk its parent chain and look for an
/// executable path that names Magpie. Without `ps`, or when the scan fails, false: nothing is
/// corrected then, and what the agent recorded stays (tells, never refuses).
pub fn runs_under_magpie() -> bool {
    let out = Command::new("ps")
        .args(["-axo", "pid=,ppid=,comm="])
        .output();
    let Ok(out) = out else {
        return false;
    };
    let Ok(text) = String::from_utf8(out.stdout) else {
        return false;
    };
    under_magpie(&text, std::process::id(), 24)
}

/// From `ps -axo pid=,ppid=,comm=` output: walk up from `pid` at most `depth` parents and say
/// whether any of them (or `pid` itself) runs under an executable path that names Magpie.
fn under_magpie(ps: &str, pid: u32, depth: usize) -> bool {
    let rows: Vec<(u32, u32, String)> = ps
        .lines()
        .filter_map(|line| {
            let mut fields = line.split_whitespace();
            let id: u32 = fields.next()?.parse().ok()?;
            let parent: u32 = fields.next()?.parse().ok()?;
            Some((id, parent, fields.collect::<Vec<_>>().join(" ")))
        })
        .collect();
    let mut current = pid;
    for _ in 0..depth {
        let Some(row) = rows.iter().find(|(id, _, _)| *id == current) else {
            return false;
        };
        if names_magpie(&row.2) {
            return true;
        }
        if row.1 == 0 || row.1 == current {
            return false;
        }
        current = row.1;
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    const CHAIN: &str = "\
1 0 /sbin/launchd
500 1 /Applications/magpie.app/Contents/MacOS/magpie
501 500 /Users/x/.claude/local/claude
700 501 /bin/zsh
800 700 /Users/x/dev/claude
";

    #[test]
    fn a_magpie_ancestor_means_the_session_runs_under_magpie() {
        // The claude process under Magpie's own.
        assert!(under_magpie(CHAIN, 501, 24));
        // Anything below it: zsh, and Claude Code itself.
        assert!(under_magpie(CHAIN, 700, 24));
        assert!(under_magpie(CHAIN, 800, 24));
        // The Magpie app's own process.
        assert!(under_magpie(CHAIN, 500, 24));
    }

    #[test]
    fn only_this_sessions_own_plain_claude_record_is_corrected() {
        let s = |agent: Option<&str>, id: Option<&str>| AgentSession {
            agent: agent.map(str::to_string),
            id: id.map(str::to_string),
            ..Default::default()
        };
        let none = s(None, None);
        for agent in ["claude", "claude-code"] {
            let mine = s(Some(agent), Some("me"));
            assert!(says_plain_claude(&none, Some(&mine), Some("me")));
            // The ID given now is this session's, whatever was recorded.
            let old = s(Some(agent), Some("old"));
            assert!(says_plain_claude(
                &s(None, Some("me")),
                Some(&old),
                Some("me")
            ));
            // Another session's record, or no way to tell whose it is.
            assert!(!says_plain_claude(&none, Some(&old), Some("me")));
            assert!(!says_plain_claude(
                &s(None, Some("x")),
                Some(&mine),
                Some("me")
            ));
            assert!(!says_plain_claude(&none, Some(&mine), None));
            assert!(!says_plain_claude(
                &none,
                Some(&s(Some(agent), None)),
                Some("me")
            ));
            // The agent was given: it stays.
            assert!(!says_plain_claude(
                &s(Some("claude-code"), None),
                Some(&mine),
                Some("me")
            ));
        }
        // Not plain Claude, or nothing recorded.
        assert!(!says_plain_claude(
            &none,
            Some(&s(Some("codex"), Some("me"))),
            Some("me")
        ));
        assert!(!says_plain_claude(
            &none,
            Some(&s(Some("claude-magpie"), Some("me"))),
            Some("me")
        ));
        assert!(!says_plain_claude(&none, None, Some("me")));
    }

    #[test]
    fn no_magpie_ancestor_means_no() {
        let plain = "1 0 /sbin/launchd\n500 1 /Applications/Claude.app/Contents/MacOS/Claude\n600 500 /bin/zsh\n";
        assert!(!under_magpie(plain, 500, 24));
        assert!(!under_magpie(plain, 600, 24));
    }

    #[test]
    fn depth_and_a_missing_row_stop_the_walk() {
        // Magpie is above the depth limit: 800 -> 700 -> 501 -> 500 is four steps.
        assert!(!under_magpie(CHAIN, 800, 3));
        assert!(under_magpie(CHAIN, 800, 4));
        // The process is not in the output at all.
        assert!(!under_magpie(CHAIN, 999, 24));
        // An empty output.
        assert!(!under_magpie("", 1, 24));
    }

    #[test]
    fn a_path_with_spaces_is_read_whole() {
        // The Magpie Claude desktop app's path contains spaces.
        let spaced = "1 0 /sbin/launchd\n500 1 /Users/x/Applications/Claude Magpie.app/Contents/MacOS/Claude\n600 500 /bin/claude\n";
        assert!(under_magpie(spaced, 600, 24));
    }
}
