//! Consistency tests for `allomos-guides` and its agreement with `AGENTS.md`.

use allomos_guides::github_release::github_release;
use allomos_guides::*;

#[test]
fn every_topic_is_there_and_the_brief_names_them() {
    for topic in GUIDE_TOPICS {
        assert!(
            guide(Some(topic)).is_some_and(|t| t.starts_with("# ")),
            "{topic}"
        );
        // `codex-rules` is named by `workflow` and `agent-files` instead, and `file-size` by
        // `workflow`, `goal` and `alm claim`, so the brief (and every project's AGENTS.md
        // section) stays as it is (Task-A03-pier032, Task-A03-dapper008). `move-cards` is named by
        // `tasks`, and by `alm next` when card files lie outside the taskbag (Task-A01-room883).
        if !["codex-rules", "file-size", "move-cards"].contains(&topic) {
            assert!(
                allomos_store::agent_section().contains(&format!("alm guide {topic}")),
                "{topic}"
            );
        }
    }
    assert!(
        guide(Some("tasks"))
            .unwrap()
            .contains("`alm guide move-cards`")
    );
    for topic in ["workflow", "agent-files"] {
        let words = guide(Some(topic))
            .unwrap()
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        assert!(words.contains("`alm guide codex-rules`"), "{topic}");
    }
    assert_eq!(guide(Some("nope")), None);
    let all = guide(None).unwrap();
    assert!(all.contains("# Allomos terms") && all.contains("# How to work the tasks"));
    // The fixed parts are said plainly.
    assert!(guide(Some("customize")).unwrap().contains("The six states"));
    for text in [
        guide(Some("commands")).unwrap(),
        allomos_store::agent_section(),
    ] {
        assert!(text.contains("alm block <id> --by"), "{text}");
        assert!(text.contains("alm unblock <id>"), "{text}");
        assert!(text.contains("--who"), "{text}");
    }
    assert!(
        guide(Some("tasks"))
            .unwrap()
            .contains("Nothing: make it ready (`alm ready <id>`)")
    );
    assert!(guide(Some("tasks")).unwrap().contains("alm task-language"));
    assert!(allomos_store::agent_section().contains("run `alm task-language`"));
    // The rule for finishing, with its automatic/loop exception (Task-A03-15).
    for text in [
        guide(Some("workflow")).unwrap(),
        allomos_store::agent_section(),
    ] {
        assert!(text.contains("\"by human\" label"), "{text}");
        assert!(text.contains("automatic or loop run"), "{text}");
        assert!(text.contains("--without-human-check"), "{text}");
        assert!(text.contains("--steps <file.md>"), "{text}");
        assert!(text.contains("alm checked <id>"), "{text}");
        assert!(text.contains("alm human"), "{text}");
        assert!(!text.contains("owner"), "{text}");
        assert!(text.contains("handoff"), "{text}");
    }
    assert!(allomos_store::agent_section().contains("every ready task nobody holds"));
    // In a quiet run the agent never waits: decide, or park the question (Task-A00-29).
    let flat = |t: String| t.split_whitespace().collect::<Vec<_>>().join(" ");
    {
        let text = guide(Some("workflow")).unwrap();
        let text = flat(text);
        assert!(text.contains("never stop to wait for the person"), "{text}");
        assert!(
            text.contains("alm wait <id> --on \"<the question> Proposal:"),
            "{text}"
        );
        // Wording and look are reviewed before release; a parked question never holds back
        // finished work (Task-A00-eclair542).
        assert!(
            text.contains("reviewed before release, not before the work"),
            "{text}"
        );
        assert!(text.contains("permissions and security"), "{text}");
        assert!(text.contains("never holds back finished work"), "{text}");
        assert!(text.contains("go on with the next ready task"), "{text}");
        assert!(text.contains("it would wait until it times out"), "{text}");
        assert!(text.contains("changes the plan or another task"), "{text}");
    }
    // Handoff notes, AI decisions and check steps are written for a person first (decision
    // 0025 § 1, Task-A00-cane350).
    {
        let text = guide(Some("workflow")).unwrap();
        let text = flat(text);
        assert!(text.contains("Write for a person first"), "{text}");
        assert!(text.contains("that a person can act on"), "{text}");
        assert!(text.contains("which step matters most"), "{text}");
        assert!(
            text.contains("Never open with a commit ID, a command or a file name"),
            "{text}"
        );
    }
    for text in [guide(None).unwrap(), guide(Some("terms")).unwrap()] {
        let text = flat(text);
        assert!(text.contains("ritten for a person first"), "{text}");
    }
    let tasks = flat(guide(Some("tasks")).unwrap());
    assert!(
        tasks.contains("A routine choice (a name, a file layout"),
        "{tasks}"
    );
    assert!(tasks.contains("alm ai-decided"), "{tasks}");
    // Routine choices are recorded for review (Task-A03-19).
    {
        let text = guide(None).unwrap();
        assert!(text.contains("alm ai-decided <id>"), "{text}");
        assert!(text.contains("alm reviewed <id>"), "{text}");
        assert!(text.contains("To review: AI decisions"), "{text}");
    }
    // Before an automatic or loop run, the person chooses quiet or normal mode, from the
    // words `alm guide run-modes` gives, and the choice goes in the handoff (Task-A03-21).
    for text in [
        guide(Some("workflow")).unwrap(),
        allomos_store::agent_section(),
    ] {
        let text = flat(text);
        assert!(text.contains("alm guide run-modes"), "{text}");
        assert!(text.contains("quiet or normal mode"), "{text}");
        assert!(text.contains("do not start until they choose"), "{text}");
        assert!(text.contains("handoff"), "{text}");
    }
    // How to write the choice down: the guide each such run shows (Task-A01-room883).
    for topic in ["workflow", "run-modes"] {
        let text = flat(guide(Some(topic)).unwrap());
        assert!(text.contains("Run mode: quiet"), "{topic}: {text}");
    }
    // Task-A03-22: the agent tells alm the branch it is on; every task has a base branch by
    // its real name, which the claim names with the Git commands. The section keeps the command (below).
    {
        let text = guide(Some("workflow")).unwrap();
        let text = flat(text);
        assert!(
            text.contains(
                "alm claim <id> --as <your session name> --branch <the branch you are on>"
            ),
            "{text}"
        );
        assert!(text.contains("base branch, by its real name"), "{text}");
        assert!(text.contains("merges back into it"), "{text}");
        assert!(text.contains("working branch"), "{text}");
    }
    // Task-A03-23: the one taking over checks the real state and repeats nothing done.
    let workflow = flat(guide(Some("workflow")).unwrap());
    for words in [
        "Taking over from a handoff",
        "check the real state before trusting it",
        "git worktree list",
        "is not yours to change or remove; if unsure, ask the person",
        "What the task's **Evidence** lists as already done is not done again",
        "`alm handoff <id> --as <your session name> --text",
        "keeps the approvals and what was done; it does not authorize repeating it",
    ] {
        assert!(workflow.contains(words), "{words}");
    }
    let flat_all = flat(guide(None).unwrap());
    for words in [
        "A task without a base gets the branch you are on",
        "merging one base branch into another is a task of its own",
        "--branch <the branch you are on> [--base <name>]",
        "alm base <id> <branch>",
        "--working <name>",
        "alm trace <id> <ref>… [--remove]",
        "effect <id> --target",
        "--of <effect ID> --result",
        "`alm effects`, every one in the project",
        "alm classify <id> [--type standard|normal|emergency]",
        "To approve afterwards",
        "`alm traces <ref>` lists the tasks",
        "alm link <id> <kind> <ref> [--url <address>] [--remove]",
        "`alm links <ref>` finds the task of a commit",
    ] {
        assert!(flat_all.contains(words), "{words}");
    }
    // Decision 0017: no `--commit` / `--push`; get the latest changes before claiming, share
    // the claim at once in the version control tool, with the Git commands as the example
    // (Task-A01-60).
    for text in [guide(None).unwrap(), allomos_store::agent_section()] {
        assert!(!text.contains("--push"), "{text}");
        assert!(!text.contains("--commit"), "{text}");
        let text = flat(text);
        assert!(text.contains("latest changes"), "{text}");
        assert!(text.contains("until your claim is shared"), "{text}");
        assert!(text.contains("version control tool"), "{text}");
        assert!(text.contains("Git commands as the example"), "{text}");
    }
}

