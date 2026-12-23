**English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

<img src="docs/images/readme/logo.svg" alt="" width="72">

# Allomos

**Development in the AI era: hand it to anyone. Nothing drops.**

Your AI agent or account hits its usage limit, and you have to switch. A teammate gets stuck on a hard problem and hands the task to you. Whoever takes over picks up exactly where it stopped. The whole project stays on the record — every task, its status and its handoff notes, in one place, the project's **taskbag** (plain files in your own repository), instead of scattered across chats.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme/hop-en-dark.svg">
  <img src="docs/images/readme/hop-en-light.svg" alt="A task shifts from Claude Code (account 1) to Codex (account 2) when the quota is used up, then to a teammate at hand-off; all three read and write the same taskbag in the repository." width="560">
</picture>

`Local app` · `macOS · Windows` · `Claude Code · Codex` · `Cloud · optional`

<img src="docs/images/readme/app-en.png" alt="The Allomos app on the public sample project tosstoss: its tasks by iteration, each with its state, label, risk and holder." width="720">

*The Allomos app with the taskbag of the public sample project [tosstoss](https://github.com/allomos/tosstoss-public).*

> **Status: early development.** v0.1, the macOS local tracker, is done; v0.2 (macOS and Windows, editing in the app) is in progress. Features below marked *(planned)* are not built yet.

## Built entirely by AI agents

Allomos is open source (MIT) and built by AI coding agents: since 2026-09-27, about 1,670 commits and 90 releases. The code, tests, documentation and this website were written by Claude Code, Codex and Antigravity, and every task and handoff lives in Allomos's own taskbag. One person, the approver, sets the direction, answers questions, approves anything that leaves the machine and checks the results by hand.

## The problem: vibe coding leaves its history in a hundred chats

A project moves through many sessions: Claude Code, Codex, several accounts, several people. A quota can end a session without warning, and the next one starts cold. What was decided lives in old conversations; the project's state lives in hand-kept Markdown and in people's heads. In the author's own multi-agent migration project (September 2026):

- **185 KB** of handoff notes that each new session re-read to resume;
- **6** places where one card's status was copied by hand;
- **3** sessions claiming cards at once, settled by merge conflict;
- **0** answers to "when will it be done?"

## What Allomos does: four highlights

| | What it is for | |
|---|---|---|
| **Switching** | Hand the project between AI agents (and accounts) and between teammates, and pick up exactly where it stopped. | The same commands for every agent · handoff and resume in one step · hand the project to a teammate |
| **Task management** | Keep the whole vibe-coding process on the record: every task and its status in one place, not scattered across chats. | Easy to review by hand · easy to maintain while you build and for years after |
| **Prompt library** *(in development)* | Work with agents in a way that gets better over time. | Learn each agent · switch cleanly · run the vibe-coding process · improve the results |
| **Progress management** *(in development)* | See where the project stands and when it will land. | Progress by area · what waits on you · burndown and finish date · desktop, browser and phone |

All four work on the same taskbag.

### Switch between AI agents: Claude runs out, Codex picks up

- **The same commands for every agent.** Claude Code, Codex and others claim, update and release tasks with the `alm` command.
- **Resume in one step.** A new session asks for the next task and gets its proven step and the last handoff note.
- **Start or reopen a session** in the agent you choose, straight from the task *(planned, v0.8)*.

```text
# Claude Code · account 1 · quota nearly used
alm label A01-03 "implemented"
alm release A01-03 --note "form done; tests next"

# Codex · account 2 · a minute later
alm next
A01-03  Sign-in page  ready · note: tests next
alm claim A01-03
```

### Switch between teammates: hand over the project, not a pile of notes

The same taskbag carries the work from you to a teammate and back. Each of you keeps your own agents, and everyone sees the same tasks. Every task carries **who holds it** (a person or an agent session), its **proven step** (implemented … human verified), what it is **waiting on**, and its **handoff note**. In a shared repository the taskbag travels with Git; a cloud project adds live sharing, email invitations and roles *(planned)*.

### Task management: nothing hides in a chat

Tasks live as readable files in `.allomos/taskbag/`, versioned by your own Git, not inside one agent's memory or one account. The taskbag keeps:

- **every task and its state** (ready, in progress, waiting, done; and which tasks block it) in one place, with one holder at a time;
- **proven steps**: each task climbs a ladder (implemented → locally verified → deployed and verified → human verified), so progress is shown, not claimed;
- **handoff notes and the AI's own decisions**: what was done, what is next, and every routine choice an agent made, for you to review later;
- **a queue for you**: what waits on your check, your answer or your review, in one list.

Months later, when you or a new teammate come back to the code, the reason behind each change is still there.

### Prompt library: get better at working with agents *(in development)*

Learn what Claude Code and Codex are each good at and how to set one up for your project; what to hand over when a task moves to another agent or account; the vibe-coding process (one task per outcome, a working copy per session, proven steps, your approval before anything leaves your machine); and choosing the model and effort for each task. Later: an agent drafts a whole project, and Allomos checks and previews it before you adopt it.

### Progress management: know where it stands and when it lands *(in development, v0.4–v0.10)*

Progress by area with each task's proven step; the decisions only you can make, with the evidence; a finish date from your real pace (the date you have a 50% chance of hitting, and the date you have an 85% chance of hitting); at your desk, in a browser or on your phone, connected to your desktop app.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme/glide-path-en-dark.svg">
  <img src="docs/images/readme/glide-path-en-light.svg" alt="Burndown drawn as a glide path: 60 tasks left at week 0, 34 at week 6; a 50% chance of finishing by week 14 and an 85% chance by week 15." width="612">
</picture>

*An example of the forecast to come, not real data.*

## Local app and cloud

| Local app | Cloud: **optional** |
|---|---|
| No account; your data stays on your machine | Only if you want it; in development |
| Switch between AI agents and accounts, by command line | Switch between teammates live: a cloud copy on any computer |
| Desktop app for macOS and Windows | Team sign-in, email invitations and roles |
| Local projects in your own repositories | Live collaboration and merged edits |
| Burndown, forecast, and phone and browser at home | |

Your data stays local unless you choose to share it.

## Roadmap: 15 small releases, each one usable

| | Release | Set |
|---|---|---|
| Done | v0.1 macOS local tracker | switch |
| Now | v0.2 macOS + Windows, editing | switch |
| Next | v0.4 progress view · v0.5 burndown and forecast | progress |
| Later | v0.8 start and open agents · v0.9 phone at home · v0.10 phone anywhere | switch · progress · prompts |
| Then | v0.13 cloud copy · v0.14 teams · v1.0 public release | switch |

## Built with Allomos

Allomos is built with Allomos, and so are the projects below. Allomos's own taskbag holds sensitive details, so it stays private; the other projects are public and carry their real taskbags (`.allomos/taskbag/`), so you can see how the work went. Most recently updated first:

| Project | What it is | Usable |
| :--- | :--- | :--- |
| [Allomos](https://github.com/allomos/allomos) | This app: tasks and handoffs for AI agents, kept in your own repository (its taskbag is private) | High |
| [Tatakikun](https://github.com/allomos/tatakikun) | A macOS input method: English, Chinese and Japanese candidates side by side from one Latin-letter input | High |
| [Ticker](https://github.com/allomos/ticker) | A stock watchlist web app with search, several lists and ticker details | Low |
| [Tosstoss](https://github.com/allomos/tosstoss-public) | Send files between devices from the browser, on the same network or over the internet | Very high |

## For developers

- Run the app from source: [docs/workflow/RUN_AND_PUBLISH.md § Running the app](docs/workflow/RUN_AND_PUBLISH.md#running-the-app).
- Product plan: [docs/product/PLAN.md](docs/product/PLAN.md) · requirements: [docs/product/REQUIREMENTS.md](docs/product/REQUIREMENTS.md) · what Allomos is: [decision 0024](docs/decisions/0024-positioning-switching-not-tied-to-any-agent.md).
- Open questions for the approver: [PLAN § 10](docs/product/PLAN.md#10-open-questions). What is being worked on now, and the full task list, live in Allomos's own taskbag, kept in a separate private repository (see [Built with Allomos](#built-with-allomos)). Maintainers with access clone it beside this one (`../allomos-taskbag`) and run `alm list --taskbag "../allomos-taskbag/.allomos/taskbag"`, or open this repository in the Allomos app.
- All documentation: [docs/README.md](docs/README.md). AI agents start at [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE) © 2026 will.w.hui
