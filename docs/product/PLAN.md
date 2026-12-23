# Allomos — plan

> Status: **draft, first written 2026-09-27, last revised 2026-12-23.** Decisions marked *proposed* are recommendations awaiting the owner's confirmation. Full records: [decisions/](../decisions/README.md); requirements: [REQUIREMENTS.md](./REQUIREMENTS.md); discussions: [all records](../README.md#discussions). Allomos is developed by AI agents following [AGENTS.md](../../AGENTS.md).

## 1. Problem

**What Allomos is (approver, 2026-11-12, [0024](../decisions/0024-positioning-switching-not-tied-to-any-agent.md), replacing [0014](../decisions/0014-main-purpose-and-three-sets.md)):** switching that is **not tied to any one agent**, plus **approvals people can read and give on the go**. Whichever agent or account you use, the tasks, progress and handoffs are kept in your own git; when one stops, another carries on and nothing is lost; you can always understand what happened and approve it with a tap. Fully automatic assigning and handing on ([0023](../decisions/0023-full-automatic-agent-orchestration.md)) is the engine underneath, not the selling point; progress management is kept as views, and AI skills stays as in 0014. It is for small teams of 2 to 5 people and solo developers, each running several agents and accounts. The problems below are the costs of working this way today.

Work is carried out by several AI coding sessions (Claude Code, Codex) in parallel worktrees, plus the owner and teammates. Today the state of that work lives in hand-maintained markdown (reference: the Joyns SSR migration `TASK_BOARD.md` + `workstreams/` card files). That approach has these costs:

1. **Status is duplicated** across the card file, card index, Now, Timeline gantt, recently-finished table and area table — agents must keep six copies in sync, and they drift.
2. **Status is prose.** Labels such as "locally verified; owner verified, Done (test Worker not redeployed)" cannot be counted, filtered or charted.
3. **The owner is the bottleneck but has no queue.** Most open cards wait on an owner check or an exact approval; that is scattered across "Next dependency" cells.
4. **Claiming is manual.** Sessions claim cards by committing to a registry and resolving merge conflicts.
5. **No forecast.** Estimates exist only per workstream in person-weeks and are not tied to cards; the full scope (roadmap cards) is not on the board; nothing answers "when will we finish?"
6. **Expensive context.** Agents read tens to hundreds of KB of markdown to resume.
7. **No collaboration.** Teammates cannot see or update anything outside the repo.

## 2. Goals

The goals serve the three layers of [D24](../decisions/0024-positioning-switching-not-tied-to-any-agent.md): **not tied to any one agent** (switching, one record and shared quota across vendors, local first), **approvals people can read and give on the go** (readable handoffs, evidence and AI decisions, review, approving away from the computer), and the **engine** (fully automatic assigning and handing on). Progress views (lists, charts, burndown) are kept, behind them. AI skills stays as in D14.

- See every task's **state and progress**, **grouped by area**, as **lists and charts**.
- A **burndown chart** with an **estimated finish date** (a range, not a single guess).
- **A free local app** ([D12](../decisions/0012-free-local-app-paid-cloud.md)): developers and team leaders can use the desktop app on their own computer free of charge, with no account; paying is optional and only for cloud features.
- **Purely local projects**: project and task information stays on the user’s machine; no sign-in or hosted service is required for tracking.
- **Optional cloud projects**: users choose cloud storage and collaboration; teammates sign in, see live updates, and act on tasks.
- **Agents are first-class users**: Claude and Codex sessions claim, update and release tasks through the `alm` CLI, cheaply, with one holder per task (R12).
- **A desktop app as the hub**, with the full feature set. Web and mobile companion apps connect to the running desktop app to view projects, including progress and status ([D9](../decisions/0009-desktop-hub-with-web-and-mobile-companions.md), R69–R71).
- **Interfaces for people and agents**, with desktop/mobile human use and browser/human CLI considered in the design. Shared structure and platform patterns are documented in [INTERFACES.md](./INTERFACES.md) (R60–R68; detailed design proposed).
- A **"waiting on me"** inbox for checks and approvals owed by a person, readable enough to approve on the go: from the web or phone companion, away from the computer ([D24](../decisions/0024-positioning-switching-not-tied-to-any-agent.md)).
- **Import** the existing SSR migration board as the first real dataset.
- **Build a new app…:** a person describes the app they want; an agent plans it into areas, iterations and tasks with `alm` and builds it (Task A03-25). A separate generated-file import (R50–R55) was dropped 2026-10-20.
- **Start a task in a chosen AI agent** (Claude Code, Codex) from the app, and **jump into** an already-started task's agent session ([D5](../decisions/0005-start-and-open-agent-sessions.md)).
- **Orchestrate agents fully automatically** (approver, 2026-11-12, [D23](../decisions/0023-full-automatic-agent-orchestration.md)): Allomos may schedule ready tasks, assign them to agents and accounts, chain sessions one after another and switch agent or account when quota runs out; people mainly review the results. Outside effects and releases still need the approver's approval. *Watch ready tasks* (A03-moth285, A03-fruit467) is the first step.

