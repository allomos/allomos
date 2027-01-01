//! English guide topics printed by `alm guide`.

pub(crate) const TERMS: &str = "# Allomos terms

Allomos relies on these terms. Use them as defined here, in commands and when you talk
about the project's tasks.

- **Taskbag**: the folder holding the project's tasks (`.allomos/taskbag/`): readable JSON and
  Markdown files kept in your version control tool (Git, for example). Change it only with `alm`, except the project notes.
- **Project notes**: the taskbag's `project-notes.md`: what every session must know whatever its
  task (what is running, pitfalls, where the code and the taskbag are kept online, where
  credentials live, never their values; no personal details such as email addresses or account
  names, only placeholders). A current-state snapshot, never a dated log: one line per service or
  resource, changed in place; history lives in Git and the task records. Every edit of the file
  carries a trimming check: look over the whole file, merge into current state, drop dated entries
  and duplicated detail, keep every still-valid Running line, Pitfall, credential location and
  rollback path (`alm next` also says so as a fact past 5000 lines; a safety net only). Edited
  directly and kept true while the project is built; `alm next` shows its Running, Pitfalls and
  Repositories.
- **Project folder**: the folder with the project's code and its AGENTS.md / CLAUDE.md. Usually
  the folder holding `.allomos/`; `project_folder` in the taskbag's project.json records it.
- **Task**: one observable outcome: what a person or agent can do when it is done. It has an
  ID, a title, an area, a state, and optionally a label, an iteration, a holder, what it waits on
  (and who), the tasks that block it, its next dependency, a handoff note and a description
  (description.md).
- **Area**: *what* part of the product a task belongs to. Every task has exactly one.
- **Iteration**: *when* a task is planned: a time-box that ends in a release. Optional; a task
  without one is unplanned.
- **State**: where a task is in its life: backlog, ready (approved to start), in progress (held
  by someone), waiting (a person or an outside event must act: its waiting-on says what, its
  optional who says who; no who means the approver), done, or dropped (will not be done).
- **Blocked**: not a state. A task names the tasks of this taskbag that must finish first (its
  blockers, blocked-by), and it is blocked while one of them has not finished (done or dropped).
  It keeps its own state the whole time, shown together (backlog · blocked by A01-17), and may
  wait on a person as well. When its blockers finish, nothing changes in it: a backlog task is
  still backlog, and a ready one is then listed by `alm next`.
- **Label**: a plain tag on a task, from the project's **label table**; a task can have several,
  with no order between them. Five are built in: locally verified by agent, deployed and verified
  by agent, locally verified by human, deployed and verified by human, AI decisions to review.
  Labels are the only progress claims; test counts support a label but are never one.
- **Human check**: a person tries the finished task by hand; it then has a \"by human\" label
  (locally verified by human, or deployed and verified by human). A done task with no \"by human\"
  label is **to check** (that is not a label); one finished in an automatic or loop run carries
  why, and the steps for the person who checks it.
- **Approver**: the person who decides and approves (cards, plans, external effects). A waiting
  task without a who waits for the approver.
- **AI decision**: a routine choice an agent made on its own inside a task (a name, a layout, a
  small detail with an obvious default), recorded with `alm ai-decided` in the task's history. It
  is **to review** until the approver has reviewed it; overturning one is an ordinary change to
  the task.
- **Holder**: the person or agent session working a task (`--as <name>`). One holder at a time.
- **Next dependency**: the one thing needed before the task's next label.
- **Handoff note**: what the next holder needs to know: where the work stopped, the one next
  step, who it waits on. Written with `alm handoff` (or left when a task is released); a handoff
  lives in the task itself, not in a file of its own.
- **Written for a person first**: the order of every handoff note, AI decision and set of check
  steps: one sentence a person can act on, then what the person has to do, the technical detail
  (commit IDs, commands, IDs) last. See `alm guide workflow`, step 5.
- **Task language**: the language new and changed tasks are written in (titles, descriptions,
  notes). `alm task-language` tells you which; by default it follows the language the person
  uses Allomos in.
";

pub(crate) const CUSTOMIZE: &str = "# What a project may change, and what is fixed

| Term | This project may change | How |
|---|---|---|
| Areas | which areas exist, their IDs and names | `alm add area <id> \"<name>\"`, `alm rename area`, `alm delete area` (only an empty one) |
| Iterations | which exist, their names, releases and dates; which task is in which | `alm add iteration`, `alm change iteration`, `alm rename iteration` (its ID, with its tasks), `alm move iteration` (its place in the plan), `alm delete iteration` (only an empty one), `alm plan` |
| Label table | the project's own labels and what each means (the five built-in labels stay) | `alm labels` (each with how many tasks carry it), `alm labels add \"<name>\" [--meaning \"…\"]`, `alm labels remove \"<name>\"` (refused while a task carries it); `alm rename label \"<old>\" \"<new>\"` renames one and the tasks that carry it |
| Task IDs and titles | any ID of letters, digits, `-` or `_` (for example A01-02) | `alm add task <id> --area <id> --title \"…\"` |
| Description | free Markdown in description.md | written with `alm add task --description` |
| Task language | `ui` (follow the Allomos app's language, the default) or a language code | `alm task-language <code or ui>`; only when the person asks |

Fixed for every project:

- **The six states**: backlog, ready, in progress, waiting, done, dropped. Blocked is not one:
  it is worked out from a task's blockers.
- **The words \"area\" and \"iteration\"**: a project cannot rename them yet (planned: requirement
  R90). Use these words with `alm`, even if the team says \"workstream\" or \"sprint\".
