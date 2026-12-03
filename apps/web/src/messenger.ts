// The messenger: the only place the interface talks to Allomos's Rust side.
//
// Inside the desktop window it uses Tauri's built-in channel. When phone and browser
// companions arrive (Iteration 9), a second implementation will talk to the desktop's
// local server instead; the rest of the interface does not change.

import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { FolderInfo as ProjectFolderInfo } from "./folderFlow";
import type { HeartbeatSettings } from "./heartbeatSettingsFlow";
import type { FileSizeSettings } from "./FileSizeSettings";
import type { NewTaskSettings } from "./NewTaskSettings";
import type { RiskSettings } from "./riskFlow";
import type { CodexRules } from "./codexRulesFlow";
import type { HeartbeatHook } from "./heartbeatHookFlow";
import type { LadderStep } from "./ladderFlow";
import type { FormerWorktree } from "./proceedFlow";
import type { CodeChanges } from "./evidenceFlow";
/** What a running monitor can be asked (Task-A03-cow112), as `alm monitor` leaves it. */
export type MonitorRequest =
  | { action: "requeue"; id: string }
  /** Remove one lost-session notice from the run's record (A03-chess597); the task itself is
   * untouched, and the same task going lost again is a new notice. */
  | { action: "dismiss_lost"; id: string; found: number }
  | { action: "check" }
  | { action: "stop" }
  | { action: "undo_stop" }
  | { action: "stop_now" }
  | { action: "every"; minutes: number }
  | { action: "agents"; agents: string[] }
  | { action: "sessions"; agent: string; count: number }
  /** The difficulty levels an agent takes tasks from, from the next check on, as `1-3` or `4` (Task-A03-wave335). */
  | { action: "difficulty"; agent: string; range: string }
  /** Which tasks the run takes from the next check on (A03-yolk481). */
  | { action: "scope"; scope: { kind: "all" } | { kind: "iteration"; id: string } }
  /** The run mode new sessions are given (A03-yolk481). */
  | { action: "mode"; quiet: boolean };
import { withDecisions } from "./stopFlow";
import type { AskedNow, QueueRow } from "./queueFlow";
import type { TaskChange } from "./taskChangeFlow";
import type { StartWith, WindowStart } from "./tabsFlow";
import type { AgentAccount, AgentAccounts, SessionTab } from "./monitorFlow";
import type { ModelsRead } from "./agentModelsFlow";
import type { Agent, AgentStatus, AlmInstalled, AlmStatus, Area, AuditSettings, KeyReplaced, RedactDone, ThisComputer, ConfirmRequest, Edit, FolderInfo, FormatState, HandoffSettings, IdentityLevel, InstructionFiles, Iteration, IterationChange, LastAgent, NewIteration, NewTask, NextIds, Opened, Problem, Progress, SetupState, Task, TaskHistory, UpdateStatus, VersionCheck, WitnessWhen } from "./types";

/** A language to translate the taskbag into: its code, and its name as the menu showed it. */
export interface TranslateTo {
  code: string;
  name: string;
}

/** What the About window shows of the app itself (Task-A07-28). */
export interface AboutInfo {
  name: string;
  version: string;
}