## 3. Non-goals (for now)

- Replacing git, PRs or CI. Allomos links to them.
- Storing secrets, credentials or evidence logs. Cards link to evidence; they do not hold it.
- Full project-management features (budgets, time sheets, resource leveling).
- Several Allomos projects inside one code repository ([D10](../decisions/0010-project-data-folder.md)); special handling for synced folders, network drives or removable disks.

## 4. Decisions

| # | Decision | Status |
|---|---|---|
| [D1](../decisions/0001-database-source-of-truth.md) | ~~The database is the source of truth.~~ Agents write structured fields through the CLI/MCP; hand-maintained markdown boards come in through an importer. | **superseded by D7, 2026-10-04** |
| [D2](../decisions/0002-burndown-counts-plus-sizes.md) | **Burndown uses task counts, plus optional sizes.** Every task counts as 1; a task may carry an optional size (points or days), and the chart can switch to size-weighted when sizes are present. | **accepted 2026-09-27** |
| [D3](../decisions/0003-relationship-to-glidelines.md) | **Relationship to Glidelines.** Allomos is a **new standalone product**: its own repository, stack and file format; no shared library. Glidelines (`glidepace-vibe-cc`) is a read-only reference whose burndown and forecast ideas are rewritten here in Rust. | **accepted 2026-10-06 (B)** |
| [D4](../decisions/0004-team-accounts-and-roles.md) | **Cloud team accounts with roles**: owner, admin, approver, contributor, viewer, and agent (token-based, scoped to a project). **An owner or admin adds members by email address**; no public sign-up. | **roles and email invites accepted 2026-09-27**; role details proposed |
| [D5](../decisions/0005-start-and-open-agent-sessions.md) | **Start and open agent sessions from Allomos**, through a local runner daemon (`alm runner`) on a person's machine or a vendor cloud session. | **requirement accepted 2026-09-27**; design proposed |
| [D6](../decisions/0006-local-and-cloud-projects.md) | **Local-only and optional cloud projects.** Local tracking stores data on the user’s machine without sign-in; cloud projects require sign-in. Storage technology and transfer/sync design remain open. | **requirement accepted 2026-10-01** |
| [D7](../decisions/0007-git-like-project-sync.md) | **Git with readable text files is the source of truth.** JSON fields and Markdown narrative in the taskbag; a database is only a rebuildable index; push/pull/merge with a cloud copy. | **accepted 2026-10-04**; sync and merge details proposed |
| [D8](../decisions/0008-build-our-own.md) | **Build our own.** No open-source tracker (e.g. Backlog.md) is used as a base or fork; they are references only. | **accepted 2026-10-04** |
| [D9](../decisions/0009-desktop-hub-with-web-and-mobile-companions.md) | **Desktop app is the hub.** Full features on desktop; web and mobile companions connect to the running desktop app to view progress and status. | **requirement accepted 2026-10-04**; design open |
| [D10](../decisions/0010-project-data-folder.md) | **User-chosen taskbag.** Each local project's data lives in a folder the user picks: standalone, or a subfolder of an existing project folder such as a code repository. | **requirement accepted 2026-10-04**; details proposed |
| [D11](../decisions/0011-desktop-framework-and-shared-code.md) | **Desktop for macOS and Windows; one shared interface code base.** Desktop window, browser and phone use the same web UI; only the desktop adds native parts. Framework: **Tauri 2**. | **accepted 2026-10-04** |
| [D12](../decisions/0012-free-local-app-paid-cloud.md) | **Free local app; payment only for the cloud.** | **accepted 2026-10-04**; paid features and source licence open |
| [D14](../decisions/0014-main-purpose-and-three-sets.md) | ~~Main purpose: switching between AI agents and teammates; three sets (main, AI skills, progress management).~~ | **superseded by D24, 2026-11-12** |
| [D23](../decisions/0023-full-automatic-agent-orchestration.md) | **Allomos may orchestrate agents fully automatically**: scheduling, assigning to agents and accounts, chaining, switching on quota. Outside effects and releases still need the approver's approval. Replaces the non-goal "no automatic orchestration". | **accepted 2026-11-12**; limits (budget, parallel sessions, retries, when to stop) left to later tasks |
| [D24](../decisions/0024-positioning-switching-not-tied-to-any-agent.md) | **What Allomos is:** switching not tied to any one agent, plus approvals people can read and give on the go; fully automatic assigning and handing on (D23) is the engine, not the selling point; progress management kept as views; AI skills kept as in D14. For small teams of 2–5 and solo developers. | **accepted 2026-11-12**; replaces D14 |

