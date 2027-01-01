//! Problem codes: everything Allomos's Rust side can report to a person.
//!
//! Rust never sends sentences to the interface. It sends a code plus its details
//! (`params`), and the interface words the code in the chosen language (R94). Each code
//! also has one English wording here, for logs and for the `alm` command.
//!
//! The list is declared once, through `problems!`, so a new code is always part of
//! [`Problem::CODES`]; a test writes that list to `apps/web/src/i18n/codes.json`, where
//! the interface's translation check requires words for every code.

use serde::Serialize;

macro_rules! problems {
    (@param_type) => { String };
    (@param_type $ty:ty) => { $ty };
    ($(
        $(#[$doc:meta])*
        $variant:ident $({ $($param:ident $(: $ty:ty)?),* $(,)? })? => $code:literal, $english:literal;
    )*) => {
        /// One thing that is wrong, as a code plus its details.
        #[derive(Debug, Clone, PartialEq, Eq, Serialize)]
        #[serde(tag = "code", content = "params")]
        pub enum Problem {
            $(
                $(#[$doc])*
                #[serde(rename = $code)]
                $variant $({ $($param: problems!(@param_type $($ty)?)),* })?,
            )*
        }

        impl Problem {
            /// Every code, with the names of its details, in declaration order.
            pub const CODES: &'static [(&'static str, &'static [&'static str])] =
                &[$(($code, &[$($(stringify!($param)),*)?])),*];

            /// The stable code, for example `field_missing`.
            pub fn code(&self) -> &'static str {
                match self {
                    $(Problem::$variant { .. } => $code,)*
                }
            }

            /// The English wording, with details filled in.
            pub fn english(&self) -> String {
                match self {
                    $(
                        #[allow(unused_variables)]
                        Problem::$variant $({ $($param),* })? => format!($english),
                    )*
                }
            }
        }
    };
}

