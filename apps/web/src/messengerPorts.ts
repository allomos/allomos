// Capability-domain messenger contracts (Task-A04-husky259):
//
// `TaskbagMessenger` is the cross-platform core shared by the desktop app and the LAN browser
// companion (`lanMessenger.ts`). Every other port (`WorkspaceMessenger`, `WindowMessenger`,
// `LanMessenger`, `MonitorMessenger`, `AgentMessenger`, `ProjectSettingsMessenger`,
// `UpdatesMessenger`, `TabsMessenger`, `AppSettingsMessenger`) is desktop-host-only, implemented
// by `messenger.ts` over Tauri. Components depend only on the smallest port(s) they use.
//
// Type-only module so Node tests and `lanMessenger.ts` import no Tauri runtime code.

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
import type { AskedNow, QueueRow } from "./queueFlow";
import type { TaskChange } from "./taskChangeFlow";
import type { StartWith, WindowStart } from "./tabsFlow";
import type { AgentAccount, AgentAccounts, SessionTab, TestCommands } from "./monitorFlow";
import type { ModelsRead } from "./agentModelsFlow";
import type { SkillsRead } from "./skillsFlow";
import type {
  Agent,
  AgentStatus,
  AlmInstalled,
  AlmStatus,
  AppChanges,
  Area,
  AuditSettings,
  ConfirmRequest,
  Edit,
  FolderInfo,
  FormatState,
  HandoffSettings,
  IdentityLevel,
  InstructionFiles,
  Iteration,
  IterationChange,
  KeyReplaced,
  LastAgent,
  NewIteration,
  NewTask,
  NextIds,
  Opened,
  Problem,
  Progress,
  RedactDone,
  SetupState,
  Task,
  TaskHistory,
  ThisComputer,
  UpdateStatus,
  VersionCheck,
  WitnessWhen,
} from "./types";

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
  | { action: "mode"; quiet: boolean }
  | { action: "test_commands"; settings: TestCommands };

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

/**
 * Cross-platform core taskbag read/write contract (shared by desktop and LAN browser companion).
 * `lanMessenger.ts` implements this port and nothing else.
 */
export interface TaskbagMessenger {
  openTaskbag(root: string): Promise<Opened>;
  /** A fingerprint of the taskbag's files; it changes whenever a file is written. */
  taskbagStamp(root: string): Promise<string>;
  /** One task's recorded changes, newest first (Task-A01-17). */
  taskHistory(root: string, id: string): Promise<TaskHistory>;
  /** The taskbag's bound project folders, each with whether it is found (Task-A01-sketch327). */
  projectFolders(root: string): Promise<ProjectFolderInfo[]>;
  /** The person's name the app records its task changes under; null until it has been asked (Task-A01-18). */
  ownerName(): Promise<string | null>;
  /** Keeps the person's name in the app's settings. Rejects with a Problem. */
  saveOwnerName(name: string): Promise<void>;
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
   * Adds an area, an iteration or a task under the saved name, by the same rule as `alm add`
   * (a task with an iteration is then planned, as `alm plan`), under the taskbag's lock, recorded
   * in its history.
   */
  addArea(root: string, id: string | null, name: string): Promise<Area>;
  addIteration(root: string, iteration: NewIteration): Promise<Iteration>;
  addTask(root: string, task: NewTask): Promise<Task>;
  /**
   * The task pane's "New…" iteration (Task-A01-39): adds the iteration as `alm add iteration`,
   * then plans task `task` in it as `alm plan`, under one lock (two events).
   */
  addIterationAndPlan(root: string, task: string, iteration: NewIteration): Promise<Task>;
  /**
   * Renames an area, changes an iteration, or deletes either (Task-A01-29), under the saved name,
   * under the taskbag's lock, recorded in its history.
   */
  renameArea(root: string, id: string, name: string): Promise<Area>;
  changeIteration(root: string, id: string, change: IterationChange): Promise<Iteration>;
  deleteArea(root: string, id: string): Promise<void>;
  deleteIteration(root: string, id: string): Promise<void>;
}