## 5. Data model (first cut)

- **Project** — storage mode (`local | cloud`), taskbag (local projects: any folder the user chooses, standalone or inside an existing project folder — [D10](../decisions/0010-project-data-folder.md)), name, label ladder (configurable; SSR default: `implemented → locally verified → connected → deployed and verified`), forecast settings.
- **Area** — `id` (e.g. `W07`), title, order, optional estimate (low / likely / high). *What area of work* a task belongs to; stable for the life of the project.
- **Iteration** (R89) — `id`, title, order, optional start/end dates and the release it produces. *When* a task is planned; optional. A task has one area and at most one iteration. The words "area" and "iteration" can be renamed per project (R90).
- **Task** — hierarchical id (`A01-01-02`), title, area, parent, and:
  - `state`: `backlog | ready | in_progress | waiting | done | dropped`
  - `label`: current step on the project's ladder
  - `claimed_by`: one actor (agent session or person), with claim time
  - `waiting_on`: what blocks the next step — `owner_check | approval | task | external` + who + note
  - `size` (optional), `depends_on[]`, `links[]` (card file, branch, PR, commits, deploy URL)
  - narrative fields: outcome, done-when (markdown, short)
- **Approval** — task, exact operation requested, requester, decided by, decision, time.
- **Event** (append-only) — every change of state, label, claim, size or scope, with actor and timestamp. **Burndown, timeline and "recently finished" are all computed from events**, never maintained by hand.
- **Member** — person or agent in a project, with a role; **Invitation** — email, role, inviter, expiry, state.
- **Runner** — a registered machine (local daemon) or cloud connection that can launch agents; owner, allowed projects/repos/members, liveness.
- **Agent session** — agent (Claude / Codex), runner, task, session id, worktree, branch, resume command or URL, state (running / waiting for input / exited).
- **Actor** — person or agent session (`codex/w09-help-contact`, `claude/task-w07-01-09-…`), provider, owning person.

## 6. Views

1. **Area list** — tasks grouped by area, with state, label, claim and waiting-on; filters by state, actor and waiting-on.
   The same list can be grouped **by iteration** instead, with unplanned tasks last (owner, 2026-10-08; `A01-15`).
2. **Board** — columns by state (or by label).
3. **Waiting on me** — every check/approval owed by the signed-in person; one click to approve, reject or mark checked.
4. **Progress charts** — per-area done/open bars, state distribution, throughput per week.
5. **Burndown + forecast** — see §7.
6. **Timeline** — gantt generated from claim and done events.
7. **Task detail** — a pane beside the list (owner, 2026-10-08): fields, description and links, event history (`A01-16`).
8. **Sessions** — which agent sessions hold which tasks right now, and whether they are alive (replaces the session registry).
9. **Start in agent / Open session** — buttons on every task (see [D5](../decisions/0005-start-and-open-agent-sessions.md)).

### AI-generated project setup