export interface Messenger {
  /** A folder given when Allomos was started, if any. Rejects with a Problem when the given path is not a folder. */
  startupFolder(): Promise<string | null>;
  /** The computer's preferred languages, most preferred first. */
  systemLanguages(): Promise<string[]>;
  /** Saves the interface language, so `alm task-language` can tell agents which language to write tasks in. */
  saveUiLanguage(language: string): Promise<void>;
  /** Ask the user to pick a folder. Returns null if they cancel. */
  /** A folder picker; `defaultPath` is where it starts (Task-A03-oven548). */
  pickFolder(title: string, defaultPath?: string): Promise<string | null>;
  inspectFolder(path: string): Promise<FolderInfo>;
  openTaskbag(root: string): Promise<Opened>;
  /** A fingerprint of the taskbag's files; it changes whenever a file is written. */
  taskbagStamp(root: string): Promise<string>;
  appChanges(taskbag: string): Promise<import("./types").AppChanges>;
  shareAppChanges(agent: string, taskbag: string, language: string): Promise<void>;
  shareAppChangesRequest(taskbag: string, language: string): Promise<string>;
  /**
   * Opens a link from task `task`'s description: a web page, or a text file inside the project
   * (such as the task's card) in the user's editor. Rejects with a Problem for anything else.
   */
  openTaskLink(root: string, task: string, link: string): Promise<void>;
  /**
   * Reopens the session task `task` records (Task-A03-hive049): the Claude app's link, or
   * `claude --resume` in a new terminal. Rejects with a Problem when there is none or it cannot start.
   */
  openAgentSession(root: string, task: string): Promise<void>;
  /** Show the taskbag's folder in Finder or Explorer. Rejects with a Problem on failure. */
  showInFileManager(root: string): Promise<void>;
  /**
   * Rejects with a Problem (see types.ts) when the taskbag cannot be created. In a folder that
   * looks empty it also writes README-allomos.md in `language` (`readme_added` says so).
   */
  createTaskbag(root: string, name: string, language: string): Promise<Opened>;
  /** Tells the window which project this tab shows (null: none), so the window is named after it
   * (Task-A01-27; each tab's own messenger, Task-A01-marble320). */
  setWindowProject(root: string | null, name: string | null): Promise<void>;
  /** Calls `handler` soon after a file of the taskbag at `root` changes (the system tells the app;
   * Task-A03-spider528), until the returned function is called. Rejects where nothing tells (a
   * companion page): then the window asks for the fingerprint more often. */
  followTaskbag(root: string, handler: () => void): Promise<() => void>;
  /** When another tab or window already shows `root`, brings it forward and resolves to true. */
  showProjectElsewhere(root: string): Promise<boolean>;
  /** Calls `handler` when this window comes to the front. */
  onWindowFocus(handler: () => void): Promise<() => void>;
  /** Calls `handler` when File → Open Recent → Clear Menu is chosen. */
  onClearRecentMenu(handler: () => void): Promise<() => void>;
  /** Puts the app menu's words in the interface's language. */
  setMenuTexts(texts: MenuTexts): Promise<void>;
  /** Shows these folders, newest first, under File → Open Recent. */
  setRecentFolders(folders: string[]): Promise<void>;
  /** Calls `handler` when File → Connect with the Agents… is chosen. */
  onConnectMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when File → Update the Taskbag… is chosen (Task-A00-30, Task-A01-45). */
  onMoveTasksInMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when File → Devices on Your Network… is chosen (Task-A04-02-01). */
  onLanMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when Settings… is chosen (Task-A05-cookie962): the settings dialog, at its Allomos group. */
  onSettingsMenu(handler: () => void): Promise<() => void>;
  /** "Allow devices on your network to view": whether it is on, and the address while it is. */
  lanStatus(): Promise<LanStatus>;
  /** Turns it on or off, remembered; resolves to the new status (with `error` when it could not start). */
  setLanViewing(on: boolean): Promise<LanStatus>;
  /** Devices asking to pair and the paired devices (Task-A04-02-02). */
  lanPairing(): Promise<PairingView>;
  /** Approve (a code is shown) or refuse a device's request to pair. */
  answerPairing(id: string, approve: boolean): Promise<PairingView>;
  /** Remove a paired device: its access ends at once; the removal is recorded in each open taskbag. */
  removePairedDevice(id: string): Promise<PairingView>;
  /** Calls `handler` when a device asks to pair, or a request changes. */
  onPairingChanged(handler: () => void): Promise<() => void>;
  /** Update the taskbag… (Task-A01-45: one button for an older taskbag and for card files kept
   * outside the taskbag): opens `agent` in the project folder of the taskbag at `taskbag` with the
   * request for whichever applies typed in (`alm move-in` prints it; Task-A03-27: an out-of-date
   * section too). `translate`: the language to translate the contents into and make the task
   * language (Task-A05-cape996), null for Don't translate. Nothing is sent. Rejects with a Problem. */
  moveTasksIn(agent: string, taskbag: string, language: string, translate: TranslateTo | null): Promise<void>;
  /** Update the taskbag… with Manual: the same request, to copy. */
  moveTasksInRequest(taskbag: string, language: string, translate: TranslateTo | null): Promise<string>;
  /** Translate the taskbag… (Task-A05-board831): opens `agent` with the request to translate the
   * taskbag into `target` (a language code; `name` as the menu showed it). Nothing is sent. */
  translateTaskbag(agent: string, taskbag: string, language: string, target: string, name: string): Promise<void>;
  /** Translate the taskbag… with Manual: the same request, to copy. */
  translateRequest(taskbag: string, language: string, target: string, name: string): Promise<string>;
  /** Work on it… (Task-A03-galley051): the taskbag's path as an agent in its project folder passes it to `--taskbag`. */
  proceedTaskbag(taskbag: string): Promise<string>;
  /** Work on it…: opens `agent` in the project folder of the taskbag at `taskbag` with `request` typed in.
   * `quiet` (Task-A03-elixir571): a terminal agent starts with the monitor's quiet-mode permission
   * parameters. Rejects with a Problem. */
  proceedWithAgent(agent: string, taskbag: string, request: string, quiet: boolean): Promise<SessionTab | null>;
  /** Work on it… / Take over… (Task-A03-elixir571): the quiet-mode paragraph added to the request
   * when the person chose quiet mode, worded as the automatic monitor words it (one source). */
  proceedRunMode(id: string, agent: string, language: string): Promise<string>;
  /** Focus the Terminal tab returned by Work on it…; false when it is no longer available. */
  focusLaunchedTerminal(tab: SessionTab): Promise<boolean>;
  /** Work on it… with Manual: `request` as the person copies it. */
  proceedManualRequest(request: string): Promise<string>;
  /** Take over… (Task-A01-flag101): the former holder's worktree on the working branch `working`,
   * when it is on this computer, with what it has not committed or pushed; null when it is not.
   * `folder`: where its claim ran (the task's session). Only reads. */
  formerWorktree(taskbag: string, folder: string | null, working: string): Promise<FormerWorktree | null>;
  /** The Evidence screen's What changed (Task-A01-hyena938): the recorded commits' first lines and
   * the files they changed, read from the project's own git. Only reads (no fetch). */
  codeChanges(taskbag: string, hashes: string[]): Promise<CodeChanges>;
  /** A failed check's screenshot (Task-A01-fondue470): the picture's bytes, read from the task's
   * `evidence/` folder in the taskbag. Only reads. Rejects with a Problem when this computer does
   * not have it. */
  evidenceScreenshot(taskbag: string, task: string, file: string): Promise<ArrayBuffer>;
  /** Send back… with this screen attached (Task-A01-music456): captures the asking window into
   * task `task`'s evidence folder; answers the kept name. Rejects with a Problem
   * (`return_screenshots_full`, `screen_capture_failed`). */
  captureEvidenceScreen(taskbag: string, task: string): Promise<string>;
  /** Monitor ready tasks (Task-A03-cow112): the runs of the taskbag at `root` (several may run at
   * once), as `alm monitor status --json` lists them; read again when `onMonitorsChanged` says. */
  monitorRuns(root: string): Promise<unknown[]>;
  /** Starts a run with the app's own `alm monitor start` (a background process that goes on after
   * the app is closed); resolves with its ID. Rejects with a Problem. */
  monitorStart(
    root: string,
    agents: string[],
    every: number,
    quiet: boolean,
    iteration: string | null,
    sessions: Partial<Record<string, number>>,
    difficulties: Record<string, string>,
    models: Record<string, string>,
    efforts: Record<string, string>,
  ): Promise<string>;
  /** The online model list (A03-alto709), read now from the web; this computer's copy when the web
   * cannot be read. Never rejects. */
  agentModels(): Promise<ModelsRead>;
  /** Leaves a request for run `id`: check now, stop, undo the stop, a new frequency, these agents. */
  monitorAsk(id: string, request: MonitorRequest): Promise<void>;
  /** Ends an `alm monitor run` process whose record is missing (it cannot see a request). */
  monitorEndProcess(pid: number): Promise<void>;
  /** Starts again the project's runs that stopped without ending, from their saved settings
   * (A03-pocket537); resolves with their IDs (none when all are going on or were ended). */
  monitorResume(root: string): Promise<string[]>;
  /** The project's last run as its file on this computer keeps it (`ended` in ms), or null. */
  monitorLast(root: string): Promise<unknown | null>;
  /** The Monitors list (Task-A03-motor529): every run this computer runs, in every project, with
   * the record-missing processes; `monitor_all` lists them. */
  monitorAll(): Promise<unknown[]>;
  /** Calls `handler` with the runs as `monitorAll` lists them whenever they change: the app reads
   * them for every window (Task-A03-spider528), every few seconds while one is in use. */
  onMonitorsChanged(handler: (runs: unknown[]) => void): Promise<() => void>;
  /** The list's Open: the project of the taskbag at `root` opens in a window (its tab comes to the
   * front when a window already shows it). Rejects with a Problem. */
  monitorOpen(root: string): Promise<void>;
  /** Calls `handler` when the View menu's Running Monitors item is chosen (Task-A03-motor529). */
  onMonitorsMenu(handler: () => void): Promise<() => void>;
  /** The agent `alm` last ran under for a task in the taskbag at `root`, from its events (Task-A03-27). */
  lastAgent(root: string): Promise<LastAgent | null>;
  /** The AI agents on this computer that can be asked to add Allomos's instructions. */
  findAgents(): Promise<Agent[]>;
  /** The extra accounts of the terminal agents, and each agent's default folder (Task-A03-oven548). */
  agentAccounts(): Promise<AgentAccounts>;
  /** Adds an account of an agent: the folder it keeps its settings in, and the name given to it.
   * Rejects with a Problem when the folder cannot be an account. */
  addAgentAccount(agent: string, path: string, name: string): Promise<AgentAccount>;
  /**
   * Opens each agent in `project` with its request typed in: the first also looks for the
   * project's tasks and offers to move them; the others only add Allomos's instructions.
   * Resolves to the ones that opened. Rejects with a Problem.
   */
  connectAgents(agents: string[], project: string, taskbag: string, language: string): Promise<string[]>;
  /** The Manual choice (Task-A05-06): the request automatic sending would type in, to copy. Rejects with a Problem. */
  manualRequest(project: string, taskbag: string, language: string): Promise<string>;
  /** Puts `text` on the clipboard. Rejects with a Problem. */
  copyText(text: string): Promise<void>;
  /** Build a new app… (Task-A03-25-02): opens `agent` in `project` with one request typed in
   * (connect, then the goal prompt with `description` and the run mode). Nothing is sent. With `discuss` (the Start
   * menu's Discuss, Task-A03-tundra474) the agent writes only the goal task and the person talks it over first.
   * Rejects with a Problem. */
  buildApp(agent: string, project: string, taskbag: string, language: string, description: string, quiet: boolean, discuss: boolean): Promise<void>;
  /** Build a new app… with Manual: the same request, to copy. Rejects with a Problem. */
  buildAppRequest(project: string, taskbag: string, language: string, description: string, quiet: boolean, discuss: boolean): Promise<string>;
  /** The explanation of quiet and normal mode (`alm guide run-modes`, the person's part), as Markdown. */
  runModesText(language: string): Promise<string>;
  /** Allomos's rules for Codex on this computer (Task-A03-pier032): read only, for Monitor ready tasks…. */
  codexRulesStatus(): Promise<CodexRules>;
  /** Start in Monitor ready tasks…: add, update or remove Allomos's rules for Codex, recorded in the
   * taskbag at `root`. Rejects with a Problem. */
  codexRulesApply(root: string, action: "install" | "remove"): Promise<CodexRules>;
  /** The automatic heartbeat hook in the project folder of the taskbag at `root` (Task-A03-drama327). */
  heartbeatHookStatus(root: string): Promise<HeartbeatHook>;
  /** Add or remove the automatic heartbeat hook, recorded in the taskbag at `root`. Rejects with a Problem. */
  heartbeatHookApply(root: string, action: "install" | "remove"): Promise<HeartbeatHook>;
  /** Whether `project` has AGENTS.md and CLAUDE.md. */
  instructionFiles(project: string): Promise<InstructionFiles>;
  /** The entries under `## Agents set up` in the taskbag's project notes (Task-A03-24): which agents
   * are registered, for Update the taskbag…'s choice of agents (Task-A03-27). */
  agentsSetUp(taskbag: string): Promise<string[]>;
  /** Writes Allomos's section into the project's AGENTS.md and CLAUDE.md; resolves to the files changed. */
  writeAgentFiles(project: string): Promise<string[]>;
  /** Whether the project of the taskbag at `root` is up to date with this Allomos; null until an agent is connected. */
  versionCheck(root: string): Promise<VersionCheck | null>;
  /** Update the taskbag… on an older Allomos's taskbag (Task-A01-45): rename it aside and create a new,
   * empty one in its place; the new one, loaded. */
  moveTaskbagAside(root: string): Promise<Opened>;
  /** The taskbag's format compared with this Allomos's, connected or not. */
  taskbagFormat(root: string): Promise<{ format: FormatState; current: string }>;
  /** The project's handoff rules (Task-A03-06). */
  /** Renames the project, as `alm project --name` (Task-A05-chalk937); resolves to the saved name. */
  renameProject(root: string, name: string): Promise<string>;
  /** The taskbag's bound project folders, each with whether it is found (Task-A01-sketch327). */
  projectFolders(root: string): Promise<ProjectFolderInfo[]>;
  /** Binds a folder, as `alm folder add` (Task-A05-plaza078); resolves to the folders after. */
  bindFolder(root: string, path: string): Promise<ProjectFolderInfo[]>;
  renameFolder(root: string, name: string, newName: string): Promise<ProjectFolderInfo[]>;
  /** Records where a folder that is not found is now; no files move. */
  locateFolder(root: string, name: string, path: string): Promise<ProjectFolderInfo[]>;
  /** Unbinds a folder: its tasks and files stay; only Allomos's section leaves its AGENTS.md. */
  unbindFolder(root: string, name: string): Promise<ProjectFolderInfo[]>;
  showFolderInFileManager(root: string, name: string): Promise<void>;
  /** Sets the language tasks are written in, as `alm task-language` (`ui`: follow the interface). */
  setTaskLanguage(root: string, value: string): Promise<void>;
  /** Changes the progress ladder as edited (Task-A05-yeti951); resolves to the saved ladder. */
  changeLadder(root: string, steps: LadderStep[]): Promise<string[]>;
  handoffSettings(root: string): Promise<HandoffSettings>;
  /** Changes the project's handoff rules, or one agent's override; resolves to the settings as saved. Rejects with a Problem. */
  setHandoffRules(
    root: string,
    change: { quota?: string; context?: string; writeWhen?: string; agent?: string; clear?: boolean },
  ): Promise<HandoffSettings>;
  /** Project settings → Heartbeat (Task-A01-osprey500): the heartbeat interval and the lost limit, as `alm heartbeat-settings`. */
  heartbeatSettings(root: string): Promise<HeartbeatSettings>;
  /** Changes them (whole minutes), or puts both back to their defaults (`clear`); resolves to the settings as saved. Rejects with a Problem. */
  setHeartbeatSettings(root: string, change: { interval?: string; lostAfter?: string; pushWork?: boolean; clear?: boolean }): Promise<HeartbeatSettings>;
  /** Project settings → File size (Task-A03-dapper008): the line limit for source files, as `alm file-size-settings`. */
  fileSizeSettings(root: string): Promise<FileSizeSettings>;
  /** Changes it (a whole number of lines), or puts it back to the default (`clear`); resolves to the settings as saved. Rejects with a Problem. */
  setFileSizeSettings(root: string, change: { limit?: string; clear?: boolean }): Promise<FileSizeSettings>;
  /** Project settings → Tasks (Task-A00-wheat560): whether new tasks wait for the approver, as `alm new-task-settings`. */
  newTaskSettings(root: string): Promise<NewTaskSettings>;
  /** Turns it on or off; resolves to the setting as saved. Rejects with a Problem. */
  setNewTaskSettings(root: string, waitForApproval: boolean): Promise<NewTaskSettings>;
  /** Project settings → Risk management (decision 0027 § 6, Task-A01-beetle749): the fixed rules for high risk, the project's own rules and its two limits. */
  riskSettings(root: string): Promise<RiskSettings>;
  /** Changes them: `rules` replaces the project's own rules, each limit given is turned on or off; resolves to the settings as saved. Rejects with a Problem. */
  setRiskSettings(root: string, change: { rules?: string[]; highNeedsHumanCheck?: boolean; highNeedsApproverMerge?: boolean }): Promise<RiskSettings>;
  /** Project settings → Audit (Task-A01-frolic587): the identity level. */
  auditSettings(root: string): Promise<AuditSettings>;
  /** Changes the identity level, as `alm audit-settings`; resolves to the settings as saved. Rejects with a Problem. */
  setIdentity(root: string, change: { level?: IdentityLevel; reauthenticate?: boolean; reason?: string }): Promise<AuditSettings>;
  /** Turns separation of duties on or off, as `alm audit-settings --separation-of-duties`; off needs a reason. Rejects with a Problem. */
  setSeparation(root: string, on: boolean, reason?: string): Promise<AuditSettings>;
  /** Sets the retention period (null: forever) and the legal hold, as `alm audit-settings --retention --legal-hold`; a shorter period and the hold need a reason. Rejects with a Problem. */
  setRetention(root: string, years: number | null, legalHold: boolean, reason?: string): Promise<AuditSettings>;
  /** Turns the outside witness on or off, or changes its services (Task-A01-wood982), as `alm audit-settings --witness`; on needs `confirmed`, off a reason; `on` undefined keeps it on. Rejects with a Problem. */
  setWitness(root: string, change: { on?: boolean; service?: string; second?: string; when?: WitnessWhen; confirmed?: boolean; reason?: string }): Promise<AuditSettings>;
  /** The window's clock for the outside witness's daily checkpoint (Task-A01-bake791): makes one when due (the last is a day old) and tries waiting fingerprints again; null when nothing was due. */
  witnessTick(root: string): Promise<unknown>;
  /** Shows the folder holding `identities.json` (who is behind this computer's pseudonyms). */
  showIdentitiesFile(): Promise<void>;
  /** Opens the user guide's standards map (Task-A01-gnome953) in the default browser, in `language` (en, zh-CN or ja). */
  openStandardsMap(language: string): Promise<void>;
  /** Project settings → Audit → Make a checkpoint now (Task-A01-tail719), as `alm checkpoint`. Rejects with a Problem (no signing key). */
  makeCheckpoint(root: string): Promise<AuditSettings>;
  /** Project settings → Audit → Remove personal details… (Task-A01-tail719), as `alm redact`. Rejects with a Problem. */
  redactTask(root: string, id: string, fields: string[], reason: string, approvedBy?: string): Promise<RedactDone>;
  /** One task's recorded changes, newest first (Task-A01-17). */
  taskHistory(root: string, id: string): Promise<TaskHistory>;
  /** The person's name the app records its task changes under; null until it has been asked (Task-A01-18). */
  ownerName(): Promise<string | null>;
  /** Keeps the person's name in the app's settings. Rejects with a Problem. */
  saveOwnerName(name: string): Promise<void>;
  /**
   * Changes one field of task `id` under the saved name, by the same rule as its `alm` command,
   * under the taskbag's lock, recorded in its history. Resolves to the task as saved; rejects with
   * the same Problem `alm` gives, and then nothing was changed.
   */
  /** Changes one field of a task; answers the task as changed and what the window needs to show
   * it without reading the whole taskbag again (Task-A01-parade485). */
  editTask(root: string, id: string, edit: Edit): Promise<TaskChange>;
  /**
   * The person has reviewed task `id`'s AI decisions (Task-A03-19), like `alm reviewed`: one
   * `reviewed` event under the lock. Rejects with a Problem (`nothing_to_review`, `holder_missing`).
   */
  reviewAiDecisions(root: string, id: string): Promise<void>;
  /**
   * The person approves multiple tasks in batch (decision 0030 § 1, 2, 3): marks tasks in
   * `checkIds` as checked and tasks in `reviewIds` as reviewed, under the lock.
   */
  approveSelected(root: string, checkIds: string[], reviewIds: string[]): Promise<void>;
  /**
   * Approve task `id`'s plan from the task pane (Task-A01-baker800), like `alm approve`, channel
   * app: `shown` is the description the person read; a plan changed since is refused
   * (`task_changed`). `ready`: then make the backlog task ready, as `alm ready`. Desktop only.
   */
  approveTask(root: string, id: string, shown: string, expires: string | null, ready: boolean): Promise<void>;
  /** Withdraw approval `id`, with why (Task-A01-baker800), like `alm withdraw --why`. Desktop only. */
  withdrawApproval(root: string, id: string, reason: string): Promise<void>;
  /** The IDs the New forms suggest: the next free area, iteration, and task in each area (Task-A01-19). */
  nextIds(root: string): Promise<NextIds>;
  /**
   * Adds an area, an iteration or a task under the saved name, by the same rule as `alm add`
   * (a task with an iteration is then planned, as `alm plan`), under the taskbag's lock, recorded
   * in its history. Resolves to what was saved; rejects with the same Problem `alm` gives, and then
   * nothing was added.
   */
  addArea(root: string, id: string | null, name: string): Promise<Area>;
  addIteration(root: string, iteration: NewIteration): Promise<Iteration>;
  addTask(root: string, task: NewTask): Promise<Task>;
  /**
   * The task pane's "New…" iteration (Task-A01-39): adds the iteration as `alm add iteration`,
   * then plans task `task` in it as `alm plan`, under one lock (two events). Resolves to the
   * planned task; rejects with the Problem that refused either, and then nothing changed.
   */
  addIterationAndPlan(root: string, task: string, iteration: NewIteration): Promise<Task>;
  /**
   * Renames an area, changes an iteration, or deletes either (Task-A01-29), under the saved name,
   * by the same rule as `alm rename area`, `alm change iteration` and `alm delete`, under the
   * taskbag's lock, recorded in its history. A delete is refused while any task is in it, done and
   * dropped ones too. Rejects with the same Problem `alm` gives, and then nothing changed.
   */
  renameArea(root: string, id: string, name: string): Promise<Area>;
  changeIteration(root: string, id: string, change: IterationChange): Promise<Iteration>;
  deleteArea(root: string, id: string): Promise<void>;
  deleteIteration(root: string, id: string): Promise<void>;
  /** Opens the page where a newer Allomos is downloaded, in the web browser. */
  openDownloadPage(): Promise<void>;
  /** The About window (Task-A07-28): the app's name and version. */
  aboutInfo(): Promise<AboutInfo>;
  /** The About window's link: www.allomos.com in the default browser. */
  openWebsite(): Promise<void>;
  /** Close the calling window (the About window's Escape key). */
  closeWindow(): Promise<void>;
  /** Whether a newer Allomos is on GitHub (Task-A07-16); `asked` from Check for Updates…. */
  updateStatus(asked: boolean): Promise<UpdateStatus>;
  /** How much of the newer installer is downloaded, in percent, while it downloads (A07-fact210). */
  updateProgress(): Promise<number | null>;
  /** **Cancel** while the installer downloads (A07-fact210); `false` when nothing was downloading. */
  cancelUpdateDownload(): Promise<boolean>;
  /** "Skip this version" on the update notice. */
  skipUpdate(version: string): Promise<void>;
  /** Calls `handler` when Check for Updates… is chosen. */
  onCheckUpdatesMenu(handler: () => void): Promise<() => void>;
  /** The update menu item's words, what it does when chosen, and whether it can be chosen now
   * (`enabled` false while the installer downloads: Download waits, A07-glove300). */
  setUpdateItem(text: string, action: "check" | "download" | "restart", enabled: boolean): Promise<void>;
  /** Calls `handler` when a newer version's installer is downloaded and checked (Task-A07-17). */
  onUpdateReady(handler: () => void): Promise<() => void>;
  /** **Restart to Update** on the update notice: the same as the menu item (Task-A07-17). */
  restartToUpdate(): Promise<void>;
  /** Calls `handler` when Restart to Update could not install the new version. */
  onUpdateFailed(handler: (problem: Problem) => void): Promise<() => void>;
  /** Whether to offer **Install the alm command** (Task-A07-12). */
  almCommandStatus(): Promise<AlmStatus>;
  /** Links the app's own `alm` into Terminal's path, asking for the Mac password. Rejects with a Problem. */
  installAlmCommand(): Promise<AlmInstalled>;
  /** "Don't ask again" for **Install the alm command**. */
  /** "Don't ask again", for this mismatch only (`AlmStatus.mismatch`). */
  dismissAlmOffer(mismatch: string): Promise<void>;
  /** The project folder of the taskbag at `root` and whether its AI agents know about it. */
  agentStatus(root: string): Promise<AgentStatus>;
  /** Which agents a folder's instruction files tell about Allomos (Task-A05-bag963). */
  agentSetupOf(project: string): Promise<AgentStatus["setup"]>;
  /** Questions an agent asks about `project` with `alm confirm`, oldest first. */
  confirmRequests(project: string): Promise<ConfirmRequest[]>;
  /** What needs the person in the taskbag at `root`, one row per task, in the order of `alm human`
   * (decision 0028; Task-A01-oak609). `asked`: the plans waiting for a Go ahead now. */
  humanQueue(root: string, asked: AskedNow[]): Promise<QueueRow[]>;
  /** The For You window (Task-A01-oak609): opens it, or brings it forward, on this window's project in front. */
  openForYou(): Promise<void>;
  /** The For You window's project, for the window itself; null before it was opened once. */
  forYouProject(): Promise<ForYouProject | null>;
  /** Calls `handler` when the For You window is asked to show another project. */
  onForYouProject(handler: (project: ForYouProject) => void): Promise<() => void>;
  /** The For You window names itself (in the interface's language). */
  setForYouTitle(title: string): Promise<void>;
  /** What agents report about the jobs they do in `project` (`alm progress`, Task-A05-08). */
  progressReports(project: string): Promise<Progress[]>;
  /** The person closed a finished (or silent) report: remove it. */
  dismissProgress(project: string, id: string): Promise<void>;
  /** The person's answer to one of them. Rejects with a Problem when it is no longer waiting. */
  /** A Go ahead names the fingerprint of what the person was shown, so it counts only for that plan (Task-A03-37). */
  answerConfirm(project: string, id: string, yes: boolean, fingerprint?: string): Promise<void>;
  /** The open-folder flow's state for the taskbag at `root` (records the project folder when it is beside `.allomos/`). */
  projectSetup(root: string): Promise<SetupState>;
  /** Records `folder` as the project folder of the taskbag at `root`. Rejects with a Problem. */
  setProjectFolder(root: string, folder: string): Promise<SetupState>;
  /** Enables or disables File → Connect with the Agents… and File → Update the Taskbag…. */
  setConnectEnabled(enabled: boolean): Promise<void>;
}