- **The file format**: never edit the taskbag's files by hand (except `project-notes.md`); `alm`
  checks every change.

Read the project's current areas, iterations and tasks with `alm list` (`--by iteration`), and its
label table with `alm labels`.
";

pub(crate) const TASKS: &str = "# How to add a task

Read this before you add a task, so it fits this project.

0. **Language.** Run `alm task-language` and write the title and description in that language.
   IDs, commands, code and file names stay as they are.
1. **Look first.** `alm list` shows the areas and the task IDs already used; `alm show <id>` shows
   how an existing task is written. Follow what you see.
2. **Area.** Use an area that exists. Add a new one (`alm add area <id> \"<name>\"`) only when the
   person asks for it or agrees to it, or in a goal run (below).
   **Folder.** When the taskbag has project folders (several folders, each with its own AGENTS.md),
   decide which ones the task belongs to, or none, and say so: `--folder <name>` (repeatable) or
   `--no-folder`; alm does not guess. `alm folders <id> <name>…` (or `--none`) changes them later.
   Run inside a project folder, `alm next` lists only that folder's tasks (`--all-folders`: every
   task).
3. **ID.** Leave it out: `alm add task --area <area> --title \"…\"` gives the task a new ID in the
   area: a random short word and three digits, for example `A01-tiger042`, so tasks added on
   other branches never get the same one. Older numbered IDs (`A01-53`) stay as they are. Give
   an ID only to follow a pattern the project already uses, for example a child task
   `A01-03-01` under `A01-03`.
4. **Title.** One observable outcome: what a person can do or see when it is done (\"A customer
   orders a cake for a pick-up day\"), not a technical step (\"add an orders table\").
5. **Description** (`--description`, Markdown), in three short parts:
   - **Outcome.** One or two plain sentences.
   - **Done means.** The checks or demonstrations that prove it.
   - **Notes.** Anything the next person needs: links, open questions, who must decide. Mark as
     open for the person only what is theirs to decide first: data formats, removing things,
     permissions and security, anything that changes the plan or another task, anything with a
     cost or an outside effect. A routine choice (a name, a file layout, how it is built, a small
     detail with an obvious default) is not an open question, and neither are wording and look
     (what users see): whoever works the task decides them and records them with
     `alm ai-decided`, and the approver reviews them before release (approver, 2026-11-09). Write
     \"show the approver first\" into a task only when the approver asks for it.
   The description is the task's record. A project that keeps a card file per task keeps it
   beside the task, as `tasks/<id>/card.md` (`alm card <id> --from <file>`), linked from the
   description's `Card:` line, never in the project folder (`alm guide move-cards`). As the work
   goes on, keep it up to date with `alm describe <id> --from <file.md>` (its approvals and other
   evidence under an **Evidence** heading); each check's result goes in with `alm check-result`.
6. **Difficulty.** Say how hard it is, from 1 to 5: `--difficulty <1-5>` (Task-A01-actor813).
   1: one small change in one place, nothing to decide. 2: a small change across a few files, or
   one well-known step. 3: an ordinary task, one feature or fix with its tests and a few routine
   choices. 4: several parts change together (for example core, command and app), or something
   risky to get right. 5: needs design decisions, crosses many parts, or is hard to get right.
   Without it the task counts as 3, and alm says so; change it later with
   `alm difficulty <id> <1-5>`. A monitor can take only some levels (`alm next --difficulty 1-3`).
7. **Branch.** Say which branch you are on: `--branch <name>` (as your version control tool
   shows it; in Git: `git branch --show-current`; alm reads no version control). The new task gets a base branch, by its real name: the branch it starts
   from and merges back into. When the branch you are on is a task's working branch, the new
   task shares that task's base; otherwise its base is the branch you are on. alm prints which
   and why; `--base <name>` chooses another. When you hold a task on another base, alm says so:
   decide which is right, and change it with `alm base <id> <branch>` if needed.
8. **State.** A new task starts in backlog, in the active iteration: the one marked active, or
   else the first planned one (`--iteration <id>` names another; with no planned iteration
   left, in none). `alm add task` then prints the next steps
   (Task-A03-33, A01-root343): plan it elsewhere if it belongs there (`alm plan <id>
   <iteration>`), or in one at all when no iteration is active, then check it for anything that
   is the person's to decide first (data formats, removing things, permissions and security,
   anything that changes the plan or another task, anything with a cost or an outside effect).
   Nothing: make it ready (`alm ready <id>`). Something: leave it in backlog, name each open
   question in the description's Notes with your proposal, and tell the person. With the
   project's setting \"new tasks wait for the approver\" on (`alm new-task-settings`), leave it
   in backlog either way and make it ready only once the approver agrees. **Questions are
   asked while planning, not while running:** whoever makes a task ready asks its open questions
   first, so a ready task carries none. A ready task that turns out to need rethinking goes
   back the same way, and so does a dropped one that is to be planned again later:
   `alm backlog <id>` (unheld only: release a held one first), with the open questions in its Notes.
9. **One outcome per task.** If it is really two outcomes, add two tasks. More work on the
   outcome of a done or dropped task is not a new task: reopen that one
   (`alm reopen <id> --note \"<why>\"`).

