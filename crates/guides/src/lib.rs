//! What `alm guide` tells an AI agent (Task-A05-02), plus agent prompt templates and Codex rules.
//!
//! Kept in its own crate so editing agent workflow wording or prompt templates never touches the
//! taskbag storage layer (`allomos-store`).

pub mod added_task;
mod agent_files;
pub mod codex_rules;
pub mod file_size;
pub mod github_release;
mod goal;
pub mod held_task;
pub mod move_cards;
mod run_modes;
mod topics;
mod workflow;

pub use added_task::added_task_steps;
pub use agent_files::agent_files;
pub use file_size::{claimed_task_reminder, claimed_task_steps, file_size_guide};
pub use github_release::github_release;
pub use goal::{GOAL_PROMPT_VERSION, discuss_request_in, goal, goal_request_in};
pub use held_task::{HeldTask, held_task_rules};
pub use run_modes::run_modes;

use agent_files::AGENT_FILES_EN;
use goal::GOAL_EN;
use run_modes::RUN_MODES_EN;
use topics::{CODEX_RULES, COMMANDS, CUSTOMIZE, RISK_RULES_HEAD, RISK_RULES_TAIL, TASKS, TERMS};
use workflow::WORKFLOW;

/// The topics, in the order `alm guide` prints them.
pub const GUIDE_TOPICS: [&str; 12] = [
    "terms",
    "customize",
    "tasks",
    "commands",
    "workflow",
    "run-modes",
    "agent-files",
    "goal",
    "github-release",
    "move-cards",
    "codex-rules",
    "file-size",
];

/// The topics written in every language of [`RUN_MODES_LANGUAGES`], printed in the task language.
pub const LOCALIZED_TOPICS: [&str; 5] = [
    "run-modes",
    "agent-files",
    "goal",
    "github-release",
    "file-size",
];

/// The languages `alm guide run-modes`, `alm guide agent-files` and `alm guide goal` are written in: those of the Allomos app (`en`, `ja`,
/// `zh-CN`, as `allomos_store::pick_ui_language` picks them).
pub const RUN_MODES_LANGUAGES: [&str; 3] = ["en", "ja", "zh-CN"];

/// The topic `words` name, joined by hyphens (`github release` is `github-release`), and the words
/// after it, which the guide defines and the agent reads (`alm guide github release minor`). The
/// longest run of leading words that names a topic wins; `None` when no leading words name one.
pub fn guide_topic(words: &[String]) -> Option<(&'static str, Vec<String>)> {
    (1..=words.len()).rev().find_map(|n| {
        let name = words[..n].join("-").to_lowercase();
        GUIDE_TOPICS
            .iter()
            .find(|t| **t == name)
            .map(|t| (*t, words[n..].to_vec()))
    })
}

/// A topic of [`LOCALIZED_TOPICS`] in `language`, or `None` when the topic is not one of them or
/// is not written in that language (the agent then translates the English text faithfully).
pub fn localized(topic: &str, language: &str) -> Option<&'static str> {
    match topic {
        "run-modes" => run_modes(language),
        "agent-files" => agent_files(language),
        "goal" => goal(language),
        "github-release" => crate::github_release::github_release(language),
        "file-size" => crate::file_size::file_size_guide(language),
        _ => None,
    }
}

/// Which of [`RUN_MODES_LANGUAGES`] a task language is written in, if any.
pub(crate) fn written_in(language: &str) -> Option<&'static str> {
    let l = language.trim().to_lowercase().replace('_', "-");
    let is = |code: &str| l == code || l.starts_with(&format!("{code}-"));
    if is("en") {
        Some("en")
    } else if is("ja") {
        Some("ja")
    } else if l == "zh" || l == "zh-cn" || l == "zh-sg" || l.starts_with("zh-hans") {
        Some("zh-CN")
    } else {
        None
    }
}

/// One topic of the guide, or all of them when `topic` is `None`. `None` for an unknown topic.
pub fn guide(topic: Option<&str>) -> Option<String> {
    let text = |t: &str| match t {
        "terms" => Some(TERMS),
        "customize" => Some(CUSTOMIZE),
        "tasks" => Some(TASKS),
        "commands" => Some(COMMANDS),
        "workflow" => Some(WORKFLOW),
        "run-modes" => Some(RUN_MODES_EN),
        "agent-files" => Some(AGENT_FILES_EN),
        "goal" => Some(GOAL_EN),
        "github-release" => Some(crate::github_release::GITHUB_RELEASE_EN),
        "move-cards" => Some(crate::move_cards::MOVE_CARDS),
        "codex-rules" => Some(CODEX_RULES),
        "file-size" => Some(crate::file_size::FILE_SIZE_GUIDE_EN),
        _ => None,
    };
    let full = |t: &str| {
        text(t).map(|x| match t {
            // The file itself follows its explanation (Task-A03-pier032).
            "codex-rules" => format!(
                "{x}\nThe file (version {}):\n\n```\n{}```\n",
                crate::codex_rules::VERSION,
                crate::codex_rules::text()
            ),
            // The risk rules, the same text as in the AGENTS.md section (Task-A00-nectar077).
            "workflow" => format!(
                "{x}{RISK_RULES_HEAD}{}{RISK_RULES_TAIL}",
                allomos_core::classify::RISK_RULES
            ),
            _ => x.to_string(),
        })
    };
    match topic {
        Some(t) => full(t),
        None => Some(
            GUIDE_TOPICS
                .iter()
                .filter_map(|t| full(t))
                .collect::<Vec<_>>()
                .join("\n"),
        ),
    }
}
