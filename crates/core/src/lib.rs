//! Allomos project rules.
//!
//! This crate knows what a project, an area, an iteration, a task and an event are, and checks the JSON
//! that describes them. It never touches the disk: callers hand it file names and
//! file contents, and get back typed values plus a list of [`Issue`]s.

pub mod approval;
pub mod audit;
pub mod branch;
pub mod canonical;
pub mod card;
pub mod check_result;
pub mod classify;
pub mod conflict;
pub mod decision;
pub mod difficulty;
pub mod duties;
pub mod effect;
pub mod event;
pub mod evidence;
pub mod exception;
pub mod file_size;
pub mod folders;
pub mod handover;
pub mod heartbeat;
pub mod ids;
pub mod labels;
pub mod link;
mod model;
pub mod new_tasks;
pub mod ops;
mod problem;
pub mod project_notes;
pub mod queue;
pub mod reopen;
pub mod request;
pub mod retention;
pub mod risk;
pub mod takeover;
pub mod traces;
mod validate;
pub mod witness;

pub use model::{
    AgentSession, AppliedRules, Area, BLOCKERS_FROM, DEFAULT_CONTEXT_GATE, DEFAULT_QUOTA_GATE,
    DEFAULT_WRITE_WHEN, Extra, FORMAT, FORMAT_VERSION, Gates, HandoffRules, Iteration,
    IterationState, LABELS_FROM, LabelEntry, Project, ProjectFolder, READ_FROM, State,
    TASK_LANGUAGE_UI, Task, Taskbag, default_labels, folder_name_from, format_version,
    valid_folder_name, valid_language,
};
pub use problem::Problem;
pub use validate::{
    Issue, Loaded, event_notes, parse_area, parse_event, parse_iteration, parse_project,
    parse_task, unknown_notes, valid_date, validate_taskbag,
};
