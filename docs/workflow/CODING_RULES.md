# Coding rules

A **contract** for code in this repository. Created by task `A01-01`. Extend it in the card that needs a new rule. A card is a task in Allomos's taskbag: its detail and evidence (numbers, logs) under an **Evidence** heading go in the task's description (`alm describe`), and each check's result (pass / fail / not-run) is recorded with `alm check-result` (decision 0029 § 5); older tasks also keep a card file beside the task in the taskbag (`tasks/<id>/card.md`). There are no card files in this repository.

## Layout

| Where | What | Language |
|---|---|---|
| `crates/core` | Project rules: model and validation. **No disk, network or UI code.** | Rust |
| `crates/store` | Reading and writing taskbags on disk. Never runs `git` by itself. | Rust |
| `crates/cli` | The `allomos` / `alm` command: reads options, calls the crates, prints results. **No rules of its own.** | Rust |
| `apps/desktop/src-tauri` | The Tauri desktop app: thin commands that call the crates. | Rust |
| `apps/web` | The interface. Talks to Rust **only through `src/messenger.ts`**. | TypeScript + React |

Project rules live in Rust. The interface displays results and sends requests; it never decides whether a change is valid.

## Versions

- **Rust 1.85.1**, pinned in `rust-toolchain.toml`. **Tauri 2.11.x**: Tauri 2.12 needs Rust 1.90, so moving up is its own card.
- Cargo uses resolver 3 with `rust-version = "1.85"`, so dependencies are chosen to fit that Rust. `Cargo.lock` is committed.
- JavaScript packages are pinned to exact versions. `@tauri-apps/api` must match the Tauri crate's minor version (2.11), and plugin packages must match their crates. npm is used; there is no pnpm.
- **Command and locking packages** (task `A01-03`): `clap` =4.6.7 (MIT or Apache-2.0; needs Rust 1.85) reads `alm`'s options; `fs4` =1.1.0 (MIT or Apache-2.0; needs Rust 1.75) gives the file lock that Rust's own `File::lock` gives from 1.89. Switch to `File::lock` when Rust moves up.
- Never upgrade a dependency on the side. Upgrade it on purpose, in a card, with its licence noted.

## Checks before a commit

From the repository root:

```bash
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
npm --prefix apps/web run typecheck
npm --prefix apps/web run build
npm --prefix apps/web run check:i18n
npm --prefix apps/web test
node --test scripts/tests/publish-agent-models.test.mjs
node --test scripts/tests/publish-skills.test.mjs
```

All must pass. Record each with `alm check-result <id> --name "<check>" --result pass|fail|not-run`; one not run is recorded as `not-run`, with why in `--detail`. A failed one may bring a screenshot of the failure (`--screenshot <file>`, PNG, JPEG or WebP, at most 2 MB; at most 3 a task), which `alm` copies into the taskbag beside the task.