/** Local filesystem, project workspace, desktop-only task approvals, evidence, and app-change sharing. */
export interface WorkspaceMessenger {
  /** A folder picker; `defaultPath` is where it starts (Task-A03-oven548). Returns null if cancelled. */
  pickFolder(title: string, defaultPath?: string): Promise<string | null>;
  inspectFolder(path: string): Promise<FolderInfo>;
  /**
   * Rejects with a Problem (see types.ts) when the taskbag cannot be created. In a folder that
   * looks empty it also writes README-allomos.md in `language` (`readme_added` says so).
   */
  createTaskbag(root: string, name: string, language: string): Promise<Opened>;
  /** Show the taskbag's folder in Finder or Explorer. Rejects with a Problem on failure. */
  showInFileManager(root: string): Promise<void>;
  /**
   * Opens a link from task `task`'s description: a web page, or a text file inside the project
   * (such as the task's card) in the user's editor. Rejects with a Problem for anything else.
   */
  openTaskLink(root: string, task: string, link: string): Promise<void>;
  /** Puts `text` on the clipboard. Rejects with a Problem. */
  copyText(text: string): Promise<void>;
  /** Calls `handler` soon after a file of the taskbag at `root` changes (Task-A03-spider528),
   * until the returned function is called. */
  followTaskbag(root: string, handler: () => void): Promise<() => void>;
  /** When another tab or window already shows `root`, brings it forward and resolves to true. */
  showProjectElsewhere(root: string): Promise<boolean>;
  /** The IDs the New forms suggest: the next free area, iteration, and task in each area (Task-A01-19). */
  nextIds(root: string): Promise<NextIds>;
  /**
   * Approve task `id`'s plan from the task pane (Task-A01-baker800), like `alm approve`, channel
   * app. Desktop only.
   */
  approveTask(root: string, id: string, shown: string, expires: string | null, ready: boolean): Promise<void>;
  /** Withdraw approval `id`, with why (Task-A01-baker800), like `alm withdraw --why`. Desktop only. */
  withdrawApproval(root: string, id: string, reason: string): Promise<void>;
  /** Renames the project, as `alm project --name` (Task-A05-chalk937); resolves to the saved name. */
  renameProject(root: string, name: string): Promise<string>;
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
  /** The taskbag's format compared with this Allomos's, connected or not. */
  taskbagFormat(root: string): Promise<{ format: FormatState; current: string }>;
  /** Update the taskbag… on an older Allomos's taskbag (Task-A01-45): rename it aside and create a new,
   * empty one in its place; the new one, loaded. */
  moveTaskbagAside(root: string): Promise<Opened>;
  appChanges(taskbag: string): Promise<AppChanges>;
  shareAppChanges(agent: string, taskbag: string, language: string): Promise<void>;
  shareAppChangesRequest(taskbag: string, language: string): Promise<string>;
  /** The Evidence screen's What changed (Task-A01-hyena938): recorded commits' first lines and changed files. */
  codeChanges(taskbag: string, hashes: string[]): Promise<CodeChanges>;
  /** A failed check's screenshot (Task-A01-fondue470): the picture's bytes, read from `evidence/`. */
  evidenceScreenshot(taskbag: string, task: string, file: string): Promise<ArrayBuffer>;
  /** Send back… with this screen attached (Task-A01-music456): captures the asking window into `evidence/`. */
  captureEvidenceScreen(taskbag: string, task: string): Promise<string>;
}