**The exception: a goal run** (approver, 2026-10-16). When the person has given you a goal, an app
to build from their description, and you follow `alm guide goal`, the person approved the plan in
advance by submitting the goal. Then you add the areas and iterations, plan the tasks in them and
make them ready yourself (`alm ready <id>`). Record that approval once, on the goal task (its
title starts with `Goal:`). Anything with an outside effect still waits for the approver
(`alm wait`).

When the project shares its tasks through a version control tool, save and share the files
`alm add task` lists (it prints the Git commands as the example), so others see the new task.
";

pub(crate) const COMMANDS: &str = "# alm commands

Every command takes `--taskbag <path>` (or ALLOMOS_TASKBAG; default: the nearest
`.allomos/taskbag/` above the current folder), `--as <name>` (or ALLOMOS_HOLDER), `--json`
(one JSON object on standard output) and `--request-id <id>` (a one-time number of your own
for a change: run the same command again with the same number, after a crash for example, and
alm returns the first result instead of doing it twice; the same number with a different command
is refused). An agent also passes `--model <its exact model ID>`, `--effort <its effort>`,
`--permission-mode <its permission mode, e.g. auto>` and `--rules <the commit hash of the
project's AGENTS.md it works under, kept only as a record: alm no longer reads it to tell which
rules apply; in Git: git log -1 --format=%H -- AGENTS.md>` (or ALLOMOS_MODEL,
ALLOMOS_EFFORT, ALLOMOS_PERMISSION_MODE, ALLOMOS_RULES; once per session on this computer is
enough, alm remembers them; Claude Code gives its effort by itself): each event records them,
\"unknown\" for what was not given, with alm's version. When it applies `--for <pseudonym>` (the
person it works for, when not this computer's person) and `--approval <id>` (the approval the
change relies on): each event records them, with the agent's session ID and this computer's
person's pseudonym, which alm finds by itself. A state change (drop, release, ready, backlog,
wait, block, unblock…), a label taken off or a change of plan (plan, block, base) also takes
`--why \"<why, in one line>\"`, recorded as the change's reason; reopen --note, recheck --reason,
wait --on and done --without-human-check already say why. What alm could not learn, or a reason
not given, is listed after the change; nothing is refused for it.
Exit codes: 0 done, 1 refused by a rule, 2 wrong usage, 3 taskbag busy or not writable.

`alm` never runs or reads your version control tool. After a change it prints \"Save this change
in your version control tool and share it\", the files that change wrote, and, \"For Git:\", the
exact `git add`, `git commit` and `git push` commands for them (`--json`: `changed_files`,
`git_commands` and `git_folder`, the folder they run in); save and share them yourself and leave
other changes as they are: run the commands as printed, never `git add -A`, `git add .` or
`git commit -a` in the taskbag, which also take changes others have not shared yet. When the
agent is Codex for certain (the task was claimed with `--session-agent codex`), the commands
come without `git -C <folder>`, under \"For Git, in <folder> …\": run each on its own, with
that folder as its working folder. `alm claim`
asks you to share at once, and says when the work may start: once the push has succeeded, or, for a
taskbag that cannot be pushed, at once (`--json`: `start_after_push`). Changes the person made in the Allomos app
and not shared yet come with their own files and commands, to save as the person's. `alm init`
prints none: save the new taskbag yourself.

See:
- `alm next [--iteration <id>] [--difficulty <range>]`: every ready task no one holds (in that
  iteration; of those difficulties, `1-3` or `4`, a task with none counting as 3), each with its
  handoff note, and the rule for choosing one. A ready task that is blocked is not among them: it
  is named below the list with its open blockers, and is listed once they have finished. `alm`
  chooses and moves nothing; you do.
- `alm list [--area <id>] [--iteration <id>] [--state <state>] [--difficulty <range>] [--mine] [--by area|iteration]`
  (`--state waiting`, …; `--blocked`: only blocked tasks, which goes with `--state`);
  `--without-human-check`: only tasks finished without the human check, not checked since.
  `--by iteration` lists every iteration, empty ones too, each starting with its place in the
  plan (1, 2, 3…, as the app shows it; `place` in `--json`), counted from the plan's order, so it
  changes after `alm move iteration`, and stays the same with `--iteration <id>`.
- `alm human [--iteration <id>] [--area <id>] [--steps]`: what needs a person, one task at a
  time with everything to do about it (answer, approve afterwards, check, review its AI
  decisions), in the order to take them (decision 0028): first the tasks an agent is waiting on
  (the one holding back more tasks first, then the longer wait), then finished work by the
  recorded risk (high, medium, low, not classified; the longer wait first), last the earlier
  iteration. Under a task: why it is to check (`--steps` adds how), what it waits on, and
  **To review: AI decisions**, each listed. Backlog tasks with nothing to review are not listed.
  `--json`: `queue` (one task each, in order, with `todo`, `risk`, `waiting_since`, `blocks`,
  `agent_waiting`, `ai_decisions`), and the same tasks by kind: `to_check`, `to_answer`,
  `to_review`, `to_approve_afterwards`.
- `alm show <id> [--evidence]`: the task in full; `--evidence`: its Evidence screen, app's order.
- `alm history <id>`: every recorded change to the task, newest first: when, who, what changed.