/** The project the For You window shows (Task-A01-oak609). */
export interface ForYouProject {
  root: string;
  name: string | null;
}

export interface MenuTexts {
  file: string;
  newTab: string;
  newWindow: string;
  settings: string;
  openRecent: string;
  clearMenu: string;
  noRecent: string;
  connect: string;
  moveTasksIn: string;
  lan: string;
  /** View → For You (Task-A01-oak609). */
  forYou: string;
}

/** A window's tabs (Task-A01-marble320): what only the desktop app's windows do. */
export interface TabsMessenger {
  /** What this window opens with: its tabs, the one in front, and for the first window at start-up
   * what Allomos opens when it starts. */
  windowStart(): Promise<WindowStart>;
  /** This window's tabs now, in their order, and the one in front: the window is named after it,
   * and the windows and tabs are kept for the next start. */
  setWindowTabs(tabs: { root: string | null; name: string | null }[], active: number): Promise<void>;
  /** Dragging a tab like Chrome (Task-A01-fresco512): the tab showing `root` (null: the start page),
   * named `name`, was pulled out of the tab bar, held at (`grabX`, `grabY`) from the window's content
   * corner: it tears off and its window follows the pointer. False when it could not start. */
  dragTear(root: string | null, name: string | null, grabX: number, grabY: number): Promise<boolean>;
  /** The torn-off tab was let go: `moved`, it left this window (into another one, or a window of its
   * own); `home`, it stays (put back into this tab bar where the gap was, or this window moved
   * itself); `none`, no tab was being dragged. */
  dragEnd(): Promise<"moved" | "home" | "none">;
  /** Escape: the drag is called off, everything goes back. */
  dragCancel(): Promise<boolean>;
  /** A dragged tab is over this window's tab bar, at `x` from its left edge. */
  onTabHover(handler: (hover: { x: number; grab: number; root: string | null; name: string | null }) => void): Promise<() => void>;
  /** It left this window's tab bar. */
  onTabHoverEnd(handler: () => void): Promise<() => void>;
  /** It was let go on this window's tab bar: it joins where the gap was shown. */
  onTabDropHere(handler: (root: string | null) => void): Promise<() => void>;
  /** The drag of a tab from this window was called off: the tab comes back. */
  onDragCancelled(handler: () => void): Promise<() => void>;
  /** File → New Tab (null) or File → Open Recent (a folder no tab shows): a new tab in this window. */
  onTabOpen(handler: (folder: string | null) => void): Promise<() => void>;
  /** A tab of this window showing a taskbag asked for elsewhere comes to the front. */
  onTabSelect(handler: (index: number) => void): Promise<() => void>;
  /** Close this window (its last tab closed). */
  closeWindow(): Promise<void>;
}

