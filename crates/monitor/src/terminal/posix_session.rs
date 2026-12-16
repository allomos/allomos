//! Build interactive agent launch commands for the POSIX terminal.

use std::path::{Path, PathBuf};

use crate::flow::Choice;
use crate::permissions::{
    ClaudeEnv, ClaudeLaunchMode, add_dirs, antigravity_settings_arg, claude_permission_args,
};
use crate::test_commands::TestCommands;

use super::{
    CODEX_SANDBOX, MAGPIE_AUTO_MODE_ENV, REQUEST_ARG, choice_args, codex_quiet_policy, shell_quote,
};

#[allow(clippy::too_many_arguments)]
pub fn session_command_with_quiet(
    id: &str,
    session_id: Option<&str>,
    quiet: bool,
    dirs: &[PathBuf],
    taskbag: Option<&Path>,
    choice: &Choice,
    config: Option<(&str, &Path)>,
    claude: Option<&ClaudeEnv>,
) -> Option<String> {
    shell_session(
        id, session_id, quiet, dirs, taskbag, choice, config, claude, None,
    )
}

#[allow(clippy::too_many_arguments)]
pub(super) fn shell_session(
    id: &str,
    session_id: Option<&str>,
    quiet: bool,
    dirs: &[PathBuf],
    taskbag: Option<&Path>,
    choice: &Choice,
    config: Option<(&str, &Path)>,
    claude: Option<&ClaudeEnv>,
    tests: Option<&TestCommands>,
) -> Option<String> {
    let request = REQUEST_ARG;
    let chosen = choice_args(id, choice, shell_quote);
    let mode = ClaudeLaunchMode::for_agent(id, quiet);
    match (id, session_id) {
        ("claude_cli", Some(s)) => Some(format!(
            "claude --session-id {} {chosen}{}{request}",
            shell_quote(s),
            claude_permission_args(mode, dirs, taskbag, config, claude, true, shell_quote, "--")
        )),
        ("claude_cli", None) => Some(format!(
            "claude {chosen}{}{request}",
            claude_permission_args(mode, dirs, taskbag, config, claude, true, shell_quote, "--")
        )),
        ("claude_magpie_cli", Some(s)) => Some(format!(
            "{MAGPIE_AUTO_MODE_ENV} magpie claude run --session-id {} {chosen}{}{request}",
            shell_quote(s),
            claude_permission_args(mode, dirs, taskbag, config, claude, true, shell_quote, "--")
        )),
        ("claude_magpie_cli", None) => Some(format!(
            "{MAGPIE_AUTO_MODE_ENV} magpie claude run {chosen}{}{request}",
            claude_permission_args(mode, dirs, taskbag, config, claude, true, shell_quote, "--")
        )),
        ("codex_cli", _) => Some(format!(
            "codex {CODEX_SANDBOX}{}{}{chosen}{request}",
            add_dirs(dirs, shell_quote),
            if quiet {
                codex_quiet_policy()
            } else {
                String::new()
            }
        )),
        ("antigravity_cli", _) => Some(format!(
            "agy {}{}{chosen}-i {request}",
            add_dirs(dirs, shell_quote),
            antigravity_settings_arg(taskbag, quiet, tests, shell_quote)
        )),
        _ => None,
    }
}