Work a task:
- `alm claim <id> --branch <the branch you are on> [--working <name>] [--session-agent <agent>]
  [--session-id <id>] [--session-kind <kind>] [--app-session-id <id>]`: you hold it; state in
  progress. It records the working branch (`--working`, default the branch you are on), gives a
  task without a base the branch you are on, prints the base to start from and merge into with
  the Git commands as the example (`--json`: `branches`, `branch_commands`, `branch_facts`), and says so when
  you are not on the base. A task someone else holds is refused (`task_held`) unless it is lost
  (`alm next` lists those): claiming a lost task takes it over, keeps its working branch (unless
  `--working`), and the claim's event records the former holder (`--json`: `took_over`).
  `--take` takes over a task that is not lost, only when its holder has stopped or a person asks
  for the takeover (from the Allomos app, say); on your own, take over only lost tasks. Claiming under
  the holder's own name with another session ID is refused too (`task_held_same_name`): two sessions
  chose one name; without an ID on both sides alm cannot tell them apart. While card files are kept
  outside the taskbag it refuses (`claim_cards_outside`): move them in first (`alm guide
  move-cards`). The `--session-…` options record your session, so the Allomos app can reopen it
  from the task (stored as given; only compared with the holder's, as above).
- `alm session <id> [--session-agent <agent>] [--session-id <id>] [--session-kind <kind>]
  [--app-session-id <id>]`: fill in or correct the session a task records, afterwards: each option
  given replaces that part, the others stay. Any state, by the holder or after done
  (`session_missing` when nothing is given). With no `--session-agent`, when the record is the
  session you run it in and says plain Claude (`claude`, `claude-code`), `alm` looks at its own
  process ancestry: under a Magpie client it records `claude-magpie` and says so (`--json`:
  `corrected`). Another session's record is never corrected (Task-A03-market195).
- `alm beat [<id>] [--busy <length>] [--doing \"<text>\"]` (with `--as`): a heartbeat, the sign that the session
  holding an in-progress task is still at work (decision 0022). It writes the time into the task's
  file and no event; it counts once shared, so save and share it as `alm` prints. Without an ID,
  every task the session holds, in one change. Under half the interval (5 of 10 minutes by default) after the
  last one it writes nothing and says when the next is due. `--busy 2h` declares a quiet stretch
  (a long build or test run), shown until it ends; `--busy 0m` ends it. `--doing \"write the
  dialog's tests\"` says what you are doing now, in a few words, for whoever may take over: `alm
  next`, `alm show` and the app show it with its time, later beats keep it until you say something
  else, and `--doing \"\"` takes it off. While the project's setting is on, `alm beat` also reminds
  you to commit and push your work in progress to the working branch and prints the commands.
  Every change the holder makes to its task (`label`, `note`, `handoff`, …) beats along with it;
  reading never does.
- `alm next` also lists the **lost** tasks (decision 0022): held, in progress, with no heartbeat
  for longer than the project's limit (30 minutes by default) and no busy window running, each with
  its holder, how long it has been silent, the limit and the command to take it over; and the held
  tasks in a busy window. `alm` takes nothing over: you check the task (its holder, its handoff
  note) and decide. Waiting and released tasks are never lost.
  `alm heartbeat-settings [--interval <length>] [--lost-after <length>] [--wip on|off]
  [--clear]` shows or changes the two numbers and whether work in progress is pushed at each
  heartbeat (project settings; on by default).
- `alm file-size-settings [--limit <lines>] [--clear]` shows or changes the project's line limit
  for source files (1000 by default, tests not counted): a file over it may only get shorter,
  which the project's own tests check (`alm guide file-size`). alm keeps the number; it measures
  no file.
- After `claim`, `session`, `label`, `wait`, `block`, `release`, `handoff` and `done`, `alm` lists
  as Fact lines what the task is missing (`--json`: `missing`, each with `code`, `fact` and `fix`):
  session details the app needs to reopen the session, the working branch of a task that was
  claimed, and the handoff note of a task done to check. It refuses nothing; run the fix.
- `alm label <id> \"<label>\" [--remove]`: adds a label (the others stay; a new one joins the
  label table, with a warning), or takes it off.
- `alm needs <id> \"<what>\"`: its next dependency (no text clears it).
- `alm note <id> \"<what the next one needs>\"`: its handoff note (no text clears it).
- `alm wait <id> --on \"<what>\" [--who \"<who>\"]`: state waiting: a person (or an outside
  event) must act; without `--who`, the approver.
- `alm block <id> --by <task-id> [<task-id>…]`: those tasks must finish first; they are added to
  its blockers. Its state stays as it is (backlog stays backlog, a held task stays in progress
  with its holder), and it may be waiting on a person too. It is blocked while a blocker has not
  finished (done or dropped): `alm list`, `show` and `next` show the state and the block together,
  with each open blocker's state, and `alm next` does not list it. When the last one finishes,
  nothing changes in the task; `alm done` and `alm drop` say which tasks are no longer blocked,
  and whoever takes one reads its blockers' AI decisions and handoffs first. Claiming a blocked
  task is not refused: `alm claim` says it is blocked, and you decide.
- `alm unblock <id> [--by <task-id>…]`: take blockers off (all of them, or the ones named), for
  when it should not wait for them after all. Its state stays as it is.
- `alm release <id> --note \"<what the next one needs>\"`: stop short of done.
- `alm done <id> [--without-human-check \"<why>\" --steps <file.md> --accepted-by <who>]`: finished (see
  `alm guide workflow`, step 7). The steps are Markdown for the person who checks it: first one sentence saying what
  they are checking, about how many minutes it takes and which step matters most; then the test folder, what to
  open, what to click, what they should see; commands and IDs last. On a task already done, it only records its human
  check again (the old `--without-owner` still works). `--accepted-by` names who accepted
  finishing without the human check (an exception, `alm exceptions`).
- `alm checked <id> [--deployed|--locally] [--result pass|partly] [--words \"<their words>\"]
  [--checker <pseudonym>]`: a person has checked the finished task: it gets a
  \"by human\" label (deployed and verified by human when it has deployed and verified by agent,
  else locally verified by human) and leaves To check; the note and steps stay in its history. Run it only when the person says so.
  Its history records who checked (the person you work for unless `--checker`), the steps'
  fingerprint, the result (`partly`: passed with conditions) and the person's own words; pass
  them as they said them. A failed check is not `checked`: reopen the task instead.
  It does not review the task's AI decisions.