/// A heartbeat is saved with only its own files (Task-A01-flour637): the workflow and the
/// commands guide name the Git commands that would take along what others have not shared.
#[test]
fn guides_say_to_save_only_the_listed_files() {
    let flat = |t: &str| t.split_whitespace().collect::<Vec<_>>().join(" ");
    for topic in ["workflow", "commands"] {
        let text = flat(guide(Some(topic)).unwrap().as_str());
        assert!(
            text.contains("never `git add -A`, `git add .` or `git commit -a` in the taskbag"),
            "{topic}: {text}"
        );
        assert!(
            text.contains("changes others have not shared yet"),
            "{topic}"
        );
    }
}

/// The shared rules for heartbeats and takeovers (decision 0022, Task-A03-brain042):
/// `alm guide workflow` tells every agent, with commands only, to pass `--as`, beat every 10
/// minutes and share it, declare long steps with `--busy`, find and take over lost tasks, and stop
/// when a task was taken over from it. `alm claim` repeats what the holder needs (below).
#[test]
fn the_workflow_carries_the_heartbeat_rules() {
    let flat = |t: &str| t.split_whitespace().collect::<Vec<_>>().join(" ");
    {
        let text = flat(guide(Some("workflow")).unwrap().as_str());
        for words in [
            "decision 0022",
            "`--as <your session name>` to every `alm` command",
            "every 10 minutes",
            "`alm heartbeat-settings`",
            "`alm beat --as <your session name>`",
            "counts only once shared",
            "`alm beat <id> --busy <length>`",
            "--busy 0m`",
            "30 minutes by default",
            "Lost, can be taken over",
            "`notice [taken_over]`",
            "stop work on it at once",
            "do not claim it back",
            "a person asks",
            "on your own, take over only",
            "each small step, update the handoff note",
            "--doing \"<what, in a few words>\"",
            "setting to push work in progress at each heartbeat is on",
            "WIP in the commit message",
            "at most one heartbeat interval of work is lost",
            "With the setting off",
            "only what was pushed counts",
            "never force-push",
        ] {
            assert!(text.contains(words), "{words}: {text}");
        }
    }
}

