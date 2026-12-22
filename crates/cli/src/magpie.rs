//! Which client this session runs in (Task-A03-market195): a Magpie client — its terminal
//! launcher (`magpie claude run`, `claude-magpie`) or the Magpie Claude desktop app — starts
//! Claude through Magpie, so an `alm` command running inside such a session can look at its own
//! process ancestry and say so. Alm tells; it never refuses.

use std::process::Command;

/// Whether an executable path names a Magpie client: the launcher execs Magpie's own binary and
/// the Magpie Claude desktop app runs under an app whose path contains its name, so any ancestor
/// whose path contains `magpie` means this session runs under Magpie.
fn names_magpie(comm: &str) -> bool {
    comm.to_ascii_lowercase().contains("magpie")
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