/** The app's own Settings window (Task-A01-marble320). */
export interface AppSettingsMessenger {
  appSettings(): Promise<{ start_with: StartWith; auto_check: boolean; auto_download: boolean }>;
  setStartWith(choice: StartWith): Promise<void>;
  /** Check for updates automatically on or off (Task-A07-meter647). Rejects with a Problem. */
  setAutoCheck(on: boolean): Promise<void>;
  /** Download updates automatically on or off (Task-A07-trunk220). Rejects with a Problem. */
  setAutoDownload(on: boolean): Promise<void>;
  /** General → Model list address (A03-alto709): the address in use and Allomos's own. */
  modelsUrl(): Promise<{ url: string; default: string }>;
  /** Set the model list address; null goes back to Allomos's own. Rejects with a Problem. */
  setModelsUrl(url: string | null): Promise<void>;
  /** Settings → This computer (Task-A01-tail719): the signing key and the last checkpoint seen per project, matched to `folders` (the recent folders). */
  thisComputer(folders: string[]): Promise<ThisComputer>;
  /** Export public key…: asks where, then writes the public key file; false when the person cancelled. Rejects with a Problem. */
  exportPublicKey(suggestedName: string): Promise<boolean>;
  /** Replace key… (Task-A01-ring220): a new signing key; the old one retired in each taskbag of `folders` (the recent folders) that has it. Rejects with a Problem. */
  replaceKey(folders: string[]): Promise<KeyReplaced>;
  /** Whether Settings… was chosen while no window was open, so this new window shows the settings (Task-A05-cookie962); asking clears it. */
  takeSettingsRequest(): Promise<boolean>;
}