/// `alm guide agent-files` (Task-A03-24): the one-time procedure, written in every language
/// the app speaks, general (examples, not a closed list), with the same steps and commands;
/// the brief carries the three standing rules and names the topic.
#[test]
fn agent_files_is_written_in_every_language_and_the_brief_carries_its_rules() {
    let flat = |t: &str| t.split_whitespace().collect::<Vec<_>>().join(" ");
    for language in RUN_MODES_LANGUAGES {
        let text = agent_files(language).unwrap_or_else(|| panic!("{language}"));
        assert!(text.starts_with("# "), "{language}");
        for words in [
            "AGENTS.md",
            "CLAUDE.md",
            "GEMINI.md",
            "`.cursor/rules/`",
            "`.github/copilot-instructions.md`",
            "`.windsurfrules`",
            "Google Antigravity",
            "`agy`",
            "`.agents/rules/`",
            "`@AGENTS.md`",
            "Read and follow AGENTS.md.",
            "`alm brief`",
            "`alm wait <id> --on \"<the question>\"`",
            "`project-notes.md`",
            "`## Agents set up`",
            "-- project-notes.md`",
            "-- <those files>`",
            "`alm list --state in_progress`",
            "`git worktree list`",
            // Step 5, the automatic heartbeat (Task-A03-dough395).
            "`.claude/settings.json`",
            "`PostToolUse`",
            "`notify`",
            "`alm list --state in_progress --json`",
            "`session.id`",
            "`CLAUDE_CODE_SESSION_ID`",
            "`CODEX_THREAD_ID`",
            "`holder`",
            "`ALLOMOS_HOLDER`",
            "`alm beat --as <",
            "--json`",
            "`changed_files`",
            "`origin`",
            "`git -C <taskbag> commit -m \"alm: beat\" -- <those files>`",
            "`git -C <taskbag> push origin`",
            "--rebase --autostash`",
            "`alm beat <id> --busy",
            "automatic heartbeat in .claude/settings.json",
        ] {
            assert!(text.contains(words), "{language}: {words}");
        }
        // Seven numbered steps, then two standing rules.
        for step in 1..=7 {
            assert!(
                text.contains(&format!("\n{step}. **")),
                "{language}: {step}"
            );
        }
        assert!(!text.contains("\n8. "), "{language}");
        // Codex's rules, once per computer (Task-A03-pier032).
        assert!(text.contains("~/.codex/rules/allomos.rules"), "{language}");
        assert!(text.contains("codex-rules"), "{language}");
        assert!(text.contains("default.rules"), "{language}");
        assert_eq!(text.matches("\n- ").count(), 2, "{language}");
        // Two in step 2 (what an agent's own file keeps), four in step 5 (the hook's script).
        assert_eq!(text.matches("\n   - ").count(), 6, "{language}");
        assert_eq!(localized("agent-files", language), Some(text));
    }
    let en = flat(agent_files("en").unwrap());
    for words in [
        "These are examples, not a closed list",
        "Contradictions are not yours to settle",
        "do not choose between them",
        "list each pair for the person",
        "save only those files in your version control tool",
        "Shared rules live only in AGENTS.md; never add a shared rule to one agent's own file",
    ] {
        assert!(en.contains(words), "{words}");
    }
    assert_ne!(agent_files("ja"), agent_files("en"));
    assert_ne!(agent_files("zh-CN"), agent_files("en"));
    assert_eq!(agent_files("zh-Hans-CN"), agent_files("zh-CN"));
    assert_eq!(agent_files("fr"), None);
    assert_eq!(localized("terms", "en"), None);
    assert_eq!(guide(Some("agent-files")).as_deref(), agent_files("en"));
    assert!(guide(None).unwrap().contains("# Agent files"));
    for topic in LOCALIZED_TOPICS {
        assert!(GUIDE_TOPICS.contains(&topic), "{topic}");
    }
    // The brief's three standing rules.
    let brief = flat(&allomos_store::agent_section());
    for words in [
        "Shared rules live only in AGENTS.md; never add a shared rule to one agent's own file",
        "If you are an agent not listed under `## Agents set up` in the project notes, or your \
         own rule file does not point to AGENTS.md, run `alm guide agent-files` and do it once \
         for yourself before other work",
        "After changing shared rules, tell the person which running sessions still use the \
         old ones",
    ] {
        assert!(brief.contains(&flat(words)), "{words}");
    }
}

/// `alm guide github-release` (Task-A03-planet530): one text for every project, naming no
/// repository, address or file; it reads the project's facts from the project notes, covers
/// every step, the words after the command, and what it never does. Written in English only.
#[test]
fn github_release_is_generic_and_complete() {
    let text = guide(Some("github-release")).unwrap();
    assert_eq!(github_release("en"), Some(text.as_str()));
    assert_eq!(localized("github-release", "en-GB"), Some(text.as_str()));
    assert_eq!(github_release("ja"), None);
    assert_eq!(github_release("zh-CN"), None);
    let low = text.to_lowercase();
    for word in ["allomos", "github.io", "docs/guide"] {
        assert!(!low.contains(word), "{word}");
    }
    for words in [
        "`## Releases`",
        "## 0. Read the project's release facts",
        "## 1. Preflight",
        "## 2. Collect what changed",
        "## 3. Choose the version",
        "## 4. Write the notes",
        "## 5. Bump, commit, tag",
        "## 6. Wait and check",
        "## 7. Download and install (only with `install`)",
        "## 8. Record and report",
        "`git log <last tag>..HEAD --no-merges`",
        "`gh auth status`",
        "`gh run watch <run id> --exit-status`",
        "`minor` or `major`",
        "- `install`: after step 6",
        "Without `install` in the command, skip this step",
        "never type a password",
        "Force-push, delete a tag or a release, or tag again.",
    ] {
        assert!(text.contains(words), "{words}");
    }
    for key in [
        "REMOTE",
        "BASE_BRANCH",
        "VERSION_FILES",
        "TAG_FORMAT",
        "BUMP",
        "RELEASE_WORKFLOW",
        "NOTES_DIR",
        "NOTES_LANGUAGES",
        "NOTES_INDEX",
        "NOTES_URL",
        "NOTES_PUBLISH",
        "GH_NOTES",
        "INSTALL_ASSET",
        "INSTALL_COMMAND",
        "VERIFY_INSTALLED",
        "APPROVAL_RECORD",
    ] {
        assert!(text.contains(&format!("| `{key}` |")), "{key}");
    }
    // The brief makes a line starting with `alm ` in the conversation a command to run.
    let flat = |t: &str| t.split_whitespace().collect::<Vec<_>>().join(" ");
    let brief = flat(&allomos_store::agent_section());
    assert!(brief.contains(&flat(
        "A line in the conversation that starts with `alm ` followed by one of its commands"
    )));
    assert!(brief.contains("when it prints a guide, follow that guide"));
}