Changing the list of agents and models (`data/agent-models.json`) or the prompt library (`data/skills.json`)? Read [RUN_AND_PUBLISH.md § Published lists](./RUN_AND_PUBLISH.md#published-lists) first: both have a format to keep and a script to run, and a push to `main` publishes them, which needs the approver's approval.

## Writing code

- **Problems are values, not crashes.** Reading a taskbag returns what could be read plus a list of problems. Each problem names the file and field, and explains it in plain words: what is wrong and how to fix it.
- **Never overwrite user content.** Creating a taskbag into a non-empty folder is refused. Writing files keeps the format in [FILE-FORMAT.md](../product/FILE-FORMAT.md).
- **A desktop command that reads or writes files runs off the main thread** (task `A01-nacho373`): write it as `#[tauri::command(async)]` (or an `async fn`), never a plain `#[tauri::command]`, which Tauri runs on the main thread, where the window cannot redraw, scroll or take a click until it returns (opening this project's taskbag takes seconds). Plain commands are only for work that takes no time or must run on the main thread (menus, windows). Such commands can run at the same moment: writes take the taskbag's lock in turn as before (`allomos_store::Lock`), and a command must not rely on running alone.
- **A source file over the line limit may only get shorter** (task `A07-anchor134`, following `alm guide file-size`): `cargo test --workspace` runs `crates/core/tests/file_size.rs`, which counts the Rust files in `crates/` and `apps/desktop/src-tauri/` (a file's test module from `#[cfg(test)]` on does not count) and the TypeScript files in `apps/web/src/`, and compares them with [file-size-baseline.txt](file-size-baseline.txt): a file listed there may not have more lines than its number, and any other file may not go over the limit on its first line (the project's setting, `alm file-size-settings`). When a file gets shorter, lower its number in the same commit; when it truly must grow, raise it and record why with `alm ai-decided <task> "file-size: …"`.
- **On Windows, start PowerShell with `powershell()`** (`crates/monitor/src/console.rs`), never by its bare name (task `A07-yacht040`): its folder is found only through `PATH`, and a computer whose `PATH` lost it answers "program not found".
- **Tests use temporary folders and synthetic data only**, never the owner's real projects.
- **Test folders made by hand or by an agent go under `~/allomos-tests/`** (owner, 2026-10-09; renamed from `~/fliphopper-tests/` 2026-10-11): one folder per check, named after the card, for example `~/allomos-tests/a05-02-bakery/`. This covers folders for the owner's manual checks and agent trials, never the system's temporary folder or the repository. Automated tests (`cargo test`) keep using the system's temporary folder and remove what they create. Delete a check's folder once the card is done.
- **Interface tests** (task `A05-03`): decisions the interface makes (which step or button to show) live in plain TypeScript modules with only type imports, such as `apps/web/src/setupFlow.ts`, and are tested in `apps/web/tests/*.test.ts` with Node's own test runner (`node --experimental-strip-types --test`, Node 22.6 or newer). No test packages are installed.
- **Keep interface text short and plain**, and keep its terms consistent with the [glossary](../GLOSSARY.md): taskbag, area, state, label.

## Interface languages

The interface speaks English, Simplified Chinese and Japanese (R94). English is the reference.

- **No interface text in the code.** Every text the interface shows is a key in `apps/web/src/i18n/en.json`, `zh-CN.json` and `ja.json`, shown with `t()` (or `rich()` when a placeholder holds an element). The user's own data, file paths and field names are not translated.
- **The product's name in Chinese text** (owner, 2026-10-12): in a Chinese sentence that explains something, write it as 「换肩」, in corner brackets; where the name stands alone (the top bar, a label, a heading) it is 换肩 without them. Japanese text does the same with **肩代** (owner, 2026-10-13): 「肩代」 in a sentence, 肩代 alone.
- **Write English first, and add Chinese and Japanese in the same edit.** Keep each text short and plain, and keep the same `{placeholders}` in every language.
- **Rust sends codes, not sentences.** A problem is a `Problem` in `crates/core/src/problem.rs`: a code, its details, and one English wording for logs and `alm`. After adding or changing a code, run `ALLOMOS_WRITE_CODES=1 cargo test -p allomos-core` to update `apps/web/src/i18n/codes.json`, then add `problem.<code>` to every language file.
- **The checks catch slips:** `typecheck` fails when a language file misses a key; `check:i18n` also fails on extra or empty texts, different placeholders, and Rust codes without words; `cargo test` fails when `codes.json` is out of date.
- The computer's language is read in Rust (`sys-locale` 0.3.2, MIT or Apache-2.0), so it does not depend on what the macOS window reports. The user's own choice is kept in the window's storage.
- **Formatting:** `cargo fmt` defaults for Rust; two-space indentation and double quotes for TypeScript.

## Build output (`target/`)

Rust puts everything it builds in `target/`, one per checkout (the main checkout and each worktree). A Tauri app's `target/` reaches several gigabytes, so these rules keep disk use to about one `target/` per active card (owner, 2026-10-06).

- **Development builds keep line numbers only.** The workspace `Cargo.toml` sets `[profile.dev] debug = "line-tables-only"`: crash reports and test failures still name the file and line, but the full information a debugger needs is not kept. When you really need a debugger (`lldb`), turn it on for that one build only, `CARGO_PROFILE_DEV_DEBUG=true cargo build`, and do not commit a change to the setting.
- **One `target/` per checkout.** Do not set a shared `CARGO_TARGET_DIR`: parallel sessions would wait on each other's builds and keep rebuilding over each other's changes.
- **No routine `cargo clean`.** It throws away work that the next build must redo. Run it only in your own worktree, and only when builds behave strangely after a Rust or Tauri upgrade, or when the disk is short of space.
- **Remove a worktree when its card is merged.** This deletes its `target/` with it. `alm guide workflow` says when (step 2, Branches). The working branch stays on `origin`: its commits are in the base already and leaving it has no side effect; the approver deletes remote branches when they want.
- Build in your card's worktree: every task is worked in a worktree of its own, and the main checkout stays on the base branch (`alm claim` says which branch it starts from and merges into).

## How `alm` behaves

A **contract** for code that changes `alm` (`allomos` and `alm` are the same program). **`alm` tells; the agent checks:** refuse invalid input and holder violations, otherwise report facts and warnings without adding new blocking checks unless the approver approves. What each command does lives in `alm guide commands`, not here.

- **Version check:** except `init`, `brief`, `guide`, `confirm` and `move-in`, a newer taskbag format stops (`taskbag_newer`, exit 4), and any older format refuses all commands including reads (`taskbag_to_move_in`, exit 1). An outdated Allomos section in `AGENTS.md` / `CLAUDE.md` is removed by the command that runs first (since v57, approver 2027-01-02, task `A03-drill081`), keeping the rest of the file, and the run warns `instructions_updated`; `instructions_outdated` is left for a section that could not be removed. Raise `SECTION_VERSION` in `crates/store/src/versions.rs` whenever the `## Tasks: Allomos (v<N>)` wording changes (since v56 the same wording also travels in the temporary instruction file under the taskbag — its pre-claim part written before any claim by the app's launch and the monitor, completed by `alm claim`, Task-A03-iron206 — so a bump changes what a claim writes too — and since v57 it also retires an older section at each project's next run).
- **Missing details (report, never refuse):** after `claim`, `session`, `label`, `wait`, `block`, `release`, `handoff` and `done`, emit Fact lines (`--json`: `missing`) for missing `session`, `session_kind`, `working_branch` or `handoff_note`, each with the fixing command.
- **Blocked is computed, never written** ([0026](../decisions/0026-blocked-is-computed-not-a-state.md)): `alm`, monitor and app share one rule (`allomos_core::ops::is_blocked`). Finishing a blocker never writes to blocked tasks (no sweep); it only reports them (`unblocked`).
- **Holders, takeovers and conflicts** ([0022](../decisions/0022-task-heartbeat-and-takeover.md)):
  - `label`, `wait`, `done` and `release` refuse (`task_held`) when someone else holds the task; done and dropped tasks count as unheld (the kept holder is history).
  - Lost tasks may be claimed without `--take` (`took_over_lost`); active held tasks require `--take`.
  - `claim` under the holder's own name with a different session ID is refused as well (`task_held_same_name`, task `A01-spring333`, approver 2026-12-25); with no ID recorded on either side it is allowed, and `--take` or a lost task takes over as above. The other commands go by the name alone.
  - With `--as`, every command prints `notice [taken_over]` first (also on refusal) and refuses changes to tasks taken over from that session (including claiming back) until done, dropped, released or held by that session again.
  - Prepare a handoff writes nothing; legacy `handover_request` emits no notice and is cleared only on `release`, `claim`, `done` and `drop`.
  - A `task.json` with Git conflict markers reports `merge_conflict` (not broken JSON) and is omitted from loaded tasks; concurrent claims print `notice [claim_lost]` / `notice [claim_race]` first plus `next_ready` (`task_held` on `claim` prints the same `next_ready`). `alm` resolves no conflict.
- **Never runs or reads Git; prints Git commands** ([0017](../decisions/0017-agents-run-git-not-alm.md)): `--commit` / `--push` remain unsupported. Every mutating command (except `init` and no-ops) prints the exact files written/added/removed and the Git commands (`--json`: `changed_files`, `git_commands`, `git_instruction`, `git_folder`). Unconfirmed app edits (`app_changes`) are surfaced with `-m "By: <name> (Allomos app)"` until confirmed with `alm shared --through <app event file>`, which writes a `shared` event without reading Git (packed history keeps original event references). **Codex exception:** when the agent is known to be Codex, print plain `git add` / `commit` / `push` to run inside `<taskbag>` rather than `git -C`, because Codex approval rules do not match `git -C`.
- **In a task's worktree, the main checkout's taskbag** (Task-A01-axe456, approver 2026-12-14): when the taskbag found from the working folder is `<project>/.worktrees/<name>/.allomos/taskbag` and `<project>/.allomos/taskbag` exists, `alm` works on the latter (`allomos_store::find_taskbag`; found by folder names, reading no Git), so the printed commands share task changes on the base branch; after them it says so (`--json`: `worktree_taskbag`, the copy passed over). An explicit `--taskbag` / `ALLOMOS_TASKBAG` is used as given.
- **`--json`:** exactly one line on stdout and nothing on stderr: `{"schema":"alm/1","ok":true,"command":…,"taskbag":…,"task"|"area"|"areas":…,"warnings":[…],"issues":[…]}` or `{"schema":"alm/1","ok":false,"command":…,"error":{"code","params","message"}}`. Problem codes live in `crates/core/src/problem.rs`. Adding a field stays `alm/1`; any breaking change bumps to `alm/2`.
- **Exit codes:** `0` done · `1` refused by a rule · `2` wrong usage (`bad_usage`) · `3` busy or I/O error · `4` `taskbag_newer`.
- **Non-interactive & lock timeout:** never waits for stdin; CLI messages are English while problem codes are localized in all three interface languages; `ALLOMOS_LOCK_WAIT_MS` overrides the lock wait (default `5000`, used by tests).

## Read when you do it

These are in [RUN_AND_PUBLISH.md](./RUN_AND_PUBLISH.md); they are rules too, needed only for that step.

- **Changing how `alm` is installed** (the macOS package, the Windows installer, `PATH`): [§ Installing `alm`](./RUN_AND_PUBLISH.md#installing-alm).
- **Running or building the app:** [§ Running the app](./RUN_AND_PUBLISH.md#running-the-app).
- **Building for Windows, or a release:** [§ Building for Windows](./RUN_AND_PUBLISH.md#building-for-windows).