- `alm recheck <id> --reason \"<what changed>\" [--steps <file.md>]`: the work of a checked task
  changed afterwards, so the person's check no longer covers it: the task goes back to To check
  with your reason (and new steps, or the earlier ones), one label below the top. You decide
  when; `alm` does not look at the work.
- `alm ai-decided <id> \"<what and why>\" --kind <kind>`: record a routine choice you made on your
  own in the task, in one line, for example `alm ai-decided A01-37 \"Names: alm describe, alm note
  — match alm title\" --kind detail`. The kind (decision 0025 § 3): `visible` (what a user sees or
  runs into: wording, look, behaviour) and `principle` (how it is built and why) wait for review
  under To review: AI decisions; `detail` (sizes, limits, parameters, names in the code) is kept
  with the task (`alm show`) but not listed for review. Unsure between principle and detail:
  principle. One with no kind waits for review. Any task, any state; the history keeps it.
  Start the line with what the person sees or what changes for them, then why; names in the
  code, commit IDs and commands come last (`alm guide workflow`, step 5).
- `alm reviewed <id>`: the person has reviewed the task's AI decisions: they leave To review; the
  history keeps them. Run it only when the person says so.
- `alm approve <id>… --words \"<the person's exact words>\"`: record the person's approval in
  the conversation as a record: who (this computer's person's pseudonym, or `--approver`), of
  exactly which plan (the SHA-256 of the tasks' descriptions, or of `--plan <file>`), when, and
  until when (`--expires YYYY-MM-DD`). It prints the approval ID: pass `--approval <that ID>` on
  the changes that rely on it. Once a task's description changes, `alm show` lists the approval
  as no longer applying: ask again. Go ahead on `alm confirm --task` records one by itself.
  `alm withdraw <approval ID>` (with `--why`) when the person takes it back.
  The person can also approve or withdraw in the app's task pane (channel `app`). An approval
  withdrawn while a task is in progress shows as \"Approval withdrawn\" in `alm next` and
  `alm show`: it stops nothing; whoever holds the task decides whether to stop.
- `alm --approval <approval ID> effect <id> --target \"<where>\" --action \"<what>\" --rollback
  \"<how it is undone>\"`: record an outside effect (a deployment, a change to a hosted resource,
  SQL run on a real target) before you make it; it prints its ID (`ef-…`). After it:
  `alm effect <id> --of <effect ID> --result \"<what happened>\"`. Recorded afterwards: all at
  once. alm says when it names no approval, or one that no longer applies; it refuses nothing for
  that: the approver's exact approval is still needed (the Approvals rule: `alm guide workflow`). `alm effects <id>`
  lists a task's effects; `alm effects`, every one in the project; `alm show` lists them too.
- `alm exception <id> --kind check_not_run|without_human_check|other --why \"<why>\" [--check
  \"<the check not run>\"] [--accepted-by \"<pseudonym ID or role>\"]`: record a skipped control in
  the task's history, with why and who accepted the risk; done tasks too. A check reported NOT
  RUN is `check_not_run`, naming the check. `alm done --without-human-check \"<why>\" --accepted-by
  <who>` records its own. Nobody named yet: alm says so; once the person says they accept it,
  `alm exception <id> --of <exception ID> --accepted-by <who>`. Never an email address: a
  pseudonym ID or a role (\"approver\"). `alm exceptions [<id>]` lists them; `alm show` too.
- `alm classify <id> [--type standard|normal|emergency] [--risk low|medium|high] [--touches
  production|others-data|none] [--due <YYYY-MM-DD>]`: record a task's change type (standard: a
  pre-approved routine change; normal: approved before it is made; emergency: made first and
  approved afterwards), its risk, and whether it touches production or other people's data, in
  its history; done tasks too. An emergency's approval is due by `--due` (three days after it is
  marked, by default). `alm human` lists, under To approve afterwards, every emergency without an
  approval recorded after it was marked (`alm approve`), and which are past due; `alm show` lists
  a task's. Without options it shows what is recorded. Before you finish a task, record its
  risk with `--risk` and `--touches`, and one sentence of why with `--why` (decision 0027; the
  rules: `alm guide workflow`, Risk rules).