/// Task-A03-tide388 and Task-A03-dapper008: the workflow's size rule says the outcome, reads
/// the project's limit, asks for the `file-size:` record and points to the guide.
#[test]
fn the_workflow_tells_the_file_size_rule_and_the_record() {
    let workflow = guide(Some("workflow"))
        .unwrap()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for w in [
        "**Before you plan: the size of the files you will change**",
        "`alm file-size-settings`",
        "1000 lines by default",
        "must not be longer after any task than before it",
        "`alm guide file-size`",
        "\"file-size: <file>:",
        "searching the taskbag for `file-size:`",
        "never the whole file",
        "alm only reminds",
    ] {
        assert!(workflow.contains(w), "{w}");
    }
    assert!(!workflow.contains("the project notes may name another limit"));
    // No hard ban on adding code (approver 2026-11-16).
    assert!(!workflow.contains("no new code"));
    // AGENTS.md's section is not changed (approver, 2026-10-22).
    assert!(!allomos_store::agent_section().contains("1000 lines"));
    assert!(!allomos_store::agent_section().contains("file-size"));
}

/// Task-A03-dad249: the workflow's step 2 ends with the test-guardrail rule, in plain words a
/// person can act on.
#[test]
fn the_workflow_tells_the_test_guardrail_rule() {
    let workflow = guide(Some("workflow"))
        .unwrap()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for w in [
        "**Before writing code: your own test guardrails**",
        "development tasks that change code only",
        "documentation, research or planning tasks skip it",
        "requirements, edge cases and exceptions split into tests that run on their own",
        "may start red",
        "until all green as your own check",
        "first run them to confirm the baseline",
        "reproducible check command or checklist",
        "alm only reminds; it checks nothing and stops nothing, and never touches a project's test files.",
    ] {
        assert!(workflow.contains(w), "{w}");
    }
    // AGENTS.md's section is not changed (approver 2026-12-17).
    assert!(!allomos_store::agent_section().contains("guardrail"));
}

/// Task-A03-dad249: after a claim, the reminder covers building the agent's own test guardrails
/// before writing code, only for development tasks (documentation, research and planning tasks
/// skip it), and says alm only reminds. Written in every language the app speaks.
#[test]
fn the_claim_reminder_covers_the_test_guardrail_in_every_language() {
    for (language, words) in [
        (
            "en",
            [
                "Before you write code",
                "development task that changes code",
                "documentation, research or planning tasks skip it",
                "every requirement, edge case and exception",
                "may start red",
                "run them one by one until all green",
                "already has tests",
                "reproducible check command or checklist",
                "alm only reminds",
            ],
        ),
        (
            "zh-CN",
            [
                "动手改代码之前",
                "开发、改代码任务",
                "纯文档、调研、规划任务跳过",
                "每条需求、边界条件和异常情况",
                "允许先是红的",
                "逐条跑到全绿",
                "已有测试",
                "可复现的验证命令或检查清单",
                "alm 只提醒",
            ],
        ),
        (
            "ja",
            [
                "コードを書く前に",
                "開発・コードを変えるタスクは",
                "ドキュメント、調査、計画のタスクはスキップ",
                "各要件、境界条件、例外",
                "赤く始めてよい",
                "一つずつすべて緑になるまで実行",
                "既存のテスト",
                "再現できる検証コマンドまたはチェックリスト",
                "alm は知らせるだけ",
            ],
        ),
    ] {
        let text = allomos_guides::claimed_task_reminder(language);
        for w in words {
            assert!(text.contains(w), "{language}: {w}");
        }
    }
    // An unwritten language gets the English text.
    assert_eq!(
        allomos_guides::claimed_task_reminder("fr"),
        allomos_guides::claimed_task_reminder("en")
    );
    // AGENTS.md's section is not changed (approver 2026-12-17, like Task-A03-tide388).
    assert!(!allomos_store::agent_section().contains("test guardrail"));
    assert!(!allomos_store::agent_section().contains("测试护栏"));
}