/** Desktop window chrome, menus, locale sync, About window, and For You window. */
export interface WindowMessenger {
  /** A folder given when Allomos was started, if any. Rejects with a Problem when the given path is not a folder. */
  startupFolder(): Promise<string | null>;
  /** The computer's preferred languages, most preferred first. */
  systemLanguages(): Promise<string[]>;
  /** Saves the interface language, so `alm task-language` can tell agents which language to write tasks in. */
  saveUiLanguage(language: string): Promise<void>;
  /** Tells the window which project this tab shows (null: none), so the window is named after it. */
  setWindowProject(root: string | null, name: string | null): Promise<void>;
  /** Calls `handler` when this window comes to the front. */
  onWindowFocus(handler: () => void): Promise<() => void>;
  /** Enables or disables File → Connect with the Agents… and File → Update the Taskbag…. */
  setConnectEnabled(enabled: boolean): Promise<void>;
  /** Puts the app menu's words in the interface's language. */
  setMenuTexts(texts: MenuTexts): Promise<void>;
  /** Shows these folders, newest first, under File → Open Recent. */
  setRecentFolders(folders: string[]): Promise<void>;
  /** Calls `handler` when File → Open Recent → Clear Menu is chosen. */
  onClearRecentMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when File → Connect with the Agents… is chosen. */
  onConnectMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when File → Update the Taskbag… is chosen (Task-A00-30, Task-A01-45). */
  onMoveTasksInMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when File → Devices on Your Network… is chosen (Task-A04-02-01). */
  onLanMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when Settings… is chosen (Task-A05-cookie962): the settings dialog, at its Allomos group. */
  onSettingsMenu(handler: () => void): Promise<() => void>;
  /** Calls `handler` when the View menu's Running Monitors item is chosen (Task-A03-motor529). */
  onMonitorsMenu(handler: () => void): Promise<() => void>;
  /** The About window (Task-A07-28): the app's name and version. */
  aboutInfo(): Promise<AboutInfo>;
  /** The About window's link: www.allomos.com in the default browser. */
  openWebsite(): Promise<void>;
  /** Close the calling window (the About window's Escape key). */
  closeWindow(): Promise<void>;
  /** The For You window (Task-A01-oak609): opens it, or brings it forward, on this window's project in front. */
  openForYou(): Promise<void>;
  /** The For You window's project, for the window itself; null before it was opened once. */
  forYouProject(): Promise<ForYouProject | null>;
  /** Calls `handler` when the For You window is asked to show another project. */
  onForYouProject(handler: (project: ForYouProject) => void): Promise<() => void>;
  /** The For You window names itself (in the interface's language). */
  setForYouTitle(title: string): Promise<void>;
}

/** LAN companion server and device pairing control (desktop only). */
export interface LanMessenger {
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
}

/** Background `alm monitor` runs, agent model lists, Codex rules, and heartbeat hooks (desktop only). */
export interface MonitorMessenger {
  /** Monitor ready tasks (Task-A03-cow112): the runs of the taskbag at `root`, as `alm monitor status --json` lists them. */
  monitorRuns(root: string): Promise<unknown[]>;
  /** The folders the chosen Claude agents do not permanently trust (Task-A03-coach646): each of
   * `agents` is a monitor agent id (an extra account's `claude_cli:<id>` reads its own folder). */
  monitorUntrustedDirs(root: string, agents: string[]): Promise<string[]>;
  /** Opens a terminal in `dir` running `magpie claude run` (magpie) or `claude` to trust it
   * permanently (Task-A03-coach646). */
  openTrustTerminal(dir: string, magpie: boolean): Promise<void>;
  /** Starts a run with the app's own `alm monitor start`; resolves with its ID. Rejects with a Problem. */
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
    testCommands?: TestCommands,
  ): Promise<string>;
  /** The online model list (A03-alto709), read now from the web; this computer's copy when offline. Never rejects. */
  agentModels(): Promise<ModelsRead>;
  /** Leaves a request for run `id`: check now, stop, undo the stop, a new frequency, these agents. */
  monitorAsk(id: string, request: MonitorRequest): Promise<void>;
  /** Ends an `alm monitor run` process whose record is missing (it cannot see a request). */
  monitorEndProcess(pid: number): Promise<void>;
  /** Starts again the project's runs that stopped without ending, from their saved settings (A03-pocket537). */
  monitorResume(root: string): Promise<string[]>;
  /** The project's last run as its file on this computer keeps it (`ended` in ms), or null. */
  monitorLast(root: string): Promise<unknown | null>;
  /** The Monitors list (Task-A03-motor529): every run this computer runs, in every project. */
  monitorAll(): Promise<unknown[]>;
  /** Calls `handler` with the runs as `monitorAll` lists them whenever they change (Task-A03-spider528). */
  onMonitorsChanged(handler: (runs: unknown[]) => void): Promise<() => void>;
  /** The list's Open: the project of the taskbag at `root` opens in a window. Rejects with a Problem. */
  monitorOpen(root: string): Promise<void>;
  /** Allomos's rules for Codex on this computer (Task-A03-pier032): read only, for Monitor ready tasks…. */
  codexRulesStatus(): Promise<CodexRules>;
  /** Add, update or remove Allomos's rules for Codex, recorded in the taskbag at `root`. */
  codexRulesApply(root: string, action: "install" | "remove"): Promise<CodexRules>;
  /** The automatic heartbeat hook in the project folder of the taskbag at `root` (Task-A03-drama327). */
  heartbeatHookStatus(root: string): Promise<HeartbeatHook>;
  /** Add or remove the automatic heartbeat hook, recorded in the taskbag at `root`. */
  heartbeatHookApply(root: string, action: "install" | "remove"): Promise<HeartbeatHook>;
}