export const desktopTabs: TabsMessenger & AppSettingsMessenger = {
  windowStart: () => invoke<WindowStart>("window_start"),
  setWindowTabs: (tabs, active) => invoke<void>("set_window_tabs", { tabs, active }),
  dragTear: (root, name, grabX, grabY) => invoke<boolean>("drag_tear", { root, name, grabX, grabY }),
  dragEnd: () => invoke<"moved" | "home" | "none">("drag_end"),
  dragCancel: () => invoke<boolean>("drag_cancel"),
  onTabHover: (handler) =>
    getCurrentWebviewWindow().listen<{ x: number; grab: number; root: string | null; name: string | null }>("tab:hover", (e) => handler(e.payload)),
  onTabHoverEnd: (handler) => getCurrentWebviewWindow().listen("tab:hover-end", () => handler()),
  onTabDropHere: (handler) =>
    getCurrentWebviewWindow().listen<{ root: string | null }>("tab:drop-here", (e) => handler(e.payload.root)),
  onDragCancelled: (handler) => getCurrentWebviewWindow().listen("tab:drag-cancelled", () => handler()),
  onTabOpen: (handler) => getCurrentWebviewWindow().listen<string | null>("tab:open", (e) => handler(e.payload)),
  onTabSelect: (handler) => getCurrentWebviewWindow().listen<number>("tab:select", (e) => handler(e.payload)),
  closeWindow: () => invoke<void>("close_window"),
  appSettings: () => invoke<{ start_with: StartWith; auto_check: boolean; auto_download: boolean }>("app_settings"),
  setStartWith: (choice) => invoke<void>("set_start_with", { choice }),
  setAutoCheck: (on) => invoke<void>("set_auto_check", { on }),
  setAutoDownload: (on) => invoke<void>("set_auto_download", { on }),
  modelsUrl: () => invoke<{ url: string; default: string }>("models_url"),
  setModelsUrl: (url) => invoke<void>("set_models_url", { url }),
  thisComputer: (folders) => invoke<ThisComputer>("this_computer", { folders }),
  exportPublicKey: async (suggestedName) => {
    const path = await save({ defaultPath: suggestedName, filters: [{ name: "JSON", extensions: ["json"] }] });
    if (!path) return false;
    await invoke<void>("export_public_key", { path });
    return true;
  },
  replaceKey: (folders) => invoke<KeyReplaced>("replace_key", { folders }),
  takeSettingsRequest: () => invoke<boolean>("take_settings_request"),
};