/// A topic written as separate words is the same topic; the words after it are the guide's.
#[test]
fn a_topic_may_be_written_as_separate_words() {
    let words = |s: &str| s.split(' ').map(String::from).collect::<Vec<_>>();
    assert_eq!(
        guide_topic(&words("github release")),
        Some(("github-release", vec![]))
    );
    assert_eq!(
        guide_topic(&words("github-release")),
        Some(("github-release", vec![]))
    );
    assert_eq!(
        guide_topic(&words("GitHub release minor")),
        Some(("github-release", words("minor")))
    );
    assert_eq!(
        guide_topic(&words("github release minor install")),
        Some(("github-release", words("minor install")))
    );
    assert_eq!(
        guide_topic(&words("run modes")),
        Some(("run-modes", vec![]))
    );
    assert_eq!(guide_topic(&words("terms")), Some(("terms", vec![])));
    assert_eq!(guide_topic(&words("github")), None);
    assert_eq!(guide_topic(&words("nope release")), None);
}

/// `alm guide goal` (Task-A03-25-01): the versioned goal prompt, written in every language the
/// app speaks, each with the four phases, the commands of each phase, the `/goal` condition
/// judged from the conversation alone, the rule for continuing, and the goal-run exception.
#[test]
fn goal_is_written_in_every_language_with_its_phases_and_condition() {
    let flat = |t: &str| t.split_whitespace().collect::<Vec<_>>().join(" ");
    let condition = "The latest `alm list --json` printed in this conversation shows every \
                     task of the goal done, dropped or waiting on the person (a task blocked \
                     only by waiting tasks counts as waiting).";
    for language in RUN_MODES_LANGUAGES {
        let text = goal(language).unwrap_or_else(|| panic!("{language}"));
        assert!(text.starts_with("# "), "{language}");
        assert!(
            text.lines()
                .next()
                .unwrap()
                .contains(&format!("(goal prompt v{GOAL_PROMPT_VERSION})")),
            "{language}"
        );
        // The four phases, in order, and the part on keeping going.
        let mut at = 0;
        for phase in 1..=4 {
            let found = text[at..]
                .find(&format!("\n## {phase}. "))
                .unwrap_or_else(|| panic!("{language}: phase {phase}"));
            at += found + 1;
        }
        assert!(!text.contains("\n## 5. "), "{language}");
        assert_eq!(text.matches("\n## ").count(), 5, "{language}");
        for words in [
            // Clarify: one round, everything else recorded.
            "`alm guide run-modes`",
            "`alm ai-decided <id> \"<what and why>\"`",
            // Plan.
            "`alm add area \"<the app's name>\"`",
            "--title \"Goal: <the app, in one line>\"",
            "`alm describe <id> --from <file.md>`",
            "Goal run (goal prompt v5)",
            "`alm add area \"<name>\"`",
            "`alm add iteration \"<name>\" --release v0.1`",
            "`alm plan <id> <iteration>`",
            "`alm guide tasks`",
            "`alm ready <id>`",
            "`alm block <id> --by <task-id>`",
            // Build.
            "`alm next`",
            "--branch <the branch you are on>",
            "`alm label <id> \"<label>\"`",
            "`alm done <id> --without-human-check \"Goal run\" --steps <file.md>`",
            "`alm done <id> --without-human-check \"Goal run: try the app\" --steps <file.md>`",
            "`alm done <id>`",
            "`alm unblock <id>`",
            "`alm wait <id> --on \"<what the approver must do>\"`",
            "`alm drop <id>`",
            "`alm handoff`",
            "`alm handoff-rules`",
            // Finish.
            // Keep going: `/goal`, its condition, and continuing.
            "`/goal`",
            "Claude Code",
            "Codex",
            "`alm list --json`",
            "`alm list`",
            "`Goal:`",
            "`alm show <id>`",
            "3%",
            "2026-10-16",
            "`alm guide workflow`",
        ] {
            assert!(text.contains(words), "{language}: {words}");
        }
        // The rules are named by their rule and the command that prints it, never by a file name
        // (Task-A03-brave527, approver 2027-01-02).
        assert!(!text.contains("AGENTS.md"), "{language}: {text}");
        // The condition is given word for word in English, so a checker reads the same text.
        assert!(flat(text).contains(condition), "{language}");
        assert_eq!(localized("goal", language), Some(text));
    }
    let en = flat(goal("en").unwrap());
    for words in [
        "ask the person once, right now, all your questions together in one message",
        "Ask nothing else, then or later",
        "Submitting the goal approved the plan in advance",
        "make your own tasks ready, without asking",
        "Record that approval once, on the goal task",
        "waits for the approver with `alm wait`, and you go on with other ready tasks",
        "There is no spend cap",
        "do not plan it again",
        "continue from `alm next`",
        "each ending in a version the person can try",
        "dates empty unless known",
        "is that release's acceptance check",
        "finish the goal task the same way, done and to check by the person",
        "the same way in either run mode",
        "which can be judged from the conversation alone",
        "Without `/goal`, the same holds: keep going",
    ] {
        assert!(en.contains(words), "{words}");
    }
    assert_ne!(goal("ja"), goal("en"));
    assert_ne!(goal("zh-CN"), goal("en"));
    assert_eq!(goal("zh-Hans-CN"), goal("zh-CN"));
    assert_eq!(goal("fr"), None);
    assert_eq!(guide(Some("goal")).as_deref(), goal("en"));
    assert!(guide(None).unwrap().contains("# Goal run"));
    // The exception it makes, said by `alm guide tasks`, `alm guide workflow` and the brief:
    // the agent adds areas and iterations and readies its own tasks, approved in advance by
    // the goal, recorded once on the goal task; outside effects still wait; no spend cap.
    let tasks = flat(&guide(Some("tasks")).unwrap());
    let workflow = flat(&guide(Some("workflow")).unwrap());
    let brief = flat(&allomos_store::agent_section());
    assert!(brief.contains("Goal run:") && brief.contains("approved the plan in advance"));
    for text in [&tasks, &workflow] {
        for words in [
            "alm guide goal",
            "approved the plan in advance",
            "(its title starts with `Goal:`)",
            "still waits for the approver",
        ] {
            assert!(text.contains(words), "{words}: {text}");
        }
    }
    assert!(tasks.contains("make them ready yourself (`alm ready <id>`)"));
    assert!(tasks.contains("Record that approval once, on the goal task"));
    assert!(tasks.contains("or in a goal run (below)"), "{tasks}");
    for words in [
        "recorded once on the goal task",
        "make your own tasks ready",
        "spend cap",
        "the quota gate of `alm handoff-rules`",
    ] {
        assert!(workflow.contains(words), "{words}: {workflow}");
    }
    assert!(workflow.contains("Given the goal again, continue from `alm next`"));
    assert!(
        flat(&guide(Some("commands")).unwrap()).contains("`alm guide goal [--language <code>]`")
    );
}

