# Glossary

Plain meanings of the words used in Allomos's documents and product.

| Term | Meaning |
|---|---|
| **Agent** | An AI coding assistant working on tasks, for example Claude Code, Codex or Google Antigravity. In Allomos also a project member type that acts through a token and cannot approve. |
| **Session** | One running conversation of an agent, usually in its own git worktree and branch (e.g. `claude/w01-core-model-3f2a`). |
| **Worktree** | A separate working folder of the same git repository, checked out on its own branch, so several sessions can work at once without disturbing each other. |
| **Card / task** | One unit of work with one observable outcome. In this repo a card is a task in Allomos's taskbag, with its full detail in the task's description and, for older tasks, a card file beside it in the taskbag (`tasks/<id>/card.md`; until 2026-10-17 in `docs/tasks/`); in the product it is a task record. |
| **Area** | *What* part of the product a task belongs to, named after what users can do (Allomos's own: A00 Planning … A07 Platform & release; `alm list`). Each task has exactly one area. Formerly "workstream" — the SSR project's word, which Allomos maps to area. Other tools say epic, component or track. Renameable per project (R90). |
| **State** | Where a task is in its life: backlog, ready, in progress, waiting, done, dropped. Blocked is not a state: a task is blocked while one of its blockers (other tasks that must finish first) has not finished, and it keeps its own state meanwhile ([0026](decisions/0026-blocked-is-computed-not-a-state.md)). |
| **Label** | A plain tag on a task that says what is *proven*. A task can have several, with no order between them. Five are built in: locally / deployed and verified by agent, locally / deployed and verified by human, and AI decisions to review; a project can add its own ([0020](./decisions/0020-built-in-labels-and-label-table.md)). The only allowed progress claim. |
| **AI decision** | A routine choice an agent made on its own inside a task (a name, a layout, a small detail with an obvious default), recorded with `alm ai-decided` in the task's history. Until the approver reviews it (`alm reviewed`, the app's **Reviewed** button) the task shows **AI decided** and `alm human` lists it under **To review: AI decisions** (A03-19). zh-CN AI 已决定 / 待审阅, ja AI が決定 / レビュー待ち. |
| **Human check** | A person trying a finished task by hand; the task then has a "by human" label (locally or deployed and verified by human). A task finished without one is **to check** ("Not human-checked") until someone marks it checked. zh-CN 人工检查, ja 人による確認. |
| **Approver** | The person who decides and approves: cards, plans, external operations. For Allomos itself, will.w.hui; in cloud projects later, the approving role. Formerly "owner". zh-CN 审批人, ja 承認者. |
| **Claim** | A session or person taking a task, so no one else works on it at the same time. |
| **Waiting on** | What a waiting task needs from a person (the approver unless `who` names someone) or an outside event. Another task that must finish first is a blocker; a task can wait on a person and be blocked at once. |
| **Next dependency** | The single thing that must happen before a task can reach its next label. |
| **Approval** | The approver's explicit yes to one exact external operation (e.g. deploy to a named target). Approving a card covers only its local work. |
| **External operation** | Anything with an effect outside this machine's working copy: hosted databases, deployments, secrets, email, creating repositories, pushing to a new remote. |
| **Event** | An append-only record of one change (who, what, when). Burndown and timelines are computed from events. |
| **Burndown** | A chart of work remaining (and total scope) over time; where the line is heading suggests when work will finish. |
| **Throughput** | How many tasks were finished per week. |
| **Monte Carlo forecast** | Repeating a simulated future many times, drawing weekly throughput from past weeks, to get a range of likely finish dates (e.g. 50% and 85% confidence). |
| **Runner** | A small Allomos program on a person's machine that can start and reopen agent sessions when asked from the app. |
| **Handoff** | The short note a session leaves so whoever continues, an agent or a person, can: in plain words what was done and what is next, then restart details (checkout, uncommitted work, what is running). It is kept in the task itself, written with `alm handoff` ([FILE-FORMAT](./product/FILE-FORMAT.md#handoffs-allomos2-in-the-task-since-a03-polar770)). What every session must know is in the taskbag's `project-notes.md`. |
| **Owner** | will.w.hui — decides, approves, and verifies finished work. Also the top project role in the product. |
| **Glidelines** | The owner's earlier Gantt dashboard app (`glidepace-vibe-cc`), with a task-file format and burndown code. Allomos is a separate product that learns from its ideas ([0003](./decisions/0003-relationship-to-glidelines.md)). |
| **SSR board** | The owner's Joyns SSR migration task board — the real multi-agent project that motivated Allomos. |
| **Local project** | A project stored only on the user's machine, used without signing in ([0006](./decisions/0006-local-and-cloud-projects.md)). |
| **Cloud project** | A project stored on a hosted service, which needs sign-in; used for team collaboration. |
| **Desktop hub** | The Allomos desktop app: it has every feature, stores local projects, and serves the companions ([0009](./decisions/0009-desktop-hub-with-web-and-mobile-companions.md)). |
| **Companion** | The web or mobile app that connects to a running desktop hub to view its projects, including progress and status. |
| **Pairing** | Allowing a specific phone or browser to connect to your desktop hub: the companion gives an email and alias, the desktop user approves, and a long code sent by email grants access. |
| **CLI** | Command-line interface: commands typed in a terminal, used by people, scripts and agents. Allomos's is the **`allomos`** command, short alias **`alm`** (R88); for example `alm init` sets up a taskbag. |
| **MCP** | Model Context Protocol: a standard way for AI agents to discover and call a program's tools. |
| **Command / query** | A *command* asks to change something; a *query* only reads. All interfaces use the same commands and queries. |
| **Revision** | A version number of a task. An update says which revision it was based on, so stale edits are caught instead of silently overwriting newer ones. |
| **Idempotent** | Safe to repeat: sending the same request twice has the same effect as sending it once. |
| **Push / pull / merge** | Git words: send your changes to a shared copy, fetch others' changes, and combine two sets of changes ([0007](./decisions/0007-git-like-project-sync.md)). |
| **Three-way merge** | Combining two edited versions by comparing both with the version they started from. |
| **Fork** | Copying another project's code to build on it. Ruled out for Allomos by [0008](./decisions/0008-build-our-own.md). |
| **OPFS** | Origin private file system: browser storage that belongs to one website, is hidden from the user's folders, and is lost when site data is cleared. |
| **Taskbag** | Our name for the folder that holds one project's tasks and history (R87): a bag carried on the shoulder, moved to the other shoulder (换肩) when one agent or person hands the project to the next. Chinese **任务包**, Japanese **タスクバッグ**. The user picks a folder ([0010](./decisions/0010-project-data-folder.md)); the taskbag always goes in `.allomos/taskbag/` inside it, created by the app or `alm init`. Formerly "task box" (until 2026-10-06) and "seabag" in `.fliphopper/seabag/` (until 2026-10-10, [0015](./decisions/0015-product-name-allomos.md)); an AI agent moves an old one in like any other task system. |
| **Electron / Tauri / Electrobun / Wails** | Frameworks for building desktop apps from a web interface. Their native sides are TypeScript (Electron, Electrobun), Rust (Tauri) or Go (Wails). See [0011](./decisions/0011-desktop-framework-and-shared-code.md). |
| **Code signing** | A digital signature that lets macOS and Windows confirm who published an app, so it installs without security warnings. Usually paid. |
| **Iteration** | *When* work is planned: one round of building that ends in a usable release. A task has one area and is planned into at most one iteration (R89). Other tools call this a sprint, cycle, milestone or release. Allomos's own: `alm list --by iteration`; older documents use the original numbers 1–15 ([PLAN § 9](./product/PLAN.md#9-roadmap--releases)). |