**Dropped** (owner, 2026-10-20): **Build a new app…** is enough. An agent sets up a new project through `alm` from the goal prompt; there is no generated-file import. The old proposal is kept in [AI-GENERATED-PROJECTS.md](./AI-GENERATED-PROJECTS.md).

### Human and agent interfaces

Desktop/mobile human use is accepted; browser and human CLI must be considered. Proposed presentation: task list/detail and review panes on wide screens; My tasks, Waiting on me, quick capture and full-screen task detail on phones. CLI/MCP provide structured discovery, context and task operations for agents. All supported surfaces should use shared project rules and recorded history. [Interface contract](./INTERFACES.md) and [internet investigation](../research/interface-patterns.md) include platform tradeoffs, accessible interaction, agent tool patterns and the distinction between device-local and cloud access. Packaging direction is now set by [D9](../decisions/0009-desktop-hub-with-web-and-mobile-companions.md): a desktop hub with web and mobile companions. Operating systems, the mobile form and release order remain open.

## 7. Burndown and forecast

- **Lines:** remaining tasks and total scope over time (scope growth is visible, not hidden); the size-weighted variant when sizes exist.
- **Forecast by throughput:** sample the tasks finished per week over the last N weeks (default 4–6) and run a Monte Carlo simulation of the remaining count → finish dates at **50% / 85%** confidence, drawn as a cone.
  - **Wording on screen:** always show the chance with the date, for example "50% chance of finishing by 12 Nov" and "85% chance by 26 Nov" (Chinese: "有五成把握在 11 月 12 日前完成"). Never show a bare "50%": readers took it for team efficiency (owner question, 2026-10-04).
- **Forecast by estimate** (secondary): remaining size ÷ capacity, with remaining percentage by state (as in Glidelines: to do 100%, in progress 50%, waiting 20%).
- **Missing history:** for imported tasks without completion dates, reuse Glidelines' reconstructed-band approach instead of inventing dates.
- Optional target date line and "on track / at risk" indicator.

## 8. Architecture (proposed)

### At a glance (updated 2026-10-04)

```mermaid
flowchart TD
    UI["Shared web interface<br/>TypeScript + React<br/>one source code"]
    UI --> DW["Desktop window<br/>Tauri · macOS + Windows<br/>Iteration 1–2"]
    UI --> BC["Browser companion<br/>Iteration 4–5"]
    UI --> PC["Phone companion<br/>phone-friendly web page<br/>Iteration 4–5"]
    DW -- requests --> HUB
    BC -- "requests (paired)" --> HUB
    PC -- "requests (paired)" --> HUB
    HUB["Allomos desktop app · the one authority (Rust)<br/>project rules · validation · events · burndown and forecast"]
    HUB --> TB[("Taskbag .allomos/taskbag/<br/>files tracked by Git<br/>Iteration 1")]
    HUB --> GIT["Runs your git<br/>commit · push · pull<br/>Iteration 8"]
    HUB --> RUN["Start / open Claude Code and Codex<br/>Iteration 10"]
    HUB --> SRV["Local server + pairing codes<br/>Iteration 4–5"]
    CLI["allomos / alm command (Rust)<br/>same rules"] --> TB
    TB -. "optional cloud copy" .-> CLOUD["Cloud service · optional, paid<br/>Iteration 13–14"]
```

- **One interface code base** runs in the desktop window, a browser and a phone ([D11](../decisions/0011-desktop-framework-and-shared-code.md), [D9](../decisions/0009-desktop-hub-with-web-and-mobile-companions.md)). It only displays results and sends requests.
- **The desktop app is the one authority.** Its Rust code checks every change, records it as an event, and owns the native parts. Companions' actions, such as approvals, are requests that the desktop app checks and applies (R77).
- **The `alm` command** uses the same Rust rules on the same taskbag.

**Open points:**
1. **How the interface reaches the Rust side inside the desktop window.** The proposal is the same kind of connection a browser will later use, so the interface never changes. Iteration 1 has no local server yet (it arrives in Iteration 4), so task `A01-01` picks a first connection that can switch over later without rewriting the interface.
2. **Two writers on one taskbag.** In Iteration 1, both the desktop app and `alm` can change the same `.allomos/taskbag/`. "One writer at a time" (R75) needs a mechanism, for example a lock file or `alm` passing changes through the running desktop app. The `alm` command card decides this.