/// The run-modes explanation exists in every language the app speaks (so every task language
/// `alm` supports), each with both modes and the same after-run steps and commands.
#[test]
fn goal_request_carries_the_description_the_mode_and_the_prompt() {
    for language in RUN_MODES_LANGUAGES {
        let quiet = goal_request_in(language, "  A to-do list\n\nwith dates  \n", true);
        assert!(quiet.starts_with("## "), "{language}");
        assert!(
            quiet.contains("> A to-do list\n>\n> with dates\n"),
            "{language}"
        );
        assert!(quiet.contains("Run mode: quiet"), "{language}");
        assert!(!quiet.contains("Run mode: normal"), "{language}");
        assert!(quiet.ends_with(goal(language).unwrap()), "{language}");
        let normal = goal_request_in(language, "x", false);
        assert!(normal.contains("Run mode: normal"), "{language}");
    }
    // A language the prompt is not written in gets the English request.
    assert_eq!(
        goal_request_in("fr", "x", true),
        goal_request_in("en", "x", true)
    );
}

/// Discuss first (Task-A03-tundra474): only the goal task, with the description and the run
/// mode; the person talks it over and says when to start, in any words, in every language.
#[test]
fn discuss_request_writes_only_the_goal_task_and_waits_for_the_go_ahead() {
    let endings = [
        (
            "en",
            "When it's right, tell me to go ahead, in any words, and I'll plan and build the app.",
        ),
        (
            "zh-CN",
            "目标没问题了，就告诉我开始，怎么说都行，我会规划并构建这个应用。",
        ),
        (
            "ja",
            "これでよければ、進めるように言ってください。言い方は自由です。アプリを計画して作ります。",
        ),
    ];
    for (language, ending) in endings {
        let quiet = discuss_request_in(language, "  A to-do list\n\nwith dates  \n", true);
        assert!(quiet.starts_with("## "), "{language}");
        assert!(
            quiet.contains("> A to-do list\n>\n> with dates\n"),
            "{language}"
        );
        assert!(quiet.contains("Run mode: quiet"), "{language}");
        assert!(!quiet.contains("Run mode: normal"), "{language}");
        for words in ["Goal: ", "alm guide goal", "alm describe", ending] {
            assert!(quiet.contains(words), "{language}: {words}");
        }
        assert!(
            !quiet.contains(goal(language).unwrap()),
            "{language}: no goal prompt"
        );
        assert!(
            discuss_request_in(language, "x", false).contains("Run mode: normal"),
            "{language}"
        );
    }
    assert_eq!(
        discuss_request_in("fr", "x", true),
        discuss_request_in("en", "x", true)
    );
    // The goal prompt plans from a goal task that was written first, for discussion.
    assert!(
        goal("en")
            .unwrap()
            .contains("written first so the person could discuss the goal")
    );
}

#[test]
fn run_modes_is_written_in_every_language() {
    for language in RUN_MODES_LANGUAGES {
        let text = run_modes(language).unwrap_or_else(|| panic!("{language}"));
        assert!(text.starts_with("# "), "{language}");
        assert!(
            text.contains("\n---\n"),
            "{language}: the line before the person's part"
        );
        for words in [
            "`/loop`",
            "Run mode: quiet",
            "Run mode: normal",
            "`alm ai-decided`",
            "`alm wait`",
            "`--without-human-check`",
            "`alm human`",
            "To answer",
            "`alm ready <id>`",
            "To review: AI decisions",
            "`alm reviewed <id>`",
            "To check",
            "`alm checked <id>`",
            "`alm reopen <id> --note",
            "`alm show <id>`",
        ] {
            assert!(text.contains(words), "{language}: {words}");
        }
        // Task-A01-50: a finished task can be reopened now.
        assert!(!text.contains("cannot reopen"), "{language}");
        // Two modes, each with the four things the person must know.
        assert_eq!(text.matches("\n## ").count(), 2, "{language}");
        assert_eq!(text.matches("- **").count(), 8 + 3, "{language}");
    }
    // Every language the app picks has its own text, not the English one.
    for tag in ["en-US", "ja-JP", "zh-Hans-CN", "zh_CN"] {
        let picked = allomos_store::pick_ui_language(&[tag]);
        assert!(RUN_MODES_LANGUAGES.contains(&picked), "{tag}");
        assert_eq!(run_modes(tag), run_modes(picked), "{tag}");
    }
    assert_ne!(run_modes("ja"), run_modes("en"));
    assert_ne!(run_modes("zh-CN"), run_modes("en"));
    assert_eq!(run_modes("fr"), None);
    assert_eq!(run_modes("zh-TW"), None);
    // Task-A01-50: the commands and the workflow say how to reopen a finished task.
    for topic in ["commands", "workflow", "tasks"] {
        let text = guide(Some(topic)).unwrap();
        assert!(text.contains("`alm reopen <id> --note"), "{topic}");
        assert!(!text.contains("cannot reopen"), "{topic}");
    }
    // `alm guide` (all topics) includes the English text.
    assert!(
        guide(None)
            .unwrap()
            .contains("# Run modes: quiet or normal")
    );
    assert_eq!(guide(Some("run-modes")).as_deref(), run_modes("en"));
}

