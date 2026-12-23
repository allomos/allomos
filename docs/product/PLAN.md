# Allomos — plan

> Status: **draft, first written 2026-09-27, last revised 2026-12-23.** What is not built yet is marked **not built**. Full records: [decisions/](../decisions/README.md); requirements: [REQUIREMENTS.md](./REQUIREMENTS.md); discussions: [all records](../README.md#discussions). Allomos is developed by AI agents following [AGENTS.md](../../AGENTS.md).

## 1. Problem

**What Allomos is (approver, 2026-11-12, [0024](../decisions/0024-positioning-switching-not-tied-to-any-agent.md), replacing [0014](../decisions/0014-main-purpose-and-three-sets.md)):** switching that is **not tied to any one agent**, plus **approvals people can read and give on the go**. Whichever agent or account you use, the tasks, progress and handoffs are kept in your own git; when one stops, another carries on and nothing is lost; you can always understand what happened and approve it with a tap. Fully automatic assigning and handing on ([0023](../decisions/0023-full-automatic-agent-orchestration.md)) is the engine underneath, not the selling point; progress management is kept as views, and AI skills stays as in 0014. It is for small teams of 2 to 5 people and solo developers, each running several agents and accounts. The problems below are the costs of working without it.

**Why it was started (2026-09-27).** Work was carried out by several AI coding sessions in parallel worktrees, plus the owner and teammates, and its state lived in hand-maintained markdown (reference: the Joyns SSR migration `TASK_BOARD.md` + `workstreams/` card files). That approach had these costs:

1. **Status is duplicated** across the card file, card index, Now, Timeline gantt, recently-finished table and area table — agents must keep six copies in sync, and they drift.
2. **Status is prose.** Labels such as "locally verified; owner verified, Done (test Worker not redeployed)" cannot be counted, filtered or charted.
3. **The owner is the bottleneck but has no queue.** Most open cards wait on an owner check or an exact approval; that is scattered across "Next dependency" cells.
4. **Claiming is manual.** Sessions claim cards by committing to a registry and resolving merge conflicts.
5. **No forecast.** Estimates exist only per workstream in person-weeks and are not tied to cards; the full scope (roadmap cards) is not on the board; nothing answers "when will we finish?"
6. **Expensive context.** Agents read tens to hundreds of KB of markdown to resume.
7. **No collaboration.** Teammates cannot see or update anything outside the repo.

## 2. Goals

The goals serve the three layers of [D24](../decisions/0024-positioning-switching-not-tied-to-any-agent.md): **not tied to any one agent** (switching, one record and shared quota across vendors, local first), **approvals people can read and give on the go** (readable handoffs, evidence and AI decisions, review, approving away from the computer), and the **engine** (fully automatic assigning and handing on). Progress views (lists, charts, burndown) are kept, behind them. AI skills stays as in D14.

- See every task's **state and progress**, **grouped by area** or iteration, as **lists** and **charts** (charts not built).
- A **burndown chart** with an **estimated finish date**, a range, not a single guess (not built).
- **A free local app** ([D12](../decisions/0012-free-local-app-paid-cloud.md)): developers and team leaders can use the desktop app on their own computer free of charge, with no account; paying is optional and only for cloud features.
- **Purely local projects**: project and task information stays on the user’s machine; no sign-in or hosted service is required for tracking.
- **Optional cloud projects**: users choose cloud storage and collaboration; teammates sign in, see live updates, and act on tasks (not built).
- **Agents are first-class users**: sessions of any agent (Claude Code, Codex, Google Antigravity, Grok and others) claim, update and release tasks through the `alm` CLI, cheaply, with one holder per task (R12).
- **A desktop app as the hub**, with the full feature set. A web page, on a phone or in another computer's browser, connects to the running desktop app to view and change tasks; today on the same network, later from elsewhere ([D9](../decisions/0009-desktop-hub-with-web-and-mobile-companions.md), R69–R71).
- **Interfaces for people and agents**, with desktop/mobile human use and browser/human CLI considered in the design. Shared structure and platform patterns are documented in [INTERFACES.md](./INTERFACES.md) (R60–R68).
- One queue of what needs a person (the **For You** window, `alm human`, [D28](../decisions/0028-one-queue-for-what-needs-a-person.md)), readable enough to approve on the go; approving from a phone, away from the computer, is not built ([D24](../decisions/0024-positioning-switching-not-tied-to-any-agent.md)).
- **Build a new app…:** a person describes the app they want; an agent plans it into areas, iterations and tasks with `alm` and builds it (Task A03-25). A separate generated-file import (R50–R55) was dropped 2026-10-20.
- **Start a task in a chosen AI agent** from the app, and **jump into** an already-started task's agent session ([D5](../decisions/0005-start-and-open-agent-sessions.md)).
- **Orchestrate agents fully automatically** (approver, 2026-11-12, [D23](../decisions/0023-full-automatic-agent-orchestration.md)): Allomos may schedule ready tasks, assign them to agents and accounts, chain sessions one after another and switch agent or account when quota runs out; people mainly review the results. Outside effects and releases still need the approver's approval. **Monitor ready tasks** is the first step: it gives ready tasks to the chosen agents and accounts, and goes on after quota returns. The full scheduler, chaining, budgets and an emergency stop are not built.

## 3. Non-goals (for now)

- Replacing git, PRs or CI. Allomos links to them.
- Storing secrets, credentials or full logs. A task keeps each check's result and at most three screenshots of failures ([D29](../decisions/0029-all-evidence-on-one-screen.md)); other evidence is linked.
- Full project-management features (budgets, time sheets, resource leveling).
- Several Allomos projects inside one code repository ([D10](../decisions/0010-project-data-folder.md)); special handling for synced folders, network drives or removable disks.

## 4. Decisions

Every decision, with its status, is in [decisions/](../decisions/README.md). The ones that shape this plan most:

- **What Allomos is:** [D24](../decisions/0024-positioning-switching-not-tied-to-any-agent.md), with fully automatic orchestration as its engine ([D23](../decisions/0023-full-automatic-agent-orchestration.md)).
- **Where the data lives:** readable text files tracked by Git, in `.allomos/taskbag/` ([D7](../decisions/0007-git-like-project-sync.md), [D10](../decisions/0010-project-data-folder.md)); `alm` and the app never commit or push ([D17](../decisions/0017-agents-run-git-not-alm.md)).
- **How it is built:** our own ([D8](../decisions/0008-build-our-own.md)), a Tauri 2 desktop hub with web companions ([D9](../decisions/0009-desktop-hub-with-web-and-mobile-companions.md), [D11](../decisions/0011-desktop-framework-and-shared-code.md)).
- **What it costs:** the local app is free and open source under MIT; only cloud features will be paid ([D12](../decisions/0012-free-local-app-paid-cloud.md)).
- **What a person sees and approves:** [D25](../decisions/0025-records-shown-by-task-state.md) to [D30](../decisions/0030-approve-many-or-return-with-reason.md).

## 5. Data model

The fields and their rules are in [FILE-FORMAT.md](./FILE-FORMAT.md), the contract; this is only the outline.

- **Project**: name, label table, project folders, and the project's settings (handoff, heartbeat, risk, audit and so on).
- **Area**: *what* part of the product a task belongs to. Every task has exactly one.
- **Iteration**: *when* a task is planned; optional, with an optional release (R89).
- **Task**: one outcome, with a state (`backlog`, `ready`, `in_progress`, `waiting`, `done`, `dropped`), any number of labels, one holder at most, the holder's session, what it waits on, its blockers (blocked is worked out from them, [D26](../decisions/0026-blocked-is-computed-not-a-state.md)), a difficulty and a handoff note.
- **Event**: one signed, append-only record per change: who, what, when ([D21](../decisions/0021-audit-trail.md)). Approvals, AI decisions, risk, check results, outside effects and exceptions are recorded here. Charts and the timeline will be computed from events.
- **Not built:** members, roles and invitations of cloud projects ([D4](../decisions/0004-team-accounts-and-roles.md)); task sizes for the burndown ([D2](../decisions/0002-burndown-counts-plus-sizes.md)).

## 6. Views

**Built:**

1. **Task list**: grouped by area or by iteration, with search, filters and sorting.
2. **Task pane** beside the list: fields, description, links and history; editing and creating tasks.
3. **For You**: one queue of what needs a person, in order, with approving several at once ([D28](../decisions/0028-one-queue-for-what-needs-a-person.md), [D30](../decisions/0030-approve-many-or-return-with-reason.md)).
4. **Evidence**: everything needed to review one task on one screen ([D29](../decisions/0029-all-evidence-on-one-screen.md)).
5. **Agents**: start a task in an agent, reopen its session, take a task over, see each account's quota, and the monitors that are running ([D5](../decisions/0005-start-and-open-agent-sessions.md), [D22](../decisions/0022-task-heartbeat-and-takeover.md)).
6. **Build a new app…**: from a description to a planned and built project. The older generated-file import was dropped ([AI-GENERATED-PROJECTS.md](./AI-GENERATED-PROJECTS.md)).

**Not built:** progress charts (per-area bars, state distribution, throughput), burndown and forecast (§ 7), a timeline, and a board with columns by state.

The same interface runs in the desktop window and, for a paired phone or browser on the same network, as a web page. What people and agents each need from an interface is in [INTERFACES.md](./INTERFACES.md).

## 7. Burndown and forecast

**Not built** (task `A02-01`). The design:

- **Lines:** remaining tasks and total scope over time (scope growth is visible, not hidden); the size-weighted variant when sizes exist.
- **Forecast by throughput:** sample the tasks finished per week over the last N weeks (default 4–6) and run a Monte Carlo simulation of the remaining count → finish dates at **50% / 85%** confidence, drawn as a cone.
  - **Wording on screen:** always show the chance with the date, for example "50% chance of finishing by 12 Nov" and "85% chance by 26 Nov" (Chinese: "有五成把握在 11 月 12 日前完成"). Never show a bare "50%": readers took it for team efficiency (owner question, 2026-10-04).
- **Forecast by estimate** (secondary): remaining size ÷ capacity, with remaining percentage by state (as in Glidelines: to do 100%, in progress 50%, waiting 20%).
- **Missing history:** for imported tasks without completion dates, reuse Glidelines' reconstructed-band approach instead of inventing dates.
- Optional target date line and "on track / at risk" indicator.

## 8. Architecture

### At a glance

```mermaid
flowchart TD
    UI["Shared web interface · apps/web<br/>TypeScript + React"]
    UI --> DW["Desktop window<br/>Tauri · macOS + Windows"]
    UI --> BC["Companion page<br/>phone or browser, same network"]
    DW -- "Tauri commands" --> APP
    BC -- "HTTPS, paired" --> APP
    APP["Allomos desktop app (Rust)"] --> RULES
    CLI["allomos / alm command (Rust)"] --> RULES
    MON["Monitor ready tasks (Rust)<br/>its own process"] --> RULES
    RULES["Shared rules · core + store<br/>check, lock, write, record the event"] --> TB[("Taskbag .allomos/taskbag/<br/>text files tracked by Git")]
    APP -- "starts and reopens" --> AG["AI agents"]
    MON -- "starts" --> AG
    AG -- "run alm, then commit and push" --> CLI
    TB -. "not built" .-> CLOUD["Cloud copy · optional, paid"]
```

- **One set of rules.** The app, `alm` and the monitor use the same Rust rules. Each writes the taskbag itself, one at a time, under a file lock; no program has to be running for another to work.
- **One interface.** It only displays results and sends requests: through Tauri in the desktop window, over HTTPS from a companion. A companion never writes the taskbag; the desktop app checks its request, applies it and records who made it (R77).
- **Git belongs to the agents.** `alm` and the app never commit, push or merge: `alm` prints the commands and the agent runs them ([D17](../decisions/0017-agents-run-git-not-alm.md)). The one exception is the optional automatic heartbeat, a hook in the agent's own session that shares only the heartbeat. The app only reads Git, for the evidence screen and when a task is taken over.

### Parts

- `crates/core`: the project rules: model, validation, events, approvals, risk. No disk, network or interface code.
- `crates/store`: reads and writes taskbags, takes the lock.
- `crates/guides`: what `alm guide` tells agents, prompt templates and the rules for Codex.
- `crates/monitor`: the loop that gives ready tasks to agents, shared by the app and `alm monitor`.
- `crates/cli`: the `allomos` / `alm` command.
- `apps/desktop`: the Tauri 2 app for macOS and Windows, released together, unsigned until v1.0; also serves the companion page.
- `apps/web`: the interface, TypeScript + React + Vite.

The rules for this code are in [CODING_RULES.md](../workflow/CODING_RULES.md).

### Cloud: planned, not built

- **What it is:** a hosted copy of a project's Git-tracked files that requires sign-in, with permission checks on the server ([D6](../decisions/0006-local-and-cloud-projects.md), [D7](../decisions/0007-git-like-project-sync.md)). Local projects never depend on it.
- **Backend (proposed):** Supabase for sign-in, permissions per project and role, and live updates. Cloud agents use tokens limited to one project.
- **Transfer and sync:** moving a project to the cloud, offline edits and two-way sync remain open; do not assume automatic uploads.
- **Hosting:** to decide (Vercel or Cloudflare).

## 9. Roadmap — releases

**This section keeps the direction only.** What is being worked on now, what is finished and what comes next live in the taskbag: `alm list --by iteration`. When the two differ, the taskbag is right.

**Every release is a usable product** (owner, 2026-10-04): an installable desktop app for macOS and Windows, unsigned until v1.0, that someone can use for real work and that the next release extends. Each adds one visible capability, built as thin end-to-end slices: interface → Rust rules → files in the taskbag. No release is "only a library" or "only a backend". Every release follows R60: one shared set of rules and commands serves people and agents alike.

### What the releases are for

The numbers are the original ones (2026-10-04), which older documents and decisions refer to. They are names, not the order: iterations were added and reordered since, and the taskbag has the current order.

| # | Capability | What it lets people do | Requirements |
|---|---|---|---|
| 1 | macOS local tracker | See a project's tasks on a Mac, while agents update them from the terminal with `alm` | R1, R2, R7 (events), R10, R11 (CLI), R12 (local), R13, R14, R25, R40–R41, R62 (human CLI), R69, R72–R75, R82, R86–R89, R91 |
| 2 | macOS + Windows | The same on Windows, and create and edit tasks in the app | R1–R2 (editing in the app), R81, R85, R89 (iterations) |
| 3 | MCP for agents | **Deferred** (approver, 2026-10-24, [D18](../decisions/0018-mcp-deferred-agents-use-alm.md)): agents use `alm` | R11 (MCP) |
| 4 | Companions at home | Use Allomos from a phone or another computer on the same network, changing tasks as in the desktop app | R62 (browser), R67–R68, R70–R71, R77, R79–R80, R83–R84 |
| 5 | Companions anywhere | Use the same companion page away from home | R78 |
| 6 | Progress view | See how far each area has got, and what is waiting on them | R3, R24 (local), R89–R90 |
| 7 | Burndown and forecast | See when the project will likely finish | R4–R6 |
| 8 | Git in the app | Share task changes without leaving Allomos; since [D17](../decisions/0017-agents-run-git-not-alm.md) `alm` and the app do not run Git themselves | R76 |
| 9 | Import the SSR board | Track the SSR migration in Allomos; the import task (`A05-01`) was dropped | R15 |
| 10 | Start and open agents | Start a task in an AI agent from Allomos and jump back into its session | R30–R33, R66 |
| 11 | New projects in minutes | **Dropped** (owner, 2026-10-20): **Build a new app…** is enough | R50–R55 |
| 12 | Timeline and export | See a timeline, and share a Markdown report | R8 |
| 13 | Cloud copy | Keep a project in the cloud and work on it from two computers | R42–R43, R92 (first paid features) |
| 14 | Team | Work on one project together online | R12 (cloud), R20–R23 |
| 15 | Public release (v1.0) | Download and install a signed Allomos that updates itself | R61, R85 (signing) |

### How we know a planned capability is usable

- **Companions anywhere:** a phone away from home approves a waiting item; the desktop applies and records it.
- **Progress view:** progress bars, state chart and throughput match a known test project; "waiting on me" lists exactly the owner's items.
- **Burndown and forecast:** the burndown and the finish-date range show for Allomos's own project; the calculations are checked with fixed test data.
- **Timeline and export:** the timeline and the Markdown export match the project's events.
- **Cloud copy:** a project published from one computer is cloned on another; changes push and pull both ways.
- **Team:** a teammate invited by email signs in and edits; conflicting edits are merged, or the user is asked.
- **Public release:** signed installers install without warnings; the app updates itself from one version to the next on both systems.

### Setting up a project's taskbag

- An agent runs `alm init` in a repository (like `git init`), which creates an empty taskbag, then adds areas and tasks one by one with `alm`. The desktop app can also create it.
- **Build a new app…** (Task A03-25): from a description, an agent plans the whole project into areas, iterations and tasks with `alm` and builds it.
- The taskbag is always `.allomos/taskbag/` at the root of the folder the user picks, also when that folder is empty ([0015](../decisions/0015-product-name-allomos.md), R72, R87).

### Rules for the roadmap

- **The order may change after each release**, based on what using it teaches. Reordering is the owner's decision.
- **No dates.** The roadmap shows order and outcomes, not deadlines. Forecasts come from Allomos itself once the burndown exists.
- **Each release reserves room for fixing and tidying**: about a fifth of its work goes to the problems found in the previous release.
- **Allomos is its own first real project** (owner, 2026-10-04): its tasks live in its own taskbag, and that is the first real test of every release.
- **Dependencies to watch:**
  - A hosted relay for companions, and any hosted resource for the cloud copy, need the owner's approval before they are set up; the cloud copy also needs the hosting choice (§ 8).
  - The public release needs the code-signing purchase.
  - Free users must cost (almost) nothing ([D12](../decisions/0012-free-local-app-paid-cloud.md)): companions use the user's own account or a free tier.

## 10. Open questions

Each is kept where it will be decided:

- Role details, sign-in method, agent tokens and membership: [0004 § Open points](../decisions/0004-team-accounts-and-roles.md#open-points).
- Starting agent sessions: [0005 § Open questions for the owner](../decisions/0005-start-and-open-agent-sessions.md#open-questions-for-the-owner) and its *Local projects* section.
- Moving projects between local and cloud, and syncing: [0006 § Design questions still open](../decisions/0006-local-and-cloud-projects.md#design-questions-still-open).
- Cloud hosting (Vercel or Cloudflare): § 8, *Hosting*.

## 11. References

[REFERENCES.md](../REFERENCES.md) — the SSR migration board and Glidelines, with the files that matter.

Competitor evidence: [investigation and feature comparison](../research/competitor-investigation.md) (researched 2026-09-30; local/cloud requirement added 2026-10-01). Recommendations are hypotheses, not decisions.

Interface evidence: [human and AI-agent investigation](../research/interface-patterns.md) (2026-10-03), covering desktop, mobile, browser, human CLI, MCP/tool design and optional embedded agent-host UI. Public-source research only; no hands-on competitor testing.