/** Local AI agents, terminal sessions, setup, move-in/translate, build-app, proceed/takeover, confirm/progress (desktop only). */
export interface AgentMessenger {
  /** Reopens the session task `task` records (Task-A03-hive049). Rejects with a Problem when unavailable. */
  openAgentSession(root: string, task: string): Promise<void>;
  /** Whether the Magpie Claude desktop app is on this computer; false outside macOS (Task-A03-owl401). */
  hasMagpieApp(): Promise<boolean>;
  /** The agent `alm` last ran under for a task in the taskbag at `root`, from its events (Task-A03-27). */
  lastAgent(root: string): Promise<LastAgent | null>;
  /** The AI agents on this computer that can be asked to add Allomos's instructions. */
  findAgents(): Promise<Agent[]>;
  /** The extra accounts of the terminal agents, and each agent's default folder (Task-A03-oven548). */
  agentAccounts(): Promise<AgentAccounts>;
  /** Adds an account of an agent: the folder it keeps its settings in, and the name given to it. */
  addAgentAccount(agent: string, path: string, name: string): Promise<AgentAccount>;
  /** Opens each agent in `project` with its request typed in. Resolves to the ones that opened. */
  connectAgents(agents: string[], project: string, taskbag: string, language: string): Promise<string[]>;
  /** The Manual choice (Task-A05-06): the request automatic sending would type in, to copy. */
  manualRequest(project: string, taskbag: string, language: string): Promise<string>;
  /** Whether `project` has AGENTS.md and CLAUDE.md. */
  instructionFiles(project: string): Promise<InstructionFiles>;
  /** The entries under `## Agents set up` in the taskbag's project notes (Task-A03-24). */
  agentsSetUp(taskbag: string): Promise<string[]>;
  /** Writes Allomos's section into the project's AGENTS.md and CLAUDE.md; resolves to the files changed. */
  writeAgentFiles(project: string, taskbag: string): Promise<string[]>;
  /** Whether the project of the taskbag at `root` is up to date with this Allomos; null until an agent is connected. */
  versionCheck(root: string): Promise<VersionCheck | null>;
  /** The project folder of the taskbag at `root` and whether its AI agents know about it. */
  agentStatus(root: string): Promise<AgentStatus>;
  /** Which agents a folder's instruction files tell about Allomos (Task-A05-bag963). */
  agentSetupOf(project: string): Promise<AgentStatus["setup"]>;
  /** The open-folder flow's state for the taskbag at `root`. */
  projectSetup(root: string): Promise<SetupState>;
  /** Records `folder` as the project folder of the taskbag at `root`. Rejects with a Problem. */
  setProjectFolder(root: string, folder: string): Promise<SetupState>;
  /** Update the taskbag… (Task-A01-45): opens `agent` with the move-in/update request typed in. */
  moveTasksIn(agent: string, taskbag: string, language: string, translate: TranslateTo | null): Promise<void>;
  /** Update the taskbag… with Manual: the same request, to copy. */
  moveTasksInRequest(taskbag: string, language: string, translate: TranslateTo | null): Promise<string>;
  /** Translate the taskbag… (Task-A05-board831): opens `agent` with the translate request typed in. */
  translateTaskbag(agent: string, taskbag: string, language: string, target: string, name: string): Promise<void>;
  /** Translate the taskbag… with Manual: the same request, to copy. */
  translateRequest(taskbag: string, language: string, target: string, name: string): Promise<string>;
  /** Work on it… (Task-A03-galley051): the taskbag's path as passed to `--taskbag`. */
  proceedTaskbag(taskbag: string): Promise<string>;
  /** Work on it… / Take over… (Task-A03-iron206): write the task's instruction file before the
  * claim and return its path — the request names it directly; `alm claim` completes the same file. */
  proceedBrief(taskbag: string, id: string): Promise<string>;
  /** Work on it…: opens `agent` in the project folder with `request` typed in. */
  proceedWithAgent(agent: string, taskbag: string, request: string, quiet: boolean): Promise<SessionTab | null>;
  /** The online prompt library (A03-donkey561), read now from the web; this computer's copy when offline or when the format is newer. Never rejects. */
  skillsList(): Promise<SkillsRead>;
  /** Work on it… / Take over… (Task-A03-elixir571): the quiet-mode paragraph worded as the monitor words it. */
  proceedRunMode(id: string, agent: string, language: string): Promise<string>;
  /** Focus the Terminal tab returned by Work on it…; false when no longer available. */
  focusLaunchedTerminal(tab: SessionTab): Promise<boolean>;
  /** Work on it… with Manual: `request` as the person copies it. */
  proceedManualRequest(request: string): Promise<string>;
  /** Code Review… (Task-A03-oar836): opens `agent` in the project folder with the final review
  * `request` typed in, with normal permissions (never quiet mode). */
  reviewWithAgent(agent: string, taskbag: string, request: string): Promise<void>;
  /** Take over… (Task-A01-flag101): the former holder's worktree on `working`, or null. */
  formerWorktree(taskbag: string, folder: string | null, working: string): Promise<FormerWorktree | null>;
  /** Build a new app… (Task-A03-25-02): opens `agent` in `project` with the goal prompt typed in. */
  buildApp(agent: string, project: string, taskbag: string, language: string, description: string, quiet: boolean, discuss: boolean): Promise<void>;
  /** Build a new app… with Manual: the same request, to copy. */
  buildAppRequest(project: string, taskbag: string, language: string, description: string, quiet: boolean, discuss: boolean): Promise<string>;
  /** The explanation of quiet and normal mode (`alm guide run-modes`, the person's part), as Markdown. */
  runModesText(language: string): Promise<string>;
  /** Questions an agent asks about `project` with `alm confirm`, oldest first. */
  confirmRequests(project: string): Promise<ConfirmRequest[]>;
  /** The person's answer to a confirm request; rejects with a Problem when no longer waiting. */
  answerConfirm(project: string, id: string, yes: boolean, fingerprint?: string): Promise<void>;
  /** What needs the person in the taskbag at `root`, in the order of `alm human` (Task-A01-oak609). */
  humanQueue(root: string, asked: AskedNow[]): Promise<QueueRow[]>;
  /** What agents report about the jobs they do in `project` (`alm progress`, Task-A05-08). */
  progressReports(project: string): Promise<Progress[]>;
  /** The person closed a finished (or silent) report: remove it. */
  dismissProgress(project: string, id: string): Promise<void>;
}