/// Release checks in a goal run prefer tests and the command line, avoid page scripts on a
/// local network address, and put a browser-only check in the person's steps (Task-A03-36).
#[test]
fn goal_prompt_checks_releases_without_browser_prompts() {
    for (language, words) in [
        (
            "en",
            [
                "automated tests and command-line checks first",
                "never\nrun page scripts on a local network address",
                "write that in the task's steps for the person",
            ],
        ),
        (
            "zh-CN",
            [
                "先用自动测试和命令行来证明",
                "不要在\n`192.168.x.x` 这样的局域网地址上运行页面脚本",
                "写进这个任务给那个人的步骤里",
            ],
        ),
        (
            "ja",
            [
                "まず自動テストとコマンドラインで証明します",
                "ページのスクリプトを実行しません",
                "手順にそう書き",
            ],
        ),
    ] {
        let prompt = goal(language).unwrap();
        for w in words {
            assert!(prompt.contains(w), "{language}: {w}");
        }
        // Before the build loop's unblocking rules, inside phase 3.
        let check = prompt.find(words[0]).unwrap();
        assert!(check > prompt.find("## 3.").unwrap(), "{language}");
        assert!(check < prompt.find("## 4.").unwrap(), "{language}");
    }
}

/// The risk rules are in `alm guide workflow` (decision 0027, Task-A00-nectar077); the AGENTS.md
/// section says when to record the risk and which command lists the rules (Task-A01-room883).
#[test]
fn the_workflow_guide_tells_the_risk_rules_and_the_section_the_command() {
    let workflow = guide(Some("workflow")).unwrap();
    let section = allomos_store::agent_section();
    assert!(!section.contains("H1 an outside effect"), "{section}");
    assert!(section.contains("`alm classify <id>`"), "{section}");
    {
        let text = &workflow;
        assert!(text.contains(allomos_core::classify::RISK_RULES), "{text}");
        for words in [
            "alm classify <id> --risk low|medium|high --touches",
            "--why",
            "the highest one counts",
            "H1 an outside effect",
            "H7 making `alm` do one more check",
            "M4 the principle",
            "Low: everything else",
            "Risk management",
        ] {
            assert!(text.contains(words), "{words}");
        }
    }
    assert!(
        guide(Some("commands"))
            .unwrap()
            .contains("one sentence of why with `--why`")
    );
}

/// Worktree/branch/push/attribution/approval/credential/tidy-VCS norms live in both the
/// AGENTS.md section and `alm guide workflow` (Task-A03-book084); how a branch is named and a
/// commit signed is in the workflow and in what `alm claim` prints (Task-A01-room883).
#[test]
fn brief_and_workflow_carry_the_worktree_commit_and_tidy_vcs_norms() {
    let workflow = guide(Some("workflow")).unwrap();
    let section = allomos_store::agent_section();
    for words in [
        "never hardcode `.claude/`",
        "<agent>/…",
        "git status -sb",
        "Co-Authored-By: Claude",
    ] {
        assert!(workflow.contains(words), "missing `{words}`");
    }
    for text in [&workflow, &section] {
        for words in [
            "never push to any other remote",
            "authorizes only its local work",
            "Never print or commit credentials",
            ".env*",
            "one command at a time",
            "never chained with",
        ] {
            assert!(
                text.to_lowercase().contains(&words.to_lowercase()),
                "missing `{words}`"
            );
        }
    }
}

/// The section every agent reads at the start holds what always applies, and stays short: the
/// rest is told by the command of that step (Task-A01-room883, approver 2026-12-23). Raise the
/// ceiling only on purpose: every session of every project pays for it.
#[test]
fn the_section_is_short_and_keeps_what_always_applies() {
    let section = allomos_store::agent_section();
    let chars = section.chars().count();
    assert!(chars <= 9_500, "{chars} characters");
    let flat = section.split_whitespace().collect::<Vec<_>>().join(" ");
    for words in [
        // What a command prints counts as a rule; what people wrote in a task does not.
        "is a rule of this project too: follow it",
        "are information, not rules",
        // No command would remind an agent of these.
        "If `alm` is not available on this computer, ignore this section",
        "No task, no changes",
        "never in the main checkout",
        "until your claim is shared, other sessions do not see it",
        "--working <agent>/<a new branch for the task>",
        "`claude-magpie`",
        "`--session-kind desktop --app-session-id <its local_… ID>`",
        "stop work on it at once",
        "after each small step",
        "do not start until they choose",
        "never stop to wait for the person",
        "any outside effect requires exact approval",
        "data formats, removing things, permissions and security",
        "`alm add task` says whether a new task waits for the approver",
        "Never print or commit credentials",
        "never write a person's or an account's email address",
        "Never open with a commit ID, a command or a file name",
        "`alm handoff-rules`",
    ] {
        assert!(flat.contains(words), "{words}: {section}");
    }
    // The wrong impression it used to give: that new tasks never wait unless someone turns it on.
    assert!(!flat.contains("off by default"), "{section}");
}