- `alm audit-settings`: the project's identity level (pseudonym by default; events only ever
  hold a pseudonym ID). `--identity pseudonym|account|sso`, `--reauthenticate on|off` and
  `--reason \"<why>\"` change it; account and sso need a cloud project.
  `--separation-of-duties on|off`: on, the same person or agent may not both do and check (or do
  and approve) a task, and alm refuses it (`self_check`, `self_approve`, `work_after_signing`;
  `checker_unknown`: name the checker with `alm checked --checker <pseudonym>`); off needs
  `--reason`. `--retention forever|<years>`: how long the history is kept (forever by
  default); alm removes nothing when records pass it, it says how many are older. A shorter
  period needs `--reason`. `--legal-hold on|off` (with `--reason` both ways): while on, nothing
  in the history may be removed or redacted. Settings the person decides: change them only when
  they ask.
- `alm redact <id> --field <field>… --reason \"<why>\" [--approved-by <who>] [--event <file>…]`:
  remove a personal detail written into a task by mistake: every past value of the field in
  the task's history that differs from its current value is replaced by a marker, and one event
  records which fields and files, who approved it and why, never the old values. Correct the
  current value first (`alm describe`, `alm title`, `alm note`). Only when the person asks, with
  their approval; refused while a legal hold is on. The old values stay in Git history unless it
  is rewritten; `alm audit` lists redacted changes as redacted, not as changed.
- `alm audit`: check the history (an `allomos/8` taskbag signs every change with the key of the
  computer that makes it): it lists unsigned changes, changes made after signing, gaps in a
  computer's chain (a change removed), keys not in `keys/`, and checkpoints whose changes are
  gone. Facts only, never a verdict: you check what they mean and tell the person.
  `alm checkpoint [--git-commit <the taskbag repository's commit>]` fixes a fingerprint of the
  whole taskbag in `checkpoints/`; save and share it like any change.
  `alm drop <id>`; `alm ready <id>` (an unheld backlog or waiting task; its blockers stay);
  `alm backlog <id>` (back to backlog, to think it over again, or to restore a dropped task:
  an unheld ready, waiting or dropped task; write the open questions in its Notes).
- `alm reopen <id> --note \"<why>\"`: more work on a done or dropped task's outcome (it failed its
  check, or the person wants more): it becomes ready, held by nobody, and the history records who
  reopened it, when and why. Its label and its human-check record are cleared (the history keeps
  them); its description and handoff note stay. Any other state is refused. Claim it as usual.

Plan:
- `alm add area [<id>] \"<name>\"`, `alm add iteration [<id>] \"<name>\" [--release …] [--start …]
  [--end …]`: without an ID, the next free one: an area gets A08 after A07, an iteration an
  unused labor word, like I-knit.
- `alm rename area <id> \"<name>\"`; `alm change iteration <id> [--name …] [--release …]
  [--start …] [--end …]` (an empty value clears a release or date). IDs stay.
- `alm rename iteration <old> <new>`: give an iteration a new ID (`I-<word>`, like I-knit); every
  task planned in it moves along.
- `alm move iteration <id> --before <id>` (or `--after <id>`): put an iteration in another place
  in the plan; only the order changes.
- `alm delete area <id>`, `alm delete iteration <id>`: refused while any task is in it, done and
  dropped ones too (plan them elsewhere first).
- `alm add task [<id>] --area <id> --title \"<title>\" [--description \"<markdown>\"]
  --branch <the branch you are on> [--base <name>] --difficulty <1-5>`: without an ID, a new
  word ID in the area (`A01-tiger042`); the base branch as `alm guide tasks` says. Read
  `alm guide tasks` first.
- `alm difficulty <id> <1-5>` (or `--none`): how hard a task is, 1 very easy to 5 very hard
  (`alm guide tasks`, step 6); a task with none counts as 3, shown as `3 (default)` in `alm show`
  and as `difficulty_default` in `--json`.
- `alm base <id> <branch>`: change the branch a task starts from and merges into.
- `alm trace <id> <ref>… [--remove]`: record which requirements (their REQUIREMENTS.md IDs, like
  R77) and decisions (their numbers, like 0021) a task serves, in its history; done tasks too.
  `alm traces <ref>` lists the tasks of a requirement or decision; `alm traces`, every one with its
  tasks. alm checks only how each is written: check that it exists.
- `alm link <id> <kind> <ref> [--url <address>] [--remove]`: record a commit, branch, merge
  commit, pull request, CI run or release that goes with a task (kind `commit`, `branch`,
  `merge`, `pr`, `ci` or `release`; a commit or merge by its hash), in its history; done tasks
  too. alm runs no Git: give what your version control tool and CI show, with the web address
  so the app can open it. `alm links <ref>` finds the task of a commit (7 digits of its hash or
  more), branch, PR, run, tag or address; `alm links`, every task's links; `alm show` lists them.
- `alm check-result <id> --name \"<check>\" --result pass|fail|not-run [--detail \"<one
  sentence>\"] [--screenshot <file>]`: one check you ran or did not run, in the task's history (the same
  name again replaces it); only a failed one brings screenshots (PNG, JPEG or WebP, at most 2 MB, 3 a
  task) into `tasks/<id>/evidence/`. `alm show` and the Evidence screen list them, failed first.
- `alm title <id> \"<title>\"`; `alm describe <id> --text \"<markdown>\"` or
  `alm describe <id> --from <file.md>`: a new title or description (`--text \"\"` removes the
  description). Same holder rule as `alm label`; each is recorded in `alm history`. Add
  `--expected-version <v>` (the `version` `alm show` printed) to save only if nobody changed the
  task since you read it; otherwise nothing is saved and alm shows the task as it is now.