problems! {
    /// The file is not valid JSON, or a value has the wrong type. `detail` is the parser's own text.
    NotJson { detail } => "not_json", "This file could not be read as JSON for Allomos: {detail}.";
    FieldMissing => "field_missing", "This required field is missing.";
    /// A reminder, not an error (Task-A01-piano403): the file is read and the field kept as it is.
    FieldUnknown => "field_unknown", "This version of Allomos does not know this field: a newer version may have added it (update, then look again), or its name is mistyped. It is kept as it is.";
    /// A reminder, not an error (Task-A01-piano403): the item is shown with this value, kept as it is.
    ValueUnknown { value } => "value_unknown", "This version of Allomos does not know the value {value}: a newer version may have added it (update, then look again), or it is mistyped. It is kept as it is, and this version does not change it.";
    /// Task-A04-02-04 (R68): something only the computer itself can do, asked from a companion page.
    CompanionDesktopOnly { op } => "companion_desktop_only", "This can only be done on the computer itself, in the Allomos desktop app ({op}).";
    /// Task-A01-dime494 (decision 0019): a folder name that is not one of the taskbag's folders.
    FolderUnknown { folder, folders } => "folder_unknown", "{folder} is not one of this taskbag's project folders ({folders}).";
    /// A difficulty that is not a whole number from 1 to 5 (Task-A01-actor813).
    DifficultyInvalid { value } => "difficulty_invalid", "{value} is not a difficulty: use a whole number from 1 (very easy) to 5 (very hard).";
    /// A difficulty range that is not `<low>-<high>` or one level (`alm next --difficulty`).
    DifficultyRangeInvalid { value } => "difficulty_range_invalid", "{value} is not a difficulty range: use two levels from 1 to 5 with a dash, the lower first (1-3), or one level (4).";
    /// A folder's short name must be lowercase letters, digits and `-`.
    FolderNameInvalid { name } => "folder_name_invalid", "{name} is not a valid folder name: use lowercase letters, digits and -, at most 40.";
    FolderNameTaken { name } => "folder_name_taken", "Two project folders are named {name}; each needs its own name.";
    /// `alm add task` while folders are bound, with neither `--folder` nor `--no-folder`.
    FolderChoiceMissing { folders } => "folder_choice_missing", "Say which project folder this task belongs to: --folder <name> (repeatable) or --no-folder. This taskbag's folders: {folders}.";
    /// Task folders need `allomos/6`; this taskbag is still in an older format.
    UpgradeFirst { found, current } => "upgrade_first", "This taskbag is in {found}; task folders need {current}. Install the newest Allomos, then run alm upgrade (older Allomos versions refuse an upgraded taskbag).";
    /// Task-A05-yeti951, decision 0020: a label removed from the table is still on some tasks.
    LabelInUse { label, tasks } => "label_in_use", "The label {label} cannot be removed from the label table: these tasks still carry it: {tasks}. Remove it from them first.";
    /// Decision 0020, 5: a label not yet in the table was added to it (a warning: `alm` tells).
    LabelAddedToTable { id, label } => "label_added_to_table", "Added the label {label} to this project's label table (it was not in it yet). If that was a typo, remove it from the task (`alm label {id} --remove \"{label}\"`) and from the table (`alm labels remove \"{label}\"`).";
    /// Decision 0020: the built-in labels cannot be removed or renamed.
    LabelBuiltIn { label } => "label_built_in", "{label} is a built-in label: it cannot be removed or renamed.";
    /// Decision 0020: `alm label --remove` for a label the task does not carry.
    LabelNotOnTask { id, label } => "label_not_on_task", "{id} does not carry the label {label}.";
    /// Decision 0020: `alm checked --as-label` with a label that is not a "by human" one.
    LabelNotByHuman { label } => "label_not_by_human", "{label} is not a human-check label: use locally verified by human or deployed and verified by human.";
    /// Decision 0020: `alm done` without `--without-human-check` on a task with no "by human" label.
    HumanCheckLabelMissing { id } => "human_check_label_missing", "{id} has no human-check label yet. If a person checked it, add one first (`alm checked {id}`, or `alm label {id} \"locally verified by human\"` / `\"deployed and verified by human\"`); otherwise finish it with `alm done {id} --without-human-check \"<why>\" --steps <file.md>`.";
    /// Decision 0027 § 5 (Task-A01-stable046): the project's limit "a high-risk task cannot be
    /// finished without the human check" is on, and the task's recorded risk is high.
    HighRiskNeedsHumanCheck { id } => "high_risk_needs_human_check", "{id} is recorded as high risk, and this project's Risk management setting \"a high-risk task cannot be finished without the human check\" is on: it cannot be finished with --without-human-check. A person checks it first (`alm checked {id}`), then `alm done {id}`; until then park it for the check with `alm wait {id} --on \"Human check: <what to try>\"`.";
    /// Decision 0020: an `allomos/5` or `allomos/6` taskbag is read, but not written, until upgraded.
    /// Task-A01-gusto404 (decision 0021 § 3): a checkpoint is signed with this computer's key, and
    /// this computer has none (no key store Allomos can use yet).
    NoSigningKey => "no_signing_key", "This computer has no signing key: Allomos keeps it in the system's key store, and has none it can use here yet (it has the macOS Keychain and the Windows Credential Manager). Nothing was written. Changes made here are written unsigned, and `alm audit` lists them.";
    /// Task-A01-ring220: Replace key… could not save the new key in the system's key store.
    SigningKeyNotSaved => "signing_key_not_saved", "The new signing key could not be saved in this computer's key store, so the key was not replaced. Nothing was written to any taskbag; the old key is still this computer's.";
    TaskbagToUpgrade { found, current } => "taskbag_to_upgrade", "This taskbag is in {found}; this Allomos reads it but writes only {current}, whose labels have a new shape. Nothing was changed. Run `alm upgrade` (or Update the taskbag… in the Allomos app) first; older Allomos versions refuse an upgraded taskbag.";
    /// Task-A01-piano403: the state was written by a newer Allomos, or mistyped.
    StateUnknown { id, state } => "state_unknown", "{id} has the state {state}, which this version of Allomos does not know, so it does not change it. Update Allomos, or correct the state in its file.";
    /// Decision 0026: a task still in the `blocked` state of a taskbag before `allomos/9`.
    BlockedStateOld { id } => "blocked_state_old", "{id} has the state blocked, which is no longer a state: blocked is now worked out from its blockers. Upgrade the taskbag (`alm upgrade` says what that does): the task gets back the state it had before it was blocked.";
    InvalidChoice { value } => "invalid_choice", "{value} is not a valid value here: it must be a word in quotes.";
    InvalidId { id } => "invalid_id", "\"{id}\" is not a valid ID. Use 1–64 letters, digits, '-' or '_'.";
    WrongFormat { expected, found } => "wrong_format", "Expected \"{expected}\" but found \"{found}\". This version of Allomos reads only \"{expected}\".";
    /// The taskbag was written by a newer Allomos (Task-A01-25). The person chooses what happens.
    TaskbagNewer { found, supported } => "taskbag_newer", "This taskbag is written in the format \"{found}\", newer than this Allomos understands (\"{supported}\"). Stop and let the person choose: update Allomos now, or let you go on working with the taskbag's files directly, from your own understanding of the newer format.";
    /// The taskbag was written by an older Allomos (any format below this one's). It is not read
    /// or changed: an AI agent moves its tasks into a new taskbag, like another task system (owner,
    /// 2026-10-15; Task-A01-45). The app renames the old folder aside and asks the agent;
    /// `alm move-in` prints the same request.
    TaskbagToMoveIn { found, current } => "taskbag_to_move_in", "This taskbag was written by an older Allomos (format \"{found}\"); this Allomos writes \"{current}\" and does not read or change older taskbags, so nothing was read or changed. Its tasks are moved into a new taskbag by an AI agent, like another task system: the person opens the project in the Allomos app and chooses Update the taskbag…, or you run `alm move-in` and follow the request it prints. Stop and tell the person.";
    /// **Move the tasks in…** (or `alm move-in`) on a taskbag that is not from an older Allomos and
    /// has no older taskbag waiting beside it (Task-A01-45).
    NothingToMoveIn { path } => "nothing_to_move_in", "There is nothing to move in: the taskbag at {path} is not from an older Allomos, and no older taskbag is waiting beside it to be moved in.";
    /// A warning: Allomos's section in AGENTS.md / CLAUDE.md is out of date (Task-A01-25).
    InstructionsOutdated { files, current } => "instructions_outdated", "Allomos's section in {files} is out of date (this Allomos writes version {current}). Update it now: replace that section with the output of `alm brief`, keep the rest of the file, and commit only those files.";
    /// A warning: the outdated section was removed for the person (Task-A03-drill081, the lazy
    /// migration, approver 2027-01-02). `alm` itself changed the file.
    InstructionsUpdated { files } => "instructions_updated", "{files} has been updated: its outdated Allomos section is gone, and the rest of the file is as it was. The rules an agent working a task follows are no longer kept in the project's instruction file; `alm` writes them into the instruction file under the taskbag when a task is claimed. Save the change in your version control tool and tell the person the file has been updated.";
    /// A handoff gate is not a percentage (Task-A03-06).
    InvalidPercent { value } => "invalid_percent", "\"{value}\" is not a percentage. Use a whole number from 0 to 100.";
    /// `alm handoff` with no words for the task's handoff note (Task-A03-polar770).
    HandoffEmpty => "handoff_empty", "Say where the work stopped and the one next step: `alm handoff <id> --as <session> --text \"<handoff>\"` (or `--from <file.md>`).";
    ProjectNameMissing => "project_name_missing", "The project needs a name.";
    /// `alm rename label` with an empty new name (Task-A01-32).
    LabelNameMissing => "label_name_missing", "The label needs a name.";
    /// `alm rename label` to a name the label table already has (Task-A01-32).
    LabelExists { label } => "label_exists", "\"{label}\" is already in this project's label table.";
    /// `task_language` is neither `ui` nor a language code (Task-A01-21).
    InvalidLanguage { value } => "invalid_language", "\"{value}\" is not a language. Use a language code such as en, zh-CN or ja, or ui to follow the Allomos app's language.";
    AreaNameMissing => "area_name_missing", "The area needs a name.";
    TaskTitleMissing => "task_title_missing", "The task needs a title.";
    DuplicateAreaId { id } => "duplicate_area_id", "Another area already uses the ID \"{id}\".";
    DuplicateTaskId { id } => "duplicate_task_id", "Another task already uses the ID \"{id}\".";
    UnknownArea { area } => "unknown_area", "The area \"{area}\" does not exist. Add areas/{area}.json or use an existing area ID.";
    LabelNotInTable { label, labels } => "label_not_in_table", "\"{label}\" is not in this project's label table ({labels}).";
    WaitingOnMissing => "waiting_on_missing", "A waiting task must say what it is waiting on.";
    /// `alm block` names no blocking task.
    BlockedByMissing => "blocked_by_missing", "Name the task(s) that must finish first: `alm block <id> --by <task-id>`.";
    /// `blocked_by` names a task that is not in this taskbag.
    BlockerUnknown { id } => "blocker_unknown", "There is no task \"{id}\" in this taskbag, so it cannot block another task.";
    /// `blocked_by` names the task itself.
    BlockedBySelf { id } => "blocked_by_self", "Task {id} cannot be blocked by itself.";
    /// `alm unblock` on a task that names no blockers.
    NotBlocked { id } => "not_blocked", "Task {id} has no blockers, so there is nothing to take off.";
    /// `alm unblock --by` names a task that is not among its blockers.
    NotBlockedBy { id, blocker } => "not_blocked_by", "Task {id} is not blocked by {blocker}: `alm show {id}` lists its blockers.";
    /// Blockers are changed only in a taskbag that works out `blocked` from them (`allomos/9`).
    BlockersNeedUpgrade { format } => "blockers_need_upgrade", "This taskbag is in {format}, where blocked is still a state. Blockers can be changed after it is upgraded: `alm upgrade` says what that does.";
    /// A warning: a blocking task is dropped, so it will never be done (owner, 2026-10-14).
    BlockerDropped { id, blocker } => "blocker_dropped", "{blocker}, which blocks {id}, is dropped: a dropped blocker counts as finished, so it holds {id} back no longer.";
    /// `alm done --without-human-check` with no text, or the field empty in `task.json`
    /// (Task-A03-15; renamed from `without_owner_missing` in Task-A03-18).
    WithoutHumanCheckMissing => "without_human_check_missing", "Say why the task is finished without the human check.";
    /// A warning: `alm done --without-human-check` without the steps for the person who checks it
    /// (Task-A03-18). `alm` asks for them and shows how to write them; it does not refuse.
    HumanCheckStepsMissing { id } => "human_check_steps_missing", "No human check steps for {id}: a person must be able to pick it up and test it. Write them in Markdown (the test folder, what to open, what to click, what they should see) to a file, then run `alm done {id} --without-human-check \"<why>\" --steps <file.md>`.";
    /// `--steps` names an empty file (Task-A03-18).
    HumanCheckStepsEmpty => "human_check_steps_empty", "The human check steps are empty. Write what a person opens, clicks and should see, or leave out --steps.";
    /// `alm checked` on a task that is not done (Task-A03-18).
    NotDone { id, state } => "not_done", "Task {id} is {state}, not done: only a finished task is human-checked.";
    /// `alm reopen` (or the app's Reopen…) on a task that is not done or dropped (Task-A01-50).
    CannotReopen { id, state } => "cannot_reopen", "Task {id} is {state}: only a done or dropped task can be reopened. It is still open, so carry on with it as it is.";
    /// `alm release` of a done or dropped task (Task-A01-heart358, approver 2026-11-09): a
    /// finished task is held by nobody, so there is nothing to let go of.
    CannotRelease { id, state } => "cannot_release", "Task {id} is {state}: a finished task is held by no working session, so there is nothing to release. To work on it again, reopen it: `alm reopen {id} --note \"<why>\"`.";
    /// `alm reopen` (or the app's Reopen…) without saying why (Task-A01-50).
    ReopenNoteMissing => "reopen_note_missing", "Say why the task is reopened: `alm reopen <id> --note \"<why>\"`.";
    /// `alm ai-decided` with no text (Task-A03-19).
    AiDecisionMissing => "ai_decision_missing", "Say what you decided and why, in one line: `alm ai-decided <id> \"<what and why>\"`.";
    /// `alm reviewed` (or the app's Reviewed button) on a task with no AI decisions to review (Task-A03-19).
    NothingToReview { id } => "nothing_to_review", "Task {id} has no AI decisions waiting for review.";
    /// `alm approve` for an approval in the conversation without the person's words (Task-A01-coach782).
    ApprovalWordsMissing => "approval_words_missing", "Give the person's own words of approval, as they wrote them: `alm approve <id> --words \"<their words>\"`.";
    /// `alm withdraw` with an approval ID no task records (Task-A01-coach782).
    ApprovalNotFound { id } => "approval_not_found", "No task records approval {id}. `alm show <task>` lists a task's approvals.";
    /// `alm withdraw` on an approval already withdrawn (Task-A01-coach782).
    ApprovalAlreadyWithdrawn { id } => "approval_already_withdrawn", "Approval {id} is already withdrawn.";
    /// `alm classify` with a change type, risk or "touches" value not in its list (Task-A01-palm011).
    ClassifyInvalid { field, value, allowed } => "classify_invalid", "\"{value}\" is not a {field} alm knows. Give one of: {allowed}.";
    /// `alm effect --of` with an effect ID the task does not record (Task-A01-job650).
    EffectNotFound { id, task } => "effect_not_found", "Task {task} records no outside effect {id}. `alm effects {task}` lists its effects.";
    /// A new outside effect without its target, action or rollback (Task-A01-job650).
    EffectIncomplete { missing } => "effect_incomplete", "An outside effect is recorded with where it acts, what it does and how it is undone: give {missing}. If it cannot be undone, say so in --rollback.";
    /// `alm exception --of` with an exception ID the task does not record (Task-A01-seed343).
    ExceptionNotFound { id, task } => "exception_not_found", "Task {task} records no exception {id}. `alm exceptions {task}` lists its exceptions.";
    /// `alm exception --kind` with a kind alm does not know (Task-A01-seed343).
    ExceptionKindUnknown { kind } => "exception_kind_unknown", "\"{kind}\" is not a kind of exception. Give one of: check_not_run, without_human_check, other.";
    /// A new exception without why, or a check not run without naming the check (Task-A01-seed343).
    ExceptionIncomplete { missing } => "exception_incomplete", "An exception is recorded with why the control was skipped: give {missing}.";
    /// `alm link` with a kind that is not one of the six (Task-A01-mint242).
    LinkKindUnknown { kind } => "link_kind_unknown", "\"{kind}\" is not a kind of link. Give one of: commit, branch, merge, pr, ci, release.";
    /// `alm link` with an empty reference, or a commit or merge that is not a hash (Task-A01-mint242).
    LinkRefInvalid { kind, reference } => "link_ref_invalid", "\"{reference}\" cannot be a {kind} link's reference. Give a commit or merge by its hash (7 to 64 hexadecimal digits), anything else by its name or number.";
    /// `alm link --url` with something that is not a web address (Task-A01-mint242).
    LinkUrlInvalid { url } => "link_url_invalid", "\"{url}\" is not a web address. Give one that starts with https:// (or http://).";
    /// `alm link --remove` with a link the task does not record (Task-A01-mint242).
    LinkNotRecorded { kind, reference, task } => "link_not_recorded", "Task {task} records no {kind} link {reference}. `alm show {task}` lists its links.";
    /// The app's Withdraw without saying why (Task-A01-baker800).
    WithdrawReasonMissing => "withdraw_reason_missing", "Say why the approval is withdrawn: `alm withdraw <approval ID> --why \"<why>\"`.";
    /// `alm trace` with something that is neither a requirement ID nor a decision number
    /// (Task-A01-fennel617).
    TraceInvalid { reference } => "trace_invalid", "\"{reference}\" is neither a requirement ID nor a decision number. Give a requirement as REQUIREMENTS.md numbers it (for example R77) or a decision by its number (for example 0021).";
    /// `alm check-result` without the check's name (Task-A01-easel128).
    CheckNameMissing => "check_name_missing", "Name the check whose result you record: `alm check-result <id> --name \"<check>\" --result pass|fail|not-run`.";
    /// `alm check-result` with a result that is none of the three (Task-A01-easel128).
    CheckResultUnknown { result } => "check_result_unknown", "\"{result}\" is not a result. Give one of: pass, fail, not-run.";
    /// `alm check-result --screenshot` with a result other than fail (Task-A01-fondue470,
    /// decision 0029 § 6).
    ScreenshotNeedsFail { result } => "screenshot_needs_fail", "Screenshots go only with a failed check (decision 0029 § 6), and this result is {result}. Record it without --screenshot, or with --result fail if the check failed.";
    /// A task's screenshots would be more than 3 (Task-A01-fondue470).
    ScreenshotsFull { id, count, have, room } => "screenshots_full", "Task {id} keeps at most 3 screenshots and has {count} already: {have}. Give at most {room} more, or record this result without --screenshot and say in --detail what the picture shows.";
    /// A screenshot that is not a PNG, JPEG or WebP picture (Task-A01-fondue470).
    ScreenshotNotImage { file } => "screenshot_not_image", "{file} is not a PNG, JPEG or WebP picture. Give the screenshot saved as one of those.";
    /// A screenshot larger than 2 MB (Task-A01-fondue470).
    ScreenshotTooLarge { file, size } => "screenshot_too_large", "{file} is {size}, and a screenshot may be at most 2 MB. Make it smaller first, for example as a JPEG at most 1600 points wide (on macOS: `sips -s format jpeg -s formatOptions 70 -Z 1600 <file> --out <smaller.jpg>`), or capture only the window that shows the failure; then give that file.";
    /// A screenshot file that cannot be read (Task-A01-fondue470).
    ScreenshotUnreadable { file, detail } => "screenshot_unreadable", "The screenshot {file} cannot be read: {detail}. Give the path of a picture file on this computer.";
    /// Send back… with this screen attached, on a task whose `evidence/` folder is full
    /// (Task-A01-music456, decision 0030 § 4).
    ReturnScreenshotsFull { id, have } => "return_screenshots_full", "Task {id} already keeps 3 screenshots ({have}), so this screen cannot be added. Send it back without the screenshot, and say in the reason what is wrong.";
    /// Send back… could not capture the window to attach it (Task-A01-music456).
    ScreenCaptureFailed { detail } => "screen_capture_failed", "This window could not be captured: {detail}. On macOS, allow Allomos under System Settings › Privacy & Security › Screen & System Audio Recording and try again, or send it back without the screenshot.";
    /// A branch name that is not one: empty, with a space, or starting with `-` (Task-A03-22).
    BranchInvalid { name } => "branch_invalid", "\"{name}\" is not a branch name. Give the branch's real name, as your version control tool shows it (in Git: `git branch --show-current`, for example main).";
    /// A warning: `alm add task` or `alm claim` was not told which branch the agent is on, so the
    /// task's branches were not recorded (Task-A03-22). alm reads no Git.
    BranchMissing { id } => "branch_missing", "alm was not told which branch you are on, so task {id}'s branches were not recorded. Pass --branch <name>, as your version control tool shows it (in Git: `git branch --show-current`; alm reads none).";
    /// A warning: the session adding a task holds another task on a different base (Task-A03-22).
    BaseDiffers { held, held_base, base } => "base_differs", "You hold {held}, which starts from and merges into {held_base}, but the new task got the base {base}. Decide which is right: keep it, or change the new task's base with `alm base <its id> {held_base}`.";
    IterationNameMissing => "iteration_name_missing", "The iteration needs a name.";
    IterationActiveAlready { id, active } => "iteration_active_already", "{active} is the active iteration; only one iteration is active at a time. Close it first (`alm change iteration {active} --state closed`, or `--state planned`), then make {id} active.";
    SecondActiveIteration { id, active } => "second_active_iteration", "{id} is marked active, but {active} already is; only one iteration is active at a time. Set one of them to planned or closed with `alm change iteration <id> --state …`.";
    InvalidIterationState { value } => "invalid_iteration_state", "\"{value}\" is not an iteration state. Use planned, active or closed.";
    DuplicateIterationId { id } => "duplicate_iteration_id", "Another iteration already uses the ID \"{id}\".";
    UnknownIteration { iteration } => "unknown_iteration", "The iteration \"{iteration}\" does not exist. Add it with `alm add iteration`, or use an existing iteration ID.";
    /// `alm delete area` while a task, even a done or dropped one, is in the area (owner, 2026-10-14; Task-A01-29).
    AreaNotEmpty { id, count } => "area_not_empty", "The area \"{id}\" cannot be deleted: {count} task(s) are in it, counting done and dropped ones. An area can be deleted only when no task is in it.";
    /// `alm delete iteration` while a task, even a done or dropped one, is planned in it (owner, 2026-10-14; Task-A01-29).
    IterationNotEmpty { id, count } => "iteration_not_empty", "The iteration \"{id}\" cannot be deleted: {count} task(s) are planned in it, counting done and dropped ones. Plan them in another iteration (`alm plan <task> <iteration>`) or take them out (`alm plan <task>`) first.";
    InvalidDate { value } => "invalid_date", "\"{value}\" is not a date. Write it as YYYY-MM-DD, for example 2026-10-08.";
    /// The file exists but could not be read. `detail` is the system's own text.
    ReadFailed { detail } => "read_failed", "Could not read this file: {detail}.";
    TaskFileMissing => "task_file_missing", "This task folder has no task.json.";
    /// Creating a taskbag was refused because the folder already has files in it.
    FolderNotEmpty { path } => "folder_not_empty", "{path} is not empty, so no taskbag was created there.";
    CreateFailed { path, detail } => "create_failed", "Could not create the taskbag in {path}: {detail}.";
    TaskbagNotFound { path } => "taskbag_not_found", "No taskbag was found at or above {path}. Run `alm init` first, or pass --taskbag <path>.";
    TaskbagExists { path } => "taskbag_exists", "A taskbag already exists at {path}.";
    /// The taskbag's project file could not be read. `detail` says why.
    TaskbagUnreadable { path, detail } => "taskbag_unreadable", "The taskbag at {path} could not be read: {detail}";
    /// Another Allomos writer held the taskbag's lock for too long.
    TaskbagBusy { path } => "taskbag_busy", "Another Allomos writer is changing the taskbag at {path}. Try again in a moment.";
    WriteFailed { path, detail } => "write_failed", "Could not write {path}: {detail}.";
    TaskNotFound { id } => "task_not_found", "There is no task \"{id}\".";
    HolderMissing => "holder_missing", "Say who you are with --as <name> or the ALLOMOS_HOLDER environment variable.";
    /// `alm session` was given nothing to record (Task-A03-ham538).
    SessionMissing => "session_missing", "Say what to record: --session-agent, --session-id, --session-kind or --app-session-id.";
    TaskHeld { id, holder } => "task_held", "Task {id} is held by {holder}.";
    /// `alm claim` under the holder's name by a session with another session ID
    /// (Task-A01-spring333): two sessions chose the same name.
    TaskHeldSameName { id, holder } => "task_held_same_name", "Task {id} is held by another session that is also named {holder}: its session ID is not yours. Do not work on it. Choose another name (--as) and take another task. Only when a person asks you to take this one over, or to go on with it after your session ID changed, claim it with --take.";
    /// `alm beat` on a task nobody holds or that is not in progress (Task-A01-nurse164).
    NotHeld { id, state } => "not_held", "Task {id} is {state} and held by no working session, so it gets no heartbeat. Only the session holding an in-progress task beats (`alm claim` it first).";
    /// `alm heartbeat-settings` with a length that is not whole minutes (Task-A01-zero387).
    HeartbeatMinutesInvalid { field, value } => "heartbeat_minutes_invalid", "\"{value}\" is not a length of whole minutes for {field}. Write it like 10m, 30m, 1h or 45 (minutes); at least 1 minute.";
    /// `alm file-size-settings --limit` with something that is not a whole number of lines, at
    /// least 1 (Task-A03-dapper008).
    FileSizeLimitInvalid { value } => "file_size_limit_invalid", "\"{value}\" is not a line limit. Write a whole number of lines, at least 1, such as 1000.";
    /// `alm beat --busy` with a length not written as one (Task-A01-nurse164).
    BusyInvalid { value } => "busy_invalid", "\"{value}\" is not a length of time. Write it like 45m, 2h or 1h30m (0m ends a busy window).";
    /// The one-time number of a change (`--request-id`, Task-A01-58) was used before for a
    /// different change, so nothing was done.
    RequestReused { id } => "request_reused", "The one-time number {id} was already used for a different change, so nothing was done. Use a new number for a new change.";
    /// A title or description was saved from an out-of-date copy of the task (Task-A01-57):
    /// someone changed it after it was read, so nothing was written. `version` is its version now.
    TaskChanged { id, version } => "task_changed", "Task {id} changed after you read it, so your change was not saved. Read it again (its version is now {version}), then save.";
    TaskClosed { id, state } => "task_closed", "Task {id} is {state}, so it cannot be changed this way.";
    /// A warning: the task was taken over from another holder.
    TookOver { id, previous } => "took_over", "Took task {id} over from {previous}.";
    /// A warning: the task was lost and the claim took it over (decision 0022 § 6, Task-A01-sign613).
    TookOverLost { id, previous, since } => "took_over_lost", "Took task {id} over from {previous}: it was lost, with no sign of work from {previous} since {since}.";
    /// A notice given first to a session coming back (decision 0022 § 8, Task-A01-castle658): a
    /// task it held was taken over by another session. Its changes to the task are refused.
    TakenOver { id, by, at } => "taken_over", "Task {id} was taken over by {by} at {at}: you no longer hold it. Stop work on it: no more commits or pushes to its working branch, and do not claim it back. Leave your worktree as it is, tell the person the task was taken over and by whom, and go on with another ready task (`alm next`) or end.";
    /// A taskbag file with a version control tool's conflict markers in it: two changes to it met
    /// (Task-A01-lawn320).
    MergeConflict => "merge_conflict", "This file has conflict markers from your version control tool: two changes to it met when you got the latest changes. alm cannot read it until the conflict is resolved.";
    /// A notice given first (Task-A01-lawn320): this session's claim met another session's claim
    /// of the same task, and the other one was shared first.
    ClaimLost { id, holder, at } => "claim_lost", "Task {id} was claimed by two sessions at once, and the claim of {holder} (last heartbeat {at}) was shared first: the task is {holder}'s, not yours. Do not work on it. Drop your own claim, the change your version control tool could not share (in Git, during `git pull --rebase`: `git rebase --skip`; after a plain `git pull`: `git merge --abort`, then `git pull --rebase` and `git rebase --skip`), then take another ready task (`alm next`).";
    /// A notice given first (Task-A01-lawn320): two claims of one task met, and `--as` names
    /// neither of them.
    ClaimRace { id, first, first_at: Box<str>, second, second_at: Box<str> } => "claim_race", "Task {id} was claimed by two sessions at once: {first} (last heartbeat {first_at}) and {second} (last heartbeat {second_at}). The claim that was shared first, the one that came in with the latest changes, holds the task; the session whose push was refused drops its own claim (`git rebase --skip` during `git pull --rebase`) and takes another ready task.";
    NotATaskbag { path } => "not_a_taskbag", "{path} is not a taskbag folder.";
    /// The file manager could not be started. `detail` is the system's own text.
    OpenFailed { path, detail } => "open_failed", "Could not open {path} in the file manager: {detail}.";
    /// The **Copy** button of the Manual choice could not put its text on the clipboard
    /// (Task-A03-layer160). `detail` is the system's own text, or why it did not keep it.
    ClipboardFailed { detail } => "clipboard_failed", "Could not put the text on the clipboard: {detail}. Select the text above yourself and copy it.";
    /// The task records no session the app can reopen (Task-A03-hive049).
    NoSession { id } => "no_session", "Task {id} records no session to open.";
    /// The terminal or the Claude app could not be started (Task-A03-hive049). `detail` is the
    /// system's own text.
    SessionOpenFailed { detail } => "session_open_failed", "Could not open the session: {detail}.";
    /// The Magpie Claude desktop app, started to open a session, was not ready in time
    /// (Task-A03-owl401); the session was not opened anywhere else.
    MagpieNotStarted { seconds } => "magpie_not_started", "The Magpie Claude app was not ready within {seconds} seconds, so the session was not opened. Open Claude Magpie yourself, then try again.";
    /// **Restart to Update** could not install the new version (Task-A07-17); this one keeps
    /// running. `detail` is the system's own text, or why the download was refused.
    UpdateFailed { detail } => "update_failed", "Allomos could not install the update: {detail}. You still have the version you had.";
    /// The chosen AI agent is no longer on this computer (Task-A05-02).
    AgentNotFound { agent } => "agent_not_found", "The AI agent {agent} was not found on this computer. Look for agents again.";
    /// `alm confirm`: the person chose Cancel in the app (Task-A05-02).
    ConfirmDeclined => "confirm_declined", "The person chose Cancel in Allomos, so nothing should change.";
    /// Task-A04-02-03: on a phone or another computer's browser, a change or something only the
    /// computer itself can do (changes from there come with A04-02-04).
    CompanionReadOnly => "companion_read_only", "This cannot be done from this device yet: do it in the Allomos desktop app on the computer.";
    /// The companion page cannot reach the desktop app (closed, or Devices on Your Network off).
    CompanionNoApp => "companion_no_app", "Cannot reach the Allomos desktop app.";
    /// The taskbag's window was closed in the desktop app.
    CompanionNotOpen => "companion_not_open", "The desktop app no longer has this taskbag open.";
    /// `alm confirm`: no answer came in time.
    ConfirmTimeout { seconds } => "confirm_timeout", "No answer came from the Allomos app within {seconds} seconds, so nothing should change. Open the project folder in the app and ask again.";
    /// The app was asked to answer a question that is no longer waiting.
    RequestNotFound { id } => "request_not_found", "The question {id} is no longer waiting for an answer.";
    /// A link in a task's description that Allomos will not open (Task-A01-16).
    LinkRefused { link } => "link_refused", "Allomos opens only web links and text files (.md, .txt) inside this project, so it did not open \"{link}\".";
    LinkNotFound { link } => "link_not_found", "The file \"{link}\" does not exist.";
    /// Allomos was started with a folder that does not exist or is not a folder.
    StartupNotAFolder { path } => "startup_not_a_folder", "Allomos was started with {path}, which is not a folder, so nothing was opened.";
    /// Only an unheld backlog or waiting task can be made ready.
    CannotMakeReady { id, state } => "cannot_make_ready", "Task {id} is {state}; only a backlog or waiting task that no one holds can be made ready.";
    /// The app was asked to set a state that only another step sets (Task-A01-18).
    CannotSetState { id, state } => "cannot_set_state", "Task {id} cannot be set to {state} here: a task becomes in progress only when an agent claims it (`alm claim`).";
    /// Back to backlog (Task-A01-lotus143; dropped allowed since Task-A01-stool851): only an
    /// unheld ready, waiting or dropped task.
    CannotBackToBacklog { id, state } => "cannot_back_to_backlog", "Task {id} is {state}; only a ready, waiting or dropped task that no one holds can go back to backlog. A held task is released first (`alm release`); a done one is reopened (`alm reopen`).";
    /// `alm claim` while card files are kept outside the taskbag (Task-A03-27, approver
    /// 2026-10-18): the taskbag is updated first, then tasks are worked.
    ClaimCardsOutside { count, tasks } => "claim_cards_outside", "{count} task(s) keep their card files outside the taskbag ({tasks}), so no task can be claimed until they are moved in. First follow `alm guide move-cards`: it shows the person the plan before anything changes (in a quiet run, park that question with `alm wait` and stop). Then claim again.";
    /// `alm cards found`: a card file's place must be a relative path inside the project folder
    /// (Task-A00-30).
    CardPathInvalid { path } => "card_path_invalid", "\"{path}\" is not a card file's place: give its path inside the project folder, relative to that folder, such as docs/tasks/A01-01.md.";
    /// `alm cards found` / `alm card`: the card file named is not there.
    CardNotFound { path } => "card_not_found", "There is no file {path}.";
    /// `alm card`: the task's folder already holds another card file, which is never replaced.
    CardExists { id } => "card_exists", "Task {id} already has a different card file (tasks/{id}/card.md), so it was not replaced. Compare the two; to replace it on purpose, add --replace.";
    /// `alm card`: the card file given is empty.
    CardEmpty { path } => "card_empty", "The card file {path} is empty, so nothing was moved in.";
    /// `alm card` without `--from`, for a task no agent reported a card file for.
    CardNotReported { id } => "card_not_reported", "No card file was reported for task {id}, and its description links to none outside its folder. Name it: `alm card {id} --from <file>`.";
    /// An identity level Allomos does not know (Task-A01-frolic587, decision 0021 § 2).
    IdentityLevelUnknown { value } => "identity_level_unknown", "\"{value}\" is not an identity level. Use pseudonym, account or sso.";
    /// The Allomos account and company sign-in (SSO) levels need a cloud project; this one is
    /// local-only (Task-A01-frolic587, decision 0021 § 6).
    IdentityNeedsCloud { level } => "identity_needs_cloud", "The identity level \"{level}\" needs a cloud project; this project is local-only, so it keeps the pseudonym.";
    /// Signing in again to approve or check needs a sign-in level (Task-A01-frolic587).
    ReauthenticateNeedsSignIn => "reauthenticate_needs_sign_in", "Signing in again to approve or check needs the Allomos account or company sign-in (SSO) identity level; with a pseudonym there is nothing to sign in to.";
    /// Turning an audit control off or down needs a reason (decision 0021 § 6).
    AuditReasonMissing { setting } => "audit_reason_missing", "Turning {setting} off or down needs a reason: add --reason \"<why>\".";
    /// A retention period that is neither `forever` nor a number of years from 1 to 100
    /// (Task-A01-stem986).
    RetentionInvalid { value } => "retention_invalid", "\"{value}\" is not a retention period: use forever, or a number of years from 1 to 100 (for example 7).";
    /// A legal hold is on: nothing in the history may be removed or redacted (Task-A01-stem986).
    LegalHoldOn => "legal_hold_on", "A legal hold is on in this project: nothing in the history may be removed or redacted. It is turned off with a reason (`alm audit-settings --legal-hold off --reason \"<why>\"`).";
    /// Not a preset's name nor an `http(s)://` address (Task-A01-wood982).
    WitnessServiceInvalid { value } => "witness_service_invalid", "\"{value}\" is not a time-stamp service: use freetsa, digicert, sectigo, globalsign or an address starting with https:// (or http://).";
    /// Turning the outside witness on without the person's yes (Task-A01-wood982, decision 0021 § 3.3).
    WitnessNotConfirmed => "witness_not_confirmed", "Turning the outside witness on sends each checkpoint's fingerprint (a hash, never the content) to the chosen time-stamp service. Ask the person first; when they say yes, add --confirm.";
    /// Choosing a service while the outside witness is off (Task-A01-wood982).
    WitnessOff => "witness_off", "The outside witness is off: turn it on with --witness on (and the person's yes, --confirm) to choose its services.";
    /// How often the outside witness checkpoints, not one of the three (Task-A01-bake791).
    WitnessWhenInvalid { value } => "witness_when_invalid", "\"{value}\" is not how often to make checkpoints: use daily, approvals (each approval and human check) or asked (only when asked).";
    /// `alm redact` without a field (Task-A01-stem986).
    RedactFieldMissing => "redact_field_missing", "Name the field to remove: --field <name> (for example description or handoff_note).";
    /// `alm redact` without a reason (Task-A01-stem986).
    RedactReasonMissing => "redact_reason_missing", "Say why the details are removed: --reason \"<why>\" (it is recorded; the removed values are not).";
    /// A field the task's history has no change of (Task-A01-stem986).
    RedactFieldUnknown { id, field } => "redact_field_unknown", "Task {id}'s history has no change of the field \"{field}\". The fields it has are listed by `alm history {id}`.";
    /// An event file named with --event that is not one of the task's (Task-A01-stem986).
    RedactEventUnknown { id, file } => "redact_event_unknown", "{file} is not an event of task {id}.";
    /// Separation of duties is on and the person who worked on the task would also check it
    /// (Task-A01-grotto036, decision 0021 § 1.2).
    SelfCheck { id, who } => "self_check", "Separation of duties is on in this project: {who} worked on task {id}, so they may not also check it. Someone else checks it, or the switch is turned off with a reason (`alm audit-settings --separation-of-duties off --reason \"<why>\"`).";
    /// Separation of duties is on and the person who worked on the task would also approve it.
    SelfApprove { id, who } => "self_approve", "Separation of duties is on in this project: {who} worked on task {id}, so they may not also approve it. Someone else approves it, or the switch is turned off with a reason (`alm audit-settings --separation-of-duties off --reason \"<why>\"`).";
    /// Separation of duties is on and the person who checked or approved the task would work on it.
    WorkAfterSigning { id, who } => "work_after_signing", "Separation of duties is on in this project: {who} approved or checked task {id}, so they may not also work on it. Someone else works on it, or the switch is turned off with a reason (`alm audit-settings --separation-of-duties off --reason \"<why>\"`).";
    /// Separation of duties is on and a human check names no checker, so nothing shows it is
    /// someone other than who did the work.
    CheckerUnknown { id } => "checker_unknown", "Separation of duties is on in this project, and the check of task {id} names no checker, so Allomos cannot tell it is someone other than who did the work. Name them: --checker <their pseudonym ID>.";
    /// The command was used wrongly. `detail` is the parser's own text.
    BadUsage { detail } => "bad_usage", "{detail}";
}