/** Pairing (apps/desktop/src-tauri/src/pairing.rs, Task-A04-02-02): what the dialog shows. */
export interface PairingView {
  /** Devices waiting for an answer, and approved ones waiting for their code to be typed. */
  asking: { id: string; name: string; code: string | null; expires_in: number | null; tries_left: number | null }[];
  devices: { id: string; name: string; paired_at: string; last_seen: string | null }[];
}

/** "Allow devices on your network to view" (apps/desktop/src-tauri/src/lan.rs, Task-A04-02-01). */
export interface LanStatus {
  on: boolean;
  port: number | null;
  /** `https://<this computer's address>:<port>`; null without a network address. */
  url: string | null;
  qr_svg: string | null;
  fingerprint: string | null;
  default_port: number;
  error: string | null;
}

export const desktopMessenger: Messenger = {
  startupFolder: () => invoke<string | null>("startup_folder"),
  systemLanguages: () => invoke<string[]>("system_languages"),
  saveUiLanguage: (language) => invoke<void>("save_ui_language", { language }),
  async pickFolder(title, defaultPath) {
    const picked = await open({ directory: true, multiple: false, title, defaultPath });
    return typeof picked === "string" ? picked : null;
  },
  inspectFolder: (path) => invoke<FolderInfo>("inspect_folder", { path }),
  openTaskbag: (root) => invoke<Opened>("open_taskbag", { root }).then(withDecisions),
  taskbagStamp: (root) => invoke<string>("taskbag_stamp", { root }),
  appChanges: (taskbag) => invoke("app_changes", { taskbag }),
  shareAppChanges: (agent, taskbag, language) => invoke("share_app_changes", { agent, taskbag, language }),
  shareAppChangesRequest: (taskbag, language) => invoke<string>("share_app_changes_request", { taskbag, language }),
  showInFileManager: (root) => invoke<void>("show_in_file_manager", { root }),
  openTaskLink: (root, task, link) => invoke<void>("open_task_link", { root, task, link }),
  openAgentSession: (root, task) => invoke<void>("open_agent_session", { root, task }),
  createTaskbag: (root, name, language) => invoke<Opened>("create_taskbag", { root, name, language }),
  // Each tab's messenger reports it to its window, which tells the app (`WindowTabs`).
  setWindowProject: () => Promise.resolve(),
  async followTaskbag(root, handler) {
    const unlisten = await getCurrentWebviewWindow().listen<string>("taskbag:changed", (e) => {
      if (e.payload === root) handler();
    });
    try {
      await invoke<void>("follow_taskbag", { root });
    } catch (e) {
      unlisten();
      throw e;
    }
    return () => {
      unlisten();
      void invoke<void>("unfollow_taskbag", { root }).catch(() => undefined);
    };
  },
  showProjectElsewhere: (root) => invoke<boolean>("show_project_elsewhere", { root }),
  onWindowFocus: (handler) =>
    getCurrentWebviewWindow().onFocusChanged(({ payload }) => {
      if (payload) handler();
    }),
  // Menu events are sent to the window in front only (Task-A01-27), so each window listens for its own.
  onClearRecentMenu: (handler) => getCurrentWebviewWindow().listen("menu:clear_recent", () => handler()),
  setMenuTexts: (words) => invoke<void>("set_menu_texts", { words }),
  setRecentFolders: (folders) => invoke<void>("set_recent_folders", { folders }),
  onConnectMenu: (handler) => getCurrentWebviewWindow().listen("menu:connect", () => handler()),
  onMoveTasksInMenu: (handler) => getCurrentWebviewWindow().listen("menu:move_tasks_in", () => handler()),
  onLanMenu: (handler) => getCurrentWebviewWindow().listen("menu:lan_viewing", () => handler()),
  onSettingsMenu: (handler) => getCurrentWebviewWindow().listen("menu:settings", () => handler()),
  lanStatus: () => invoke<LanStatus>("lan_status"),
  setLanViewing: (on) => invoke<LanStatus>("set_lan_viewing", { on }),
  lanPairing: () => invoke<PairingView>("lan_pairing"),
  answerPairing: (id, approve) => invoke<PairingView>("answer_pairing", { id, approve }),
  removePairedDevice: (id) => invoke<PairingView>("remove_paired_device", { id }),
  onPairingChanged: (handler) => getCurrentWebviewWindow().listen("lan:pairing", () => handler()),
  moveTasksIn: (agent, taskbag, language, translate) =>
    invoke<void>("move_tasks_in", { agent, taskbag, language, translate: translate?.code ?? null, name: translate?.name ?? null }),
  moveTasksInRequest: (taskbag, language, translate) =>
    invoke<string>("move_tasks_in_request", { taskbag, language, translate: translate?.code ?? null, name: translate?.name ?? null }),
  translateTaskbag: (agent, taskbag, language, target, name) => invoke<void>("translate_taskbag", { agent, taskbag, language, target, name }),
  translateRequest: (taskbag, language, target, name) => invoke<string>("translate_request", { taskbag, language, target, name }),
  proceedTaskbag: (taskbag) => invoke<string>("proceed_taskbag", { taskbag }),
  proceedWithAgent: (agent, taskbag, request, quiet) => invoke<SessionTab | null>("proceed_with_agent", { agent, taskbag, request, quiet }),
  proceedRunMode: (id, agent, language) => invoke<string>("proceed_run_mode", { id, agent, language }),
  focusLaunchedTerminal: (tab) => invoke<boolean>("focus_launched_terminal", { tab }),
  proceedManualRequest: (request) => invoke<string>("proceed_manual_request", { request }),
  formerWorktree: (taskbag, folder, working) => invoke<FormerWorktree | null>("former_worktree", { taskbag, folder, working }),
  codeChanges: (taskbag, hashes) => invoke<CodeChanges>("code_changes", { taskbag, hashes }),
  evidenceScreenshot: (taskbag, task, file) => invoke<ArrayBuffer>("evidence_screenshot", { taskbag, task, file }),
  captureEvidenceScreen: (taskbag, task) => invoke<string>("capture_evidence_screen", { taskbag, task }),
  monitorRuns: (root) => invoke<unknown[]>("monitor_runs", { root }),
  monitorStart: (root, agents, every, quiet, iteration, sessions, difficulties, models, efforts) =>
    invoke<string>("monitor_start", { root, agents, every, quiet, iteration, sessions, difficulties, models, efforts }),
  agentModels: () => invoke<ModelsRead>("agent_models"),
  monitorAsk: (id, request) => invoke<void>("monitor_ask", { id, request }),
  monitorEndProcess: (pid) => invoke<void>("monitor_end_process", { pid }),
  monitorResume: (root) => invoke<string[]>("monitor_resume", { root }),
  monitorLast: (root) => invoke<unknown | null>("monitor_last", { root }),
  monitorAll: () => invoke<unknown[]>("monitor_all"),
  // Every window hears it (Task-A03-spider528).
  onMonitorsChanged: (handler) => getCurrentWebviewWindow().listen<unknown[]>("monitors:changed", (e) => handler(e.payload)),
  monitorOpen: (root) => invoke<void>("monitor_open", { root }),
  onMonitorsMenu: (handler) => getCurrentWebviewWindow().listen("menu:monitors", () => handler()),
  lastAgent: (root) => invoke<LastAgent | null>("last_agent", { root }),
  findAgents: () => invoke<Agent[]>("find_agents"),
  agentAccounts: () => invoke<AgentAccounts>("agent_accounts"),
  addAgentAccount: (agent, path, name) => invoke<AgentAccount>("add_agent_account", { agent, path, name }),
  connectAgents: (agents, project, taskbag, language) =>
    invoke<string[]>("connect_agents", { agents, project, taskbag, language }),
  manualRequest: (project, taskbag, language) => invoke<string>("manual_request", { project, taskbag, language }),
  copyText: (text) => invoke<void>("copy_text", { text }),
  buildApp: (agent, project, taskbag, language, description, quiet, discuss) =>
    invoke<void>("build_app", { agent, project, taskbag, language, description, quiet, discuss }),
  buildAppRequest: (project, taskbag, language, description, quiet, discuss) =>
    invoke<string>("build_app_request", { project, taskbag, language, description, quiet, discuss }),
  runModesText: (language) => invoke<string>("run_modes_text", { language }),
  codexRulesStatus: () => invoke<CodexRules>("codex_rules_status"),
  codexRulesApply: (root, action) => invoke<CodexRules>("codex_rules_apply", { root, action }),
  heartbeatHookStatus: (root) => invoke<HeartbeatHook>("heartbeat_hook_status", { root }),
  heartbeatHookApply: (root, action) => invoke<HeartbeatHook>("heartbeat_hook_apply", { root, action }),
  instructionFiles: (project) => invoke<InstructionFiles>("instruction_files", { project }),
  agentsSetUp: (taskbag) => invoke<string[]>("agents_set_up", { taskbag }),
  writeAgentFiles: (project) => invoke<string[]>("write_agent_files", { project }),
  agentStatus: (root) => invoke<AgentStatus>("agent_status", { root }),
  agentSetupOf: (project) => invoke<AgentStatus["setup"]>("agent_setup_of", { project }),
  versionCheck: (root) => invoke<VersionCheck | null>("version_check", { root }),
  moveTaskbagAside: (root) => invoke<Opened>("move_taskbag_aside", { root }),
  openDownloadPage: () => invoke<void>("open_download_page"),
  aboutInfo: () => invoke<AboutInfo>("about_info"),
  openWebsite: () => invoke<void>("open_website"),
  closeWindow: () => invoke<void>("close_window"),
  updateStatus: (asked) => invoke<UpdateStatus>("update_status", { asked }),
  updateProgress: () => invoke<number | null>("update_progress"),
  cancelUpdateDownload: () => invoke<boolean>("cancel_update_download"),
  skipUpdate: (version) => invoke<void>("skip_update", { version }),
  setUpdateItem: (text, action, enabled) => invoke<void>("set_update_item", { text, action, enabled }),
  restartToUpdate: () => invoke<void>("restart_to_update_now"),
  onUpdateReady: (handler) => getCurrentWebviewWindow().listen("update:ready", () => handler()),
  onUpdateFailed: (handler) => getCurrentWebviewWindow().listen<Problem>("update:failed", (e) => handler(e.payload)),
  onCheckUpdatesMenu: (handler) => getCurrentWebviewWindow().listen("menu:check_updates", () => handler()),
  almCommandStatus: () => invoke<AlmStatus>("alm_command_status"),
  installAlmCommand: () => invoke<AlmInstalled>("install_alm_command"),
  dismissAlmOffer: (mismatch) => invoke<void>("dismiss_alm_offer", { mismatch }),
  handoffSettings: (root) => invoke<HandoffSettings>("handoff_settings", { root }),
  setHandoffRules: (root, c) =>
    invoke<HandoffSettings>("set_handoff_rules", {
      root,
      quota: c.quota ?? null,
      context: c.context ?? null,
      writeWhen: c.writeWhen ?? null,
      agent: c.agent ?? null,
      clear: c.clear ?? false,
    }),
  heartbeatSettings: (root) => invoke<HeartbeatSettings>("heartbeat_settings", { root }),
  setHeartbeatSettings: (root, c) =>
    invoke<HeartbeatSettings>("set_heartbeat_settings", {
      root,
      interval: c.interval ?? null,
      lostAfter: c.lostAfter ?? null,
      pushWork: c.pushWork ?? null,
      clear: c.clear ?? false,
    }),
  fileSizeSettings: (root) => invoke<FileSizeSettings>("file_size_settings", { root }),
  setFileSizeSettings: (root, c) =>
    invoke<FileSizeSettings>("set_file_size_settings", { root, limit: c.limit ?? null, clear: c.clear ?? false }),
  newTaskSettings: (root) => invoke<NewTaskSettings>("new_task_settings", { root }),
  setNewTaskSettings: (root, waitForApproval) => invoke<NewTaskSettings>("set_new_task_settings", { root, waitForApproval }),
  riskSettings: (root) => invoke<RiskSettings>("risk_settings", { root }),
  setRiskSettings: (root, c) =>
    invoke<RiskSettings>("set_risk_settings", {
      root,
      rules: c.rules ?? null,
      highNeedsHumanCheck: c.highNeedsHumanCheck ?? null,
      highNeedsApproverMerge: c.highNeedsApproverMerge ?? null,
    }),
  auditSettings: (root) => invoke<AuditSettings>("audit_settings", { root }),
  setIdentity: (root, c) =>
    invoke<AuditSettings>("set_identity", {
      root,
      level: c.level ?? null,
      reauthenticate: c.reauthenticate ?? null,
      reason: c.reason ?? null,
    }),
  setSeparation: (root, on, reason) => invoke<AuditSettings>("set_separation", { root, on, reason: reason ?? null }),
  setRetention: (root, years, legalHold, reason) => invoke<AuditSettings>("set_retention", { root, years, legalHold, reason: reason ?? null }),
  setWitness: (root, c) =>
    invoke<AuditSettings>("set_witness", {
      root,
      on: c.on ?? null,
      service: c.service ?? null,
      second: c.second ?? null,
      when: c.when ?? null,
      confirmed: c.confirmed ?? false,
      reason: c.reason ?? null,
    }),
  showIdentitiesFile: () => invoke<void>("show_identities_file"),
  openStandardsMap: (language) => invoke<void>("open_standards_map", { language }),
  makeCheckpoint: (root) => invoke<AuditSettings>("make_checkpoint", { root }),
  witnessTick: (root) => invoke<unknown>("witness_tick", { root }),
  redactTask: (root, id, fields, reason, approvedBy) =>
    invoke<RedactDone>("redact_task", { root, id, fields, reason, approvedBy: approvedBy ?? null }),
  taskHistory: (root, id) => invoke<TaskHistory>("task_history", { root, id }),
  ownerName: () => invoke<string | null>("owner_name"),
  saveOwnerName: (name) => invoke<void>("save_owner_name", { name }),
  editTask: (root, id, edit) => invoke<TaskChange>("edit_task", { root, id, edit }),
  reviewAiDecisions: (root, id) => invoke<void>("review_ai_decisions", { root, id }),
  approveSelected: (root, checkIds, reviewIds) => invoke<void>("approve_selected", { root, checkIds, reviewIds }),
  approveTask: (root, id, shown, expires, ready) => invoke<void>("approve_task", { root, id, shown, expires, ready }),
  withdrawApproval: (root, id, reason) => invoke<void>("withdraw_approval", { root, id, reason }),
  nextIds: (root) => invoke<NextIds>("next_ids", { root }),
  addArea: (root, id, name) => invoke<Area>("add_area", { root, id, name }),
  addIteration: (root, iteration) => invoke<Iteration>("add_iteration", { root, iteration }),
  addTask: (root, task) => invoke<Task>("add_task", { root, task }),
  addIterationAndPlan: (root, task, iteration) => invoke<Task>("add_iteration_and_plan", { root, task, iteration }),
  renameArea: (root, id, name) => invoke<Area>("rename_area", { root, id, name }),
  changeIteration: (root, id, change) => invoke<Iteration>("change_iteration", { root, id, change }),
  deleteArea: (root, id) => invoke<void>("delete_area", { root, id }),
  deleteIteration: (root, id) => invoke<void>("delete_iteration", { root, id }),
  renameProject: (root, name) => invoke<string>("rename_project", { root, name }),
  projectFolders: (root) => invoke<ProjectFolderInfo[]>("project_folders", { root }),
  bindFolder: (root, path) => invoke<ProjectFolderInfo[]>("bind_folder", { root, path }),
  renameFolder: (root, name, newName) => invoke<ProjectFolderInfo[]>("rename_folder", { root, name, newName }),
  locateFolder: (root, name, path) => invoke<ProjectFolderInfo[]>("locate_folder", { root, name, path }),
  unbindFolder: (root, name) => invoke<ProjectFolderInfo[]>("unbind_folder", { root, name }),
  showFolderInFileManager: (root, name) => invoke<void>("show_folder_in_file_manager", { root, name }),
  setTaskLanguage: (root, value) => invoke<void>("set_task_language", { root, value }),
  changeLadder: (root, steps) => invoke<string[]>("change_ladder", { root, steps }),
  taskbagFormat: (root) => invoke<{ format: FormatState; current: string }>("taskbag_format", { root }),
  confirmRequests: (project) => invoke<ConfirmRequest[]>("confirm_requests", { project }),
  humanQueue: (root, asked) => invoke<QueueRow[]>("human_queue", { root, asked }),
  openForYou: () => invoke<void>("open_for_you"),
  forYouProject: () => invoke<ForYouProject | null>("for_you_project"),
  onForYouProject: (handler) => getCurrentWebviewWindow().listen<ForYouProject>("for_you:project", (e) => handler(e.payload)),
  setForYouTitle: (title) => invoke<void>("set_for_you_title", { title }),
  progressReports: (project) => invoke<Progress[]>("progress_reports", { project }),
  dismissProgress: (project, id) => invoke<void>("dismiss_progress", { project, id }),
  answerConfirm: (project, id, yes, fingerprint) =>
    invoke<void>("answer_confirm_request", { project, id, yes, fingerprint: fingerprint ?? null }),
  projectSetup: (root) => invoke<SetupState>("project_setup", { root }),
  setProjectFolder: (root, folder) => invoke<SetupState>("set_project_folder", { root, folder }),
  setConnectEnabled: (enabled) => invoke<void>("set_connect_enabled", { enabled }),
};
