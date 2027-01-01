// The desktop messenger: the only place the interface talks to Allomos's Rust side.
//
// Capability port interfaces live in `messengerPorts.ts` (re-exported here). The LAN browser
// companion (`lanMessenger.ts`) implements only `TaskbagMessenger`; this module implements the
// full `Messenger` (`TaskbagMessenger & DesktopMessenger`) plus `TabsMessenger & AppSettingsMessenger`
// over Tauri.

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
import type { FormerWorktree } from "./proceedFlow";
import type { CodeChanges } from "./evidenceFlow";
import { withDecisions } from "./stopFlow";
import type { QueueRow } from "./queueFlow";
import type { TaskChange } from "./taskChangeFlow";
import type { StartWith, WindowStart } from "./tabsFlow";
import type { AgentAccount, AgentAccounts, SessionTab } from "./monitorFlow";
import type { ModelsRead } from "./agentModelsFlow";
import type { SkillsRead } from "./skillsFlow";
import type {
  Agent,
  AgentStatus,
  AlmInstalled,
  AlmStatus,
  Area,
  AuditSettings,
  ConfirmRequest,
  FolderInfo,
  FormatState,
  HandoffSettings,
  InstructionFiles,
  Iteration,
  KeyReplaced,
  LastAgent,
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
} from "./types";
import type {
  AboutInfo,
  AppSettingsMessenger,
  ForYouProject,
  LanStatus,
  Messenger,
  PairingView,
  TabsMessenger,
} from "./messengerPorts";

export type * from "./messengerPorts";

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
  hasMagpieApp: () => invoke<boolean>("has_magpie_app"),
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
  proceedBrief: (taskbag, id) => invoke<string>("proceed_brief", { taskbag, id }),
  proceedWithAgent: (agent, taskbag, request, quiet) => invoke<SessionTab | null>("proceed_with_agent", { agent, taskbag, request, quiet }),
  proceedRunMode: (id, agent, language) => invoke<string>("proceed_run_mode", { id, agent, language }),
  focusLaunchedTerminal: (tab) => invoke<boolean>("focus_launched_terminal", { tab }),
  proceedManualRequest: (request) => invoke<string>("proceed_manual_request", { request }),
  reviewWithAgent: (agent, taskbag, request) => invoke<void>("review_with_agent", { agent, taskbag, request }),
  formerWorktree: (taskbag, folder, working) => invoke<FormerWorktree | null>("former_worktree", { taskbag, folder, working }),
  codeChanges: (taskbag, hashes) => invoke<CodeChanges>("code_changes", { taskbag, hashes }),
  evidenceScreenshot: (taskbag, task, file) => invoke<ArrayBuffer>("evidence_screenshot", { taskbag, task, file }),
  captureEvidenceScreen: (taskbag, task) => invoke<string>("capture_evidence_screen", { taskbag, task }),
  monitorRuns: (root) => invoke<unknown[]>("monitor_runs", { root }),
  monitorUntrustedDirs: (root, agents) => invoke<string[]>("monitor_untrusted_dirs", { root, agents }),
  openTrustTerminal: (dir, magpie) => invoke<void>("open_trust_terminal", { dir, magpie }),
  monitorStart: (root, agents, every, quiet, iteration, sessions, difficulties, models, efforts, testCommands) =>
    invoke<string>("monitor_start", { root, agents, every, quiet, iteration, sessions, difficulties, models, efforts, testCommands }),
  agentModels: () => invoke<ModelsRead>("agent_models"),
  skillsList: () => invoke<SkillsRead>("skills_list"),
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
  writeAgentFiles: (project, taskbag) =>
    invoke<string[]>("write_agent_files", { project, taskbag }),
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