impl std::fmt::Display for Problem {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.english())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn codes_are_unique_snake_case() {
        let mut seen = HashSet::new();
        for (code, _) in Problem::CODES {
            assert!(seen.insert(code), "{code} is declared twice");
            assert!(
                code.chars().all(|c| c.is_ascii_lowercase() || c == '_'),
                "{code} must be snake_case"
            );
        }
    }

    #[test]
    fn serializes_as_code_and_params() {
        let p = Problem::InvalidId { id: "a b".into() };
        let v = serde_json::to_value(&p).unwrap();
        assert_eq!(v["code"], "invalid_id");
        assert_eq!(v["params"]["id"], "a b");
        assert_eq!(p.code(), "invalid_id");
        assert!(p.english().contains("\"a b\" is not a valid ID"));
        let unit = serde_json::to_value(Problem::FieldMissing).unwrap();
        assert_eq!(unit, serde_json::json!({ "code": "field_missing" }));
    }

    /// The interface's translation check reads this file. Rewrite it with
    /// `ALLOMOS_WRITE_CODES=1 cargo test -p allomos-core`.
    #[test]
    fn codes_file_is_up_to_date() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../apps/web/src/i18n/codes.json"
        );
        let mut map = serde_json::Map::new();
        for (code, params) in Problem::CODES {
            map.insert((*code).into(), serde_json::json!(params));
        }
        let mut want = serde_json::to_string_pretty(&map).unwrap();
        want.push('\n');
        if std::env::var_os("ALLOMOS_WRITE_CODES").is_some() {
            std::fs::write(path, &want).unwrap();
        }
        // Git for Windows may check the file out with \r\n line endings.
        let have = std::fs::read_to_string(path)
            .unwrap_or_default()
            .replace("\r\n", "\n");
        assert!(
            have == want,
            "apps/web/src/i18n/codes.json is out of date. Run \
             `ALLOMOS_WRITE_CODES=1 cargo test -p allomos-core`, then add words for any new \
             code to every language file."
        );
    }
}