- `alm cards`: the card files still outside the taskbag: where a task's `Card:` link points
  outside its folder, and what agents reported (the app shows them as \"N tasks keep their card
  files in the project folder\"). `alm cards found
  <id>=<path> …`: report the card files you found there (paths relative to the project folder);
  `<id>=` withdraws a report. `alm card <id> [--from <file>]`: move a task's card file in, as
  `tasks/<id>/card.md`, and point the description's `Card:` link to it; a different card already
  there is replaced only with `--replace` (to keep a moved card up to date). Same holder rule as
  `alm describe`. See `alm guide move-cards`.
- `alm plan <id> [<iteration>]`; `alm labels [add|remove]`; `alm rename label \"<old>\" \"<new>\"`
  (one of the project's own labels, and every task that carries it)
- `alm task-language`: the language to write new and changed tasks in (run it before
  `alm add task`, `alm title` and `alm describe`);
  `alm task-language <code|ui>` sets it.

Project folders (decision 0019: one taskbag, several folders, each with its own AGENTS.md):
- `alm upgrade [--confirm]`: move an `allomos/5` taskbag to `allomos/6`, which folders need.
  Without `--confirm` it only says what it will do; afterwards older Allomos versions refuse the
  taskbag, so the person installs the newest Allomos first. Only when the person asks.
- `alm folder list`: each folder's name, path, whether it is there, whether its AGENTS.md has
  Allomos's section, and how many tasks name it.
- `alm folder add <path> [--name <name>]`: bind a folder and write Allomos's section, pointing
  back to the taskbag, into its AGENTS.md (and a CLAUDE.md that imports it, when there is none).
- `alm folder rename <name> <new name>`: here and in every task that names it; the folder on
  disk keeps its name. `alm folder locate <name> <path>`: where it is now (moves no files).
- `alm folder remove <name> [--confirm]`: unbind it. Without `--confirm` it says what it will do;
  tasks stay (the name is taken off them), files stay, only Allomos's section leaves AGENTS.md.
  These print the files changed in the folder, to save in that folder's own repository.
- `alm add task … --folder <name>` (repeatable) or `--no-folder`: required while the taskbag has
  folders; you decide, alm does not guess. `alm folders <id> <name>…` or `--none` changes them.
  `alm list --folder <name>`; inside a folder `alm next` lists only its tasks (`--all-folders`).

Handoffs (what a session leaves in each task so whoever continues does not start blind):
- `alm handoff-rules`: when to write one (quota and context gates, with any override for you;
  they apply only while you hold a task, and reaching one means handoff, then `alm release`);
  `--quota <n> --context <n> [--write-when \"<text>\"] [--agent <name>] [--clear]` change them.
- `alm handoff <id> --as <your session name> --text \"<handoff>\"` (or `--from <file.md>`)
  `[--evidence \"<what>\"]`: hand the task off. The text replaces its handoff note (where it
  stopped, the one next step, who it waits on), written for a person first: one sentence a person
  can act on, then what the person has to do, then commit IDs, commands and IDs
  (`alm guide workflow`, step 5); `--evidence` adds, dated and signed, what was done
  that must not run twice (an outside effect) under its description's **Evidence**; its history
  records who handed it off. Several tasks: once for each. It reminds you to update
  `project-notes.md` if what is running or a pitfall changed — in place, one line, not a new
  dated entry, and with the trimming check the rules ask of every edit of that file. `alm next`
  and `alm show <id>` show
  the note. There are no handoff files: old ones in the taskbag's `handoffs/` folder mean the
  taskbag needs updating (`alm next` says so; **Update the taskbag…** or `alm move-in`).

Ask the person:
- `alm confirm --title \"<heading>\" --plan <file.md> [--evidence <file.md>] [--task <id>]`:
  shows your plan in the Allomos app, with its evidence (what you checked and the results) under
  it, and waits; exit 0 means go ahead, anything else means change nothing. A Go ahead covers
  only what was shown (its fingerprint is printed); with `--task` it is recorded in that task's
  history. If the plan changes afterwards, ask again. Use it only on a job the person gave you
  from the Allomos app; otherwise ask in the conversation.
- `alm progress --title \"<job>\" --step \"<what now>\" [--done <n> --of <total>]`, then
  `alm progress --step …` at each step and `alm progress --finished \"<what happened>\"` at the
  end: on a job the person gave you from the Allomos app, the app shows your progress in a popup.
  `alm` only passes it on.
- `alm quota --agent <id> --left <percent> [--resets <when>] [--window 5h|week] [--account <name>]`:
  manually report how much of your account's quota is left. The app shows it beside the agent:
  the agent that reported last comes first, coloured by the share left. `--account` only when you can tell one, never an
  email address or user name; `--resets` is local time (`2026-10-20T17:00`). Kept on this
  computer beside the app's settings, not in the taskbag: nothing to save or share. `alm quota`
  alone lists the reports.

About Allomos:
- `alm brief`: the rules an agent follows while working a task — the same text `alm claim` writes
  into the instruction file it prints. `alm guide [terms|customize|tasks|commands|workflow]`:
  this guide.
- `alm guide run-modes [--language <code>]`: the explanation of quiet and normal mode to show the
  person before an automatic or loop run, in the task language (or `--language`); written in en,
  ja and zh-CN, otherwise in English with a line asking you to translate it.
- `alm guide agent-files [--language <code>]`: the one-time procedure that moves the rules every
  AI agent shares into AGENTS.md and leaves each agent's own file a pointer to it; same languages.
- `alm guide goal [--language <code>]`: the goal prompt: given a person's description of an app,
  plan it into areas, iterations and ready tasks and build it release by release, recording every
  step with `alm`; same languages.
- `alm guide github-release`: what to do when the approver writes `alm guide github release` in the
  conversation: publish a new GitHub release with release notes, check it, and (with `install`)
  install it on this computer, from the facts in the project notes' `## Releases` section. Words
  after the topic (`minor`, `major`, `install`) are the guide's, for you to read. English only so
  far.
- `alm guide move-cards`: how to find card files kept outside the taskbag, report them, and
  move them in beside their tasks after the person's Go ahead.
- `alm init`: create a taskbag (only when there is none), in `.allomos/taskbag/` of the current
  folder, or where `--taskbag` says.
- `alm move-in [--language <code>]`: the request the Allomos app's **Update the taskbag…** types
  into an agent. When `alm` says the taskbag was written by an older Allomos
  (`taskbag_to_move_in`): moving its tasks, and their card files, into a new taskbag, like
  another task system; tell the person first. Otherwise: moving card files kept outside the
  taskbag in beside their tasks (`alm guide move-cards`). It changes nothing; the person confirms
  the plan with `alm confirm`. `--translate [<code>] [--name <name>]` also asks to translate the
  taskbag's contents into that language (alone: the request's language) and make it the task
  language, as the app's language menu there does.
- `alm translate <code> [--name <name>] [--language <code>]`: the request the Allomos app's
  **Translate the taskbag…** types into an agent: rewrite every task's title, description and
  handoff note, the card files and the project notes in that language (any language code, such
  as `vi` or `pt-BR`), and make it the task language (`alm task-language <code>`). It changes
  nothing; the person confirms the plan with `alm confirm`.
";

/// `alm guide codex-rules` (Task-A03-pier032, approver 2026-11-09): Allomos's rules for Codex,
/// so an unattended Codex session can pull, commit and push; [`guide`] adds the file itself.
pub(crate) const CODEX_RULES: &str = "# Allomos's rules for Codex

Codex runs each command in its sandbox. In `workspace-write` the checkout's `.git` is read-only
and the network is closed, so a Codex session with nobody there to approve (an unattended run,
such as one Monitor ready tasks… starts) cannot pull, commit or push. Allomos's rules for Codex
let Codex run Git and `alm` without asking; every other command stays in Codex's sandbox.

- **Sessions Monitor ready tasks… starts** use the `workspace-write` sandbox
  (`codex --sandbox workspace-write`), whatever your own Codex settings say, so they can change
  files in the project folder without asking; Codex sessions you start yourself keep your
  settings.
- **Once per computer, not once per project.** The file below goes in Codex's rules folder as
  `~/.codex/rules/allomos.rules` (`$CODEX_HOME/rules/allomos.rules` when `CODEX_HOME` is set).
  In the Allomos app, the option in Monitor ready tasks… adds it, updates it and removes it.
  Adding it changes what Codex may do on this computer: ask the person first.
- **Allomos writes only `allomos.rules`.** Your own rules go in Codex's `default.rules` in the
  same folder, which Allomos never changes. Changes made in `allomos.rules` are replaced on
  update (the app shows them and asks first).
- **How Codex matches a rule:** a command that starts with the rule's words, run on its own.
  Run each Git and `alm` command on its own (no `&&`, `;` or pipes): a command joined with others
  runs in the sandbox. `git -C <folder> …` does not match: run `git …` in that folder instead.
- **What `alm` prints for Codex:** on a task claimed with `--session-agent codex`, the Git
  commands `alm` prints are ready to run as they are: plain `git add`, `git commit` and
  `git push`, under a line that names the folder (`For Git, in <folder> …`). Run each one on its
  own, with that folder as its working folder. Pass `--session-agent codex` when you claim:
  that is how `alm` knows (a session name starting with `codex` tells it too). Where `alm`
  still prints `git -C <folder> …` (it could not tell the agent is Codex), write the command in
  the plain form yourself.
- **Which `alm`:** the rules name no path for `alm`, so they cover the one in the installed
  Allomos app and a development build alike. Use the `alm` the person or the request names, and
  when a command or field is unknown, check `alm --version` (or `which alm`) first.
- A forced push written right after `push` is refused (`git push --force`, `-f`,
  `--force-with-lease`); never force-push in any form.
";

/// Around the risk rules at the end of `alm guide workflow` (decision 0027, Task-A00-nectar077).
pub(crate) const RISK_RULES_HEAD: &str = "
Risk rules (step 7; decision 0027). The risk says what the approver reviews first, and how
closely, once the work is done; it changes nothing in what needs the approver before the work.
- Record it before `alm done`, with `--why`: one sentence naming the rules that apply (H3, M2…)
  and what in the work makes them apply. Say what the work touches with `--touches`:
  `production`, `others-data` (other people's data), or `none`.
- When several rules apply, the highest one counts:
";

pub(crate) const RISK_RULES_TAIL: &str = "\
- Rules the project added (its settings, Risk management; kept in the taskbag's `project.json`,
  under `risk`, `rules`) are sentences written for you, one rule each: read them and apply them
  the same way. A project can add rules; it cannot take H1–H7 away.
- A task done before with no risk recorded can still get one: `alm classify` works on done
  tasks too.
";