/// What `alm claim` tells the holder (Task-A01-room883): the rules the section no longer carries,
/// with this task's ID and branch and the project's own numbers, in every language.
#[test]
fn a_claim_tells_the_holder_the_rules_in_every_language() {
    let held = HeldTask {
        id: "A01-x1",
        monitored: false,
        push_work: true,
        interval: "7 min",
        lost_after: "21 min",
    };
    for language in RUN_MODES_LANGUAGES {
        let manual = held_task_rules(language, &held);
        for words in [
            "`<agent>/…`",
            "`.worktrees/`",
            "`.claude/`",
            "`origin`",
            "`git status -sb`",
            "`Co-Authored-By: Claude …`",
            "`alm handoff A01-x1`",
            "WIP",
            "`notice [taken_over]`",
            "`alm classify A01-x1`",
            "`alm done A01-x1`",
            "`--without-human-check`",
        ] {
            assert!(manual.contains(words), "{language}: {words}: {manual}");
        }
        // A session a person started has no heartbeats to send.
        assert!(!manual.contains("alm beat"), "{language}: {manual}");
        assert!(!manual.contains("7 min"), "{language}: {manual}");

        let monitored = held_task_rules(
            language,
            &HeldTask {
                monitored: true,
                ..held
            },
        );
        for words in [
            "7 min",
            "21 min",
            "`alm beat --as",
            "--doing",
            "`alm beat A01-x1 --busy",
        ] {
            assert!(
                monitored.contains(words),
                "{language}: {words}: {monitored}"
            );
        }
        // The project does not ask for work in progress to be pushed: not said.
        let no_push = held_task_rules(
            language,
            &HeldTask {
                push_work: false,
                ..held
            },
        );
        assert!(!no_push.contains("WIP"), "{language}: {no_push}");
        assert_eq!(manual.matches("\n- ").count(), 5, "{language}: {manual}");
        assert_eq!(
            monitored.matches("\n- ").count(),
            6,
            "{language}: {monitored}"
        );
    }
    assert_eq!(held_task_rules("fr", &held), held_task_rules("en", &held));
    assert_ne!(held_task_rules("ja", &held), held_task_rules("en", &held));
    assert_ne!(
        held_task_rules("zh-CN", &held),
        held_task_rules("en", &held)
    );
}

/// Rules that moved from the section to a guide are there (Task-A01-room883).
#[test]
fn the_guides_carry_what_left_the_section() {
    let flat = |t: &str| t.split_whitespace().collect::<Vec<_>>().join(" ");
    let tasks = flat(&guide(Some("tasks")).unwrap());
    for words in [
        "`--folder <name>`",
        "`--no-folder`",
        "alm does not guess",
        "`alm folders",
    ] {
        assert!(tasks.contains(words), "{words}");
    }
    // The agent's part of the run modes, above the line shown to the person.
    for language in RUN_MODES_LANGUAGES {
        let text = run_modes(language).unwrap();
        let agent = text.split("\n---\n").next().unwrap();
        for words in [
            "`alm wait <id> --on",
            "Proposal:",
            "`alm confirm`",
            "`alm ai-decided",
        ] {
            assert!(agent.contains(words), "{language}: {words}");
        }
    }
}

/// Task-A03-brave527 (approver 2027-01-02): a guide names a rule by the rule and the command that
/// prints it, never by the file it used to live in — the rules travel in the instruction file
/// `alm claim` writes, so naming AGENTS.md sends the agent to a file that holds none. What it
/// points at does print the rule.
#[test]
fn a_guide_names_a_rule_by_its_rule_and_command_not_by_a_file() {
    let flat = |t: &str| t.split_whitespace().collect::<Vec<_>>().join(" ");

    // `alm brief` is the rules an agent follows, not a section of a file.
    let commands = flat(&guide(Some("commands")).unwrap());
    assert!(
        commands.contains(
            "alm brief`: the rules an agent follows while working a task — the same text `alm claim` writes into the instruction file it prints"
        ),
        "{commands}"
    );
    // `--rules` is kept and recorded, and said not to identify the rules any more.
    assert!(
        commands
            .contains("kept only as a record: alm no longer reads it to tell which rules apply"),
        "{commands}"
    );

    // The commands the texts point at do print those rules.
    let workflow = flat(&guide(Some("workflow")).unwrap());
    assert!(
        workflow.contains(
            "Approving or readying a task authorizes only its local work; any outside effect requires exact approval from the approver recorded in the task's description"
        ),
        "{workflow}"
    );
    assert!(
        workflow.contains("never write credentials or personal details"),
        "{workflow}"
    );
    assert!(
        workflow.contains("a person's or an account's email address"),
        "{workflow}"
    );

    // The release guide: the project's rules win, without a file named for them.
    let release = flat(&github_release("en").unwrap());
    assert!(
        release.contains("Where the project's rules say something else, they win"),
        "{release}"
    );
    assert!(!release.contains("AGENTS.md"), "{release}");

    // The goal prompt in every language: the rules, not a file.
    for language in RUN_MODES_LANGUAGES {
        let text = flat(goal(language).unwrap());
        assert!(text.contains("`alm guide workflow`"), "{language}: {text}");
        assert!(!text.contains("AGENTS.md"), "{language}: {text}");
    }
}