/** Taskbag-level settings: handoff, heartbeat, file size, new tasks, risk management, and audit (desktop only). */
export interface ProjectSettingsMessenger {
  handoffSettings(root: string): Promise<HandoffSettings>;
  /** Changes the project's handoff rules, or one agent's override; resolves to the settings as saved. */
  setHandoffRules(
    root: string,
    change: { quota?: string; context?: string; writeWhen?: string; agent?: string; clear?: boolean },
  ): Promise<HandoffSettings>;
  /** Project settings → Heartbeat (Task-A01-osprey500): the heartbeat interval and the lost limit. */
  heartbeatSettings(root: string): Promise<HeartbeatSettings>;
  /** Changes them (whole minutes), or resets both to defaults (`clear`). */
  setHeartbeatSettings(root: string, change: { interval?: string; lostAfter?: string; pushWork?: boolean; clear?: boolean }): Promise<HeartbeatSettings>;
  /** Project settings → File size (Task-A03-dapper008): the line limit for source files. */
  fileSizeSettings(root: string): Promise<FileSizeSettings>;
  /** Changes it (whole number of lines), or resets to default (`clear`). */
  setFileSizeSettings(root: string, change: { limit?: string; clear?: boolean }): Promise<FileSizeSettings>;
  /** Project settings → Tasks (Task-A00-wheat560): whether new tasks wait for the approver. */
  newTaskSettings(root: string): Promise<NewTaskSettings>;
  /** Turns it on or off; resolves to the setting as saved. */
  setNewTaskSettings(root: string, waitForApproval: boolean): Promise<NewTaskSettings>;
  /** Project settings → Risk management (decision 0027 § 6, Task-A01-beetle749). */
  riskSettings(root: string): Promise<RiskSettings>;
  /** Changes project risk rules and high-risk limits; resolves to the settings as saved. */
  setRiskSettings(root: string, change: { rules?: string[]; highNeedsHumanCheck?: boolean; highNeedsApproverMerge?: boolean }): Promise<RiskSettings>;
  /** Project settings → Audit (Task-A01-frolic587): the identity level and audit settings. */
  auditSettings(root: string): Promise<AuditSettings>;
  /** Changes the identity level, as `alm audit-settings`. */
  setIdentity(root: string, change: { level?: IdentityLevel; reauthenticate?: boolean; reason?: string }): Promise<AuditSettings>;
  /** Turns separation of duties on or off, as `alm audit-settings --separation-of-duties`. */
  setSeparation(root: string, on: boolean, reason?: string): Promise<AuditSettings>;
  /** Sets the retention period (null: forever) and the legal hold. */
  setRetention(root: string, years: number | null, legalHold: boolean, reason?: string): Promise<AuditSettings>;
  /** Turns the outside witness on or off, or changes its services (Task-A01-wood982). */
  setWitness(root: string, change: { on?: boolean; service?: string; second?: string; when?: WitnessWhen; confirmed?: boolean; reason?: string }): Promise<AuditSettings>;
  /** The window's clock for the outside witness's daily checkpoint (Task-A01-bake791). */
  witnessTick(root: string): Promise<unknown>;
  /** Shows the folder holding `identities.json` (who is behind this computer's pseudonyms). */
  showIdentitiesFile(): Promise<void>;
  /** Opens the user guide's standards map (Task-A01-gnome953) in the default browser. */
  openStandardsMap(language: string): Promise<void>;
  /** Project settings → Audit → Make a checkpoint now (Task-A01-tail719), as `alm checkpoint`. */
  makeCheckpoint(root: string): Promise<AuditSettings>;
  /** Project settings → Audit → Remove personal details… (Task-A01-tail719), as `alm redact`. */
  redactTask(root: string, id: string, fields: string[], reason: string, approvedBy?: string): Promise<RedactDone>;
}