### Details

- **Interface separation:** human clients, CLI and generated-file import call shared application commands/queries for permissions, validation and event recording, above local/cloud storage adapters. `crates/core` retains pure model/calculation rules; the application layer owns side effects. Desktop/mobile presentation and platform capabilities adapt around this shared behavior; layout, framework and process boundaries remain open ([INTERFACES.md](./INTERFACES.md)).
- **Desktop hub** ([D9](../decisions/0009-desktop-hub-with-web-and-mobile-companions.md)): one desktop application holds the local project store, runs the shared commands, and hosts a **local server** for the web and mobile companions. The CLI and agent runner talk to the same local authority. It ships for **macOS and Windows**, and its window shows the **same web interface** that it serves to browser and phone companions; only the desktop adds native parts ([D11](../decisions/0011-desktop-framework-and-shared-code.md)). Framework: **Tauri 2** (owner, 2026-10-04); macOS and Windows released together; unsigned builds until the first public release.
- **Monorepo — Rust workspace + TypeScript interface** ([D11](../decisions/0011-desktop-framework-and-shared-code.md)). Proposed layout; the first code card confirms it:
  - `crates/core` — Rust: domain model, validation, events, burndown and forecast (pure, unit-tested; the one authority for project rules)
  - `crates/store` — Rust: reads and writes the project's user-chosen taskbag ([D10](../decisions/0010-project-data-folder.md)) as Git-tracked JSON/Markdown files (D7); runs the `git` command; keeps the rebuildable index outside the folder
  - `crates/cli` — Rust: the `allomos` command (alias `alm`, R88) for people and agents (`alm claim`, `alm label`, `alm wait`, `alm done`, `alm release`, `alm next`)
  - `crates/runner` — Rust: starts and resumes agents, creates worktrees, reports session state
  - `crates/importer` — Rust: Markdown board → Allomos (first target: the SSR `TASK_BOARD.md` + `workstreams/`; SSR workstreams become areas) and AI-generated bundles
  - `apps/desktop` — Tauri 2 app for macOS and Windows: wraps the crates above, hosts the local server for companions, shows `apps/web` in its window
  - `apps/web` — TypeScript + React + Vite + Tailwind interface (charts, lists, inbox); runs in the desktop window and is served to browser and phone companions; displays results and sends requests, holds no project rules
  - `supabase/` — cloud side (proposed): sign-in, roles, atomic claims and the cloud project index; how it hosts the Git remote is open under D7
- **Storage modes ([D7](../decisions/0007-git-like-project-sync.md)):** local projects are Git-tracked text files in a user-chosen taskbag, with a rebuildable index outside it. Cloud projects are a hosted copy (a Git remote with server-side permission checks) and require sign-in. The domain model and event rules must work in both modes. Local tracking cannot depend on cloud authentication or hosted services. The index technology remains open.
- **Cloud backend (proposed):** Supabase — Postgres, Auth (cloud sign-in), Row Level Security per project and role, Realtime for live updates. Cloud agents use scoped project tokens; local agent access must work without a cloud token.
- **Transfer and sync:** moving/copying a local project to the cloud, offline cloud edits, and two-way synchronization remain open; do not assume automatic uploads.
- **Hosting:** to decide (Vercel or Cloudflare).
- **Agent instructions:** a short `AGENTS.md` / `CLAUDE.md` snippet telling sessions to resume with `alm next` and report with `alm` instead of editing board markdown.

## 9. Roadmap — releases

**This section keeps the direction only.** What is being worked on now, what is finished and what comes next live in the taskbag: `alm list --by iteration`. When the two differ, the taskbag is right.

**Every release is a usable product** (owner, 2026-10-04): an installable desktop app for macOS and Windows, unsigned until v1.0, that someone can use for real work and that the next release extends. Each adds one visible capability, built as thin end-to-end slices: interface → Rust rules → files in the taskbag. No release is "only a library" or "only a backend". Every release follows R60: one shared set of rules and commands serves people and agents alike.

### What the releases are for

The numbers are the original ones (2026-10-04), which older documents, decisions and § 8 refer to. They are names, not the order: iterations were added and reordered since, and the taskbag has the current order.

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