/** App self-updates and `alm` CLI installation (desktop only). */
export interface UpdatesMessenger {
  /** Opens the page where a newer Allomos is downloaded, in the web browser. */
  openDownloadPage(): Promise<void>;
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
  /** The update menu item's words, what it does when chosen, and whether it can be chosen now. */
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
  /** "Don't ask again", for this mismatch only (`AlmStatus.mismatch`). */
  dismissAlmOffer(mismatch: string): Promise<void>;
}

/** All desktop-host-only capability ports combined (omitted on the LAN browser companion). */
export type DesktopMessenger = WorkspaceMessenger &
  WindowMessenger &
  LanMessenger &
  MonitorMessenger &
  AgentMessenger &
  ProjectSettingsMessenger &
  UpdatesMessenger;

/** Full desktop messenger: cross-platform taskbag operations plus all desktop-host capabilities. */
export type Messenger = TaskbagMessenger & DesktopMessenger;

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
  /** The torn-off tab was let go: `moved`, `home`, or `none`. */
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
  /** Settings → This computer (Task-A01-tail719): the signing key and the last checkpoint seen per project. */
  thisComputer(folders: string[]): Promise<ThisComputer>;
  /** Export public key…: asks where, then writes the public key file; false when cancelled. */
  exportPublicKey(suggestedName: string): Promise<boolean>;
  /** Replace key… (Task-A01-ring220): a new signing key; the old one retired in each taskbag of `folders`. */
  replaceKey(folders: string[]): Promise<KeyReplaced>;
  /** Whether Settings… was chosen while no window was open, so this new window shows the settings. */
  takeSettingsRequest(): Promise<boolean>;
}
