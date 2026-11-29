import { useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, ReactNode, RefObject } from "react";
import { LANGUAGES, LANGUAGE_NAMES, TaskLanguageProvider, useI18n, useTaskT } from "./i18n";
import type { Language, Message } from "./i18n";
import { usePaced } from "./usePaced";
import { followPace } from "./paceFlow";
import type { ConnectResult } from "./AgentsPanel";
import { ConfirmDialog } from "./ConfirmDialog";
import { ProgressDialog } from "./ProgressDialog";
import { SetupWizard } from "./SetupWizard";
import { BuildAppDialog } from "./BuildAppDialog";
import { AppSharingNotice } from "./AppSharingNotice";
import { MoveCardsDialog } from "./MoveCardsDialog";
import { ProceedDialog } from "./ProceedDialog";
import { HandoverDialog } from "./HandoverDialog";
import { cardRows, cardsNotice, oldHandoffs, tasksInStart } from "./moveCardsFlow";
import type { MoveIn } from "./moveCardsFlow";
import { directStep, neverConnected, newFiles, stillMissing } from "./setupFlow";
import { outdatedFiles, upgradeFrom } from "./versionFlow";
import { UpdateTaskbagNotice } from "./UpdateTaskbagNotice";
import { almDismissFor, almOffer } from "./almOfferFlow";
import { UPDATE_LOOK_MS, updateMenuItem, updateNote } from "./updateFlow";
import { SettingsDialog } from "./SettingsDialog";
import { LanDialog } from "./LanDialog";
import { setKeys, toggleKey, visibleItems } from "./foldFlow";
import { JUMP_EVENT, JUMP_KEY, jumpIsFor, takeJump, type IterationJump } from "./iterationJumpFlow";
import { TASK_JUMP_EVENT, TASK_JUMP_KEY, taskJumpIsFor, takeTaskJump, type TaskJump } from "./taskJumpFlow";
import { groupCount } from "./groupCountFlow";
import { collapsedWhileSearching, searchGroups, searchTerms, taskMatches } from "./searchFlow";
import { ListBanners, RefreshLine, SearchBox, isSearchShortcut } from "./Search";
import { whatChanged, type Refreshed } from "./refreshFlow";
import { withTaskChange, type TaskChange } from "./taskChangeFlow";
import {
  allTicked,
  filterGroups,
  hiddenByFilter,
  hiddenText,
  decorated,
  isAll,
  readFilter,
  storeFilter,
  stopFacts,
  type StopFact,
  tableFilter,
  withBlocked,
  presetFilter,
  taskListBanners,
  type Hidden,
  type StateFilter,
} from "./stopFlow";
import { useFold } from "./useFold";
import { keepTaskOrder, parseSort, sortTasks, type Sort } from "./sortFlow";
import { depTreeRows, parseDepTree, type TreeRow } from "./depTreeFlow";
import { SortMenu } from "./SortMenu";
import { FilterMenu } from "./FilterMenu";
import { BrandMark } from "./BrandMark";
import { PaneResizer } from "./PaneResizer";
import { PANE_WIDTH_KEY, parsePaneRatio } from "./paneWidthFlow";
import { WhoLine } from "./WhoForm";
import { afterClick } from "./paneFlow";
import { projectFolder } from "./paths";
import { RecentDialog } from "./RecentDialog";
import { keepListed, noteOpened, readRecent, readRecentInfo, RECENT_INFO_KEY, RECENT_KEY, RECENT_MAX, type RecentInfoMap } from "./recentFlow";
import { TaskPane } from "./TaskPane";
import { askedNow } from "./queueFlow";
import { TaskRow, type TreeMark } from "./TaskRow";
import { CreateForm, type AddRequest } from "./CreateForm";
import { baseChoice, type Creating } from "./createFlow";
import { GroupEditForm } from "./GroupEditForm";
import { folderFilterValue, keepFolder, newTaskFolders, readFolderFilter, showFolders, type FolderInfo } from "./folderFlow";
import { toIterationChange, type Editing, type GroupDraft } from "./groupEditFlow";
import { iterationPlaces } from "./iterationPlace";
import { MonitorControl, useMonitor } from "./Monitor";
import { MonitorDialog } from "./MonitorDialog";
import { readyTasks, type OpenedFrom } from "./monitorFlow";
import type { AppSettingsMessenger, Messenger } from "./messenger";
import { evidenceReader } from "./evidenceFlow";
import { intervalMinutes, lostAfterMinutes } from "./heartbeatFlow";
import { TabActive } from "./tabActive";
import type { TabStart } from "./tabsFlow";
import { isProblem, type AlmStatus, type UpdateStatus, type Edit, type InstructionFiles, type Issue, type Iteration, type NewIteration, type NextIds, type Opened, type Problem, type SetupState, type Task, type TaskHistory } from "./types";

/** The file manager's name on this computer, for the button's words. */
const FILE_MANAGER_KEY = /Mac/.test(navigator.userAgent)
  ? "top.show_in_finder"
  : /Windows/.test(navigator.userAgent)
    ? "top.show_in_explorer"
    : "top.show_in_files";

const LAST_ROOT_KEY = "allomos.lastRoot";
/** Recently opened project folders, newest first, for File → Open Recent. */

function saveRecentInfo(info: RecentInfoMap) {
  try {
    localStorage.setItem(RECENT_INFO_KEY, JSON.stringify(info));
  } catch {
    /* storage unavailable: the dialog shows folder names only */
  }
}

function saveRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable: the menu still shows this session's list */
  }
  saveRecentInfo(keepListed(readRecentInfo(), list));
}
/** After agents are connected: how often, and for how long, the window looks for a new AGENTS.md
 * or CLAUDE.md, to say that running agent sessions have not read it (Task-A05-03). */
const WATCH_FILES_MS = 2000;
const WATCH_FILES_FOR_MS = 30 * 60 * 1000;
/** How often an open project asks whether the outside witness's daily checkpoint is due
 * (Task-A01-bake791); the app decides from the last checkpoint's time, as `alm` does. */
const WITNESS_TICK_MS = 5 * 60 * 1000;

/** A banner's text: an interface message, or a problem sent by Rust. */
type Note = Message | { problem: Problem } | { text: ReactNode };

function errorNote(e: unknown): Note {
  return isProblem(e) ? { problem: e } : { key: "error.unexpected", params: { detail: String(e) } };
}

/** The companion page in a phone's or another computer's browser (Task-A04-02-03): the taskbag
 * the desktop app shows, read through its local server, and the computer's name. */
export interface Companion {
  root: string;
  computer: string;
  /** Back to the list of the desktop app's open taskbags, when it has more than one. */
  onOthers?: () => void;
}

/** Without tabs (the companion page's App gets its taskbag instead): as at start-up. */
const AT_STARTUP: TabStart = { how: "startup", startWith: "last" };

/** One tab's view (Task-A01-marble320): `start` says what the tab opens with. */
export function App({
  messenger,
  companion,
  settings,
  start = AT_STARTUP,
}: {
  messenger: Messenger;
  companion?: Companion;
  /** The settings dialog's Allomos group (the desktop app's own settings). */
  settings?: AppSettingsMessenger;
  start?: TabStart;
}) {
  const { t, problem, language } = useI18n();
  const active = useContext(TabActive);
  const [opened, keepOpened] = useState<Opened | null>(null);
  // Decision 0026: blocked is worked out from blockers when the taskbag is read, never stored.
  const setOpened = (o: Opened | null) => keepOpened(o && withBlocked(o));
  /** A kept or moved tab's taskbag is still opening: until then the tab keeps the label it came
   * with, instead of showing the start page's for a moment (Task-A01-banjo884). */
  const [opening, setOpening] = useState(start.how === "restore" || start.how === "moved");
  const openedRef = useRef(opened);
  openedRef.current = opened;
  /** The setup wizard (Task-A05-03): at step 1, at step 2 for a folder without `.allomos`, or at
   * step 3 or 4 for the open taskbag. `n` counts openings, so each starts fresh. */
  const [wizard, setWizard] = useState<{ folder?: string; resume?: { root: string; at: 3 | 4; project?: string }; n: number } | null>(
    null,
  );
  const openWizard = useCallback(
    (how: { folder?: string; resume?: { root: string; at: 3 | 4; project?: string } }) => setWizard((w) => ({ ...how, n: (w?.n ?? 0) + 1 })),
    [],
  );
  const [notices, setNotices] = useState<Note[]>([]);
  /** The start page's Build a new app… dialog (Task-A03-25-02). */
  const [building, setBuilding] = useState(false);
  /** Update the taskbag… is open (Task-A00-30, Task-A01-45): a notice's button or File → Update the
   * Taskbag…; `moveIn`: for an older taskbag renamed aside, otherwise for card files; `section`: the
   * instruction files whose Allomos section is out of date (Task-A03-27). */
  const [movingCards, setMovingCards] = useState<{ moveIn: MoveIn | null; section: string | null; upgrade: string | null } | null>(null);
  // The update notice says the taskbag is from an older Allomos; the problem list then leaves it out.
  const [olderShown, setOlderShown] = useState(false);
  const [error, setError] = useState<Note | null>(null);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const changeRecent = useCallback((change: (list: string[]) => string[]) => {
    setRecent((list) => {
      const next = change(list).slice(0, RECENT_MAX);
      saveRecent(next);
      return next;
    });
  }, []);
  const noteText = (n: Note) => ("problem" in n ? problem(n.problem) : "text" in n ? n.text : t(n.key, n.params));

  /** Back to the start page: no taskbag open, and none to reopen at the next start. */
  const closeTaskbag = () => {
    setOpened(null);
    setSetup(null);
    setNotices([]);
    setError(null);
    try {
      localStorage.removeItem(LAST_ROOT_KEY);
    } catch {
      /* storage unavailable: nothing to forget */
    }
  };

  /** Counts openings, so opening the same folder again reads its setup again (the wizard may be due). */
  const [openings, setOpenings] = useState(0);
  // When the list was last read and how (Task-A01-47): opened, automatically, or by Refresh now.
  const [refreshed, setRefreshed] = useState<Refreshed | null>(null);
  // The taskbag's stamp at the last read, shared by the once-a-second follow and the window's own
  // reads, so a read the window made itself is not read again and reported as automatic.
  const stampRef = useRef<string | null>(null);
  const show = useCallback((o: Opened, message: Note | null) => {
    setOpened(o);
    setRefreshed({ how: "opened", at: new Date() });
    setOpenings((n) => n + 1);
    setNotices(message ? [message] : []);
    setSetup(null);
    setSkipped(false);
    setError(null);
    try {
      localStorage.setItem(LAST_ROOT_KEY, o.root);
    } catch {
      /* storage unavailable: nothing to remember */
    }
    const folder = projectFolder(o.root);
    saveRecentInfo(noteOpened(readRecentInfo(), folder, o.loaded.taskbag?.project.name ?? null, new Date()));
    changeRecent((list) => [folder, ...list.filter((f) => f !== folder)]);
  }, [changeRecent]);

  /** Update the taskbag… (Task-A01-45, approver 2026-10-16: one button for an older taskbag and
   * for card files kept outside the taskbag): an older taskbag is first renamed aside, with a new
   * taskbag in its place; then the one dialog asks an agent for whichever applies. */
  const openTasksIn = useCallback(async () => {
    const root = openedRef.current?.root;
    if (!root) return;
    try {
      let check = await messenger.versionCheck(root).catch(() => null);
      let start = tasksInStart(check);
      if (start.aside) {
        const fresh = await messenger.moveTaskbagAside(root);
        show(fresh, null);
        // The dialog asks the agent itself: the setup wizard does not open on its own.
        setSkipped(true);
        check = await messenger.versionCheck(fresh.root).catch(() => null);
        start = tasksInStart(check);
      }
      const files = outdatedFiles(check);
      setMovingCards({ moveIn: start.moveIn, section: files.length > 0 ? files.join(", ") : null, upgrade: upgradeFrom(check) });
    } catch (e) {
      setError(errorNote(e));
    }
  }, [messenger, show]);

  /** The open-folder flow (docs/product/OPEN-FOLDER-FLOW.md): the open taskbag's project folder,
   * agent instructions and tasks, and whether the person put off connecting agents this time. */
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [skipped, setSkipped] = useState(false);
  /** Instruction files that were missing when agents were connected: watched until they appear. */
  const [watch, setWatch] = useState<{ project: string; before: InstructionFiles; since: number } | null>(null);
  const refreshSetup = useCallback(
    async (root: string) => {
      try {
        const state = await messenger.projectSetup(root);
        if (openedRef.current?.root === root) setSetup(state);
      } catch (e) {
        // A newer format is already in the problem list above the tasks (Task-A01-25); an older
        // Allomos's taskbag in the notice offering to move its tasks in (Task-A01-45).
        if (isProblem(e) && ["taskbag_newer", "taskbag_to_move_in"].includes(e.code)) return;
        setError(errorNote(e));
      }
    },
    [messenger],
  );

  const openFolder = useCallback(
    async (path: string) => {
      setError(null);
      try {
        const info = await messenger.inspectFolder(path);
        const i = info.inspection;
        if (i.kind === "found") {
          // Already open in another window: that window comes forward instead (owner, 2026-10-12).
          if (await messenger.showProjectElsewhere(i.root).catch(() => false)) return;
          show(await messenger.openTaskbag(i.root), null);
        } else if (i.kind === "empty" || i.kind === "no_taskbag") {
          // No `.allomos` yet: the wizard asks, starting at step 2 with this folder.
          openWizard({ folder: i.folder });
        } else {
          setError({ key: "error.not_a_folder", params: { path: i.path } });
        }
      } catch (e) {
        setError(errorNote(e));
      }
    },
    [messenger, show, openWizard],
  );

  // The rest of the flow after opening a taskbag directly (not through the wizard): the wizard opens
  // at the step that is missing, step 3 (project folder) or 4 (connect with the agents); checked
  // again whenever the taskbag's files change (owner, 2026-10-12: no setup cards on the page).
  const root0 = opened?.root;
  const taskCount = opened?.loaded.taskbag?.tasks.length;
  useEffect(() => {
    // The browser cannot set anything up: that is done on the computer.
    if (root0 && !companion) void refreshSetup(root0);
  }, [root0, taskCount, openings, refreshSetup, companion]);
  useEffect(() => {
    if (!opened || !setup || wizard) return;
    const at = directStep(setup, skipped);
    if (at) openWizard({ resume: { root: opened.root, at } });
  }, [opened, setup, skipped, wizard, openWizard]);
  // File → Connect with the Agents… only while a taskbag is open.
  const hasTaskbag = Boolean(opened);
  useEffect(() => {
    hasTaskbagRef.current = hasTaskbag;
    // The tab in front sets it, also when it comes to the front (Task-A01-marble320).
    if (active) void messenger.setConnectEnabled(hasTaskbag).catch(() => undefined);
  }, [messenger, hasTaskbag, active]);

  /** Connect with the agents closed (the wizard's last step). */
  const connected = (result: ConnectResult) => {
    const message = result.message;
    if (message) setNotices((list) => [...list, { text: message }]);
    if (result.watch) setWatch({ ...result.watch, since: Date.now() });
  };

  // The restart notice: an AGENTS.md or CLAUDE.md that did not exist before agents were connected
  // has appeared. Agent sessions read these files when they start, so only new ones know.
  useEffect(() => {
    if (!watch) return;
    let live = true;
    const look = async () => {
      if (Date.now() - watch.since > WATCH_FILES_FOR_MS) return setWatch(null);
      const now = await messenger.instructionFiles(watch.project).catch(() => null);
      if (!live || !now) return;
      const files = newFiles(watch.before, now);
      if (files.length > 0) {
        setNotices((list) => [...list, { key: "notice.restart_agents", params: { files: files.join(", ") } }]);
        // Each file is told once; keep watching for the other while it is still missing.
        const before = { agents_md: watch.before.agents_md || now.agents_md, claude_md: watch.before.claude_md || now.claude_md };
        setWatch(stillMissing(watch.before, now) ? { ...watch, before } : null);
      }
    };
    void look();
    const timer = window.setInterval(() => void look(), WATCH_FILES_MS);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [messenger, watch]);

  // Follow changes made outside the window (by `alm` or by hand): reload when the files change.
  const root = opened?.root;
  // The outside witness's daily checkpoint (Task-A01-bake791): while a project is open, ask now
  // and every few minutes. Nothing happens unless the witness is on and set to daily and the last
  // checkpoint is a day old; offline, the fingerprint waits and is sent later.
  useEffect(() => {
    if (!root) return;
    const tick = () => void messenger.witnessTick(root).catch(() => null);
    tick();
    const timer = window.setInterval(tick, WITNESS_TICK_MS);
    return () => window.clearInterval(timer);
  }, [messenger, root]);
  // The app knows which tab shows which project, and the window is named after the tab in front
  // (Task-A01-27, Task-A01-marble320); a rename shows at once.
  const shownName = opened?.loaded.taskbag?.project.name ?? null;
  useEffect(() => {
    if (opening) return;
    void messenger.setWindowProject(root ?? null, shownName).catch(() => undefined);
  }, [messenger, root, shownName, opening]);
  // The app hears from the system when a file of the taskbag changes and tells the window
  // (Task-A03-spider528); the window then compares the taskbag's fingerprint and reads it again
  // when it changed. It also compares once a minute, in case a notice was missed; where nothing
  // tells (a companion page), every second or so.
  const followBusy = useRef(false);
  /** A notice came while a comparison was going on: compare again after it. */
  const followAgain = useRef(false);
  /** How many changes to one task this window is writing just now (Task-A01-parade485). */
  const writing = useRef(0);
  /** Goes up each time a comparison found the taskbag changed. */
  const [taskbagChanges, setTaskbagChanges] = useState(0);
  const [pushed, setPushed] = useState(false);
  useEffect(() => {
    stampRef.current = null;
  }, [root]);
  const follow = useCallback(() => {
    if (!root) return;
    // A change this window is writing tells its own fingerprint when it is done: comparing in
    // the middle of it would take the window's own write for another session's (A01-parade485).
    if (followBusy.current || writing.current > 0) {
      followAgain.current = true;
      return;
    }
    followBusy.current = true;
    void (async () => {
      try {
        const now = await messenger.taskbagStamp(root);
        if (stampRef.current !== null && now !== stampRef.current) {
          const fresh = await messenger.openTaskbag(root);
          if (openedRef.current?.root === root) {
            setOpened(fresh);
            // "Automatically" only when the check found a change and read again (Task-A01-47).
            setRefreshed({ how: "auto", at: new Date() });
            setTaskbagChanges((n) => n + 1);
          }
        }
        stampRef.current = now;
      } catch {
        /* the folder may be gone for a moment; try again next time */
      } finally {
        followBusy.current = false;
        if (followAgain.current) {
          followAgain.current = false;
          follow();
        }
      }
    })();
  }, [messenger, root]);
  const followRef = useRef(follow);
  useEffect(() => {
    followRef.current = follow;
  }, [follow]);
  useEffect(() => {
    if (!root) return;
    let live = true;
    let stop: (() => void) | undefined;
    messenger.followTaskbag(root, () => followRef.current()).then(
      (un) => {
        if (live) {
          stop = un;
          setPushed(true);
        } else un();
      },
      () => live && setPushed(false),
    );
    return () => {
      live = false;
      stop?.();
    };
  }, [messenger, root]);
  const pace = followPace(pushed);
  usePaced(follow, pace.awakeMs, pace.idleMs, [follow]);

  // On start, as the tab says (Task-A01-marble320): the start page (New Tab, New Window…); a
  // folder from File → Open Recent (A01-deck174); a tab of the last session, or one dragged from
  // another window; or, in the first window at start-up, a folder given on the command line, else
  // the last one.
  useEffect(() => {
    // The companion page shows the taskbag it was given, nothing else.
    if (companion) {
      void messenger.openTaskbag(companion.root).then(
        (o) => show(o, null),
        (e) => setError(errorNote(e)),
      );
      return;
    }
    if (start.how === "blank") return;
    if (start.how === "open") {
      // A folder that is gone shows the usual message, and leaves Open Recent.
      const folder = start.root;
      void (async () => {
        const info = await messenger.inspectFolder(folder).catch(() => null);
        if (info?.inspection.kind === "not_a_folder") changeRecent((list) => list.filter((f) => f !== folder));
        await openFolder(folder);
      })();
      return;
    }
    if (start.how !== "startup") {
      // A kept tab whose folder is gone leaves quietly, on the start page (as Task-A01-28). A moved
      // tab is still open in the window it came from until that window lets it go: no looking there.
      const folder = start.root;
      void (async () => {
        const info = await messenger.inspectFolder(folder).catch(() => null);
        const i = info?.inspection;
        if (!i || i.kind === "not_a_folder") return;
        if (start.how === "moved" && i.kind === "found") {
          try {
            show(await messenger.openTaskbag(i.root), null);
          } catch (e) {
            setError(errorNote(e));
          }
          return;
        }
        await openFolder(folder);
      })().finally(() => setOpening(false));
      return;
    }
    const startWith = start.startWith;
    void (async () => {
      let given: string | null;
      try {
        given = await messenger.startupFolder();
      } catch (e) {
        // A folder was given but is not one: say so instead of reopening the last folder.
        setError(errorNote(e));
        return;
      }
      // Open a blank window (the app's Settings…): no last taskbag.
      if (!given && startWith !== "blank") {
        try {
          given = localStorage.getItem(LAST_ROOT_KEY);
        } catch {
          given = null;
        }
        // The remembered folder was deleted or moved: forget it quietly and show the start page
        // (Task-A01-28). Its project folder leaves Open Recent too, if that is gone as well.
        if (given && (await messenger.inspectFolder(given).catch(() => null))?.inspection.kind === "not_a_folder") {
          try {
            localStorage.removeItem(LAST_ROOT_KEY);
          } catch {
            /* storage unavailable: nothing to forget */
          }
          const folder = projectFolder(given);
          if ((await messenger.inspectFolder(folder).catch(() => null))?.inspection.kind === "not_a_folder") {
            changeRecent((list) => list.filter((f) => f !== folder));
          }
          return;
        }
      }
      if (given) await openFolder(given);
    })();
  }, [messenger, openFolder, changeRecent, companion, show, start]);

  // The menu is shared by every window: the window in front sets Connect with the Agents… and
  // Open Recent (which other windows may have changed) whenever it comes forward.
  const hasTaskbagRef = useRef(false);
  useEffect(() => {
    const stop = messenger.onWindowFocus(() => {
      void messenger.setConnectEnabled(hasTaskbagRef.current).catch(() => undefined);
      setRecent(readRecent());
    });
    return () => void stop.then((f) => f()).catch(() => undefined);
  }, [messenger]);

  // Tasks are written in the interface's language unless the taskbag says otherwise (Task-A01-21):
  // `alm task-language` reads the language saved here.
  useEffect(() => {
    void messenger.saveUiLanguage(language).catch(() => undefined);
  }, [messenger, language]);

  // The menu's words follow the interface's language.
  useEffect(() => {
    void messenger
      .setMenuTexts({
        file: t("menu.file"),
        newTab: t("menu.new_tab"),
        newWindow: t("menu.new_window"),
        settings: t("menu.settings"),
        openRecent: t("menu.open_recent"),
        clearMenu: t("menu.clear_recent"),
        noRecent: t("menu.no_recent"),
        connect: t("menu.connect"),
        moveTasksIn: t("menu.move_cards"),
        lan: t("menu.lan"),
        forYou: t("menu.for_you"),
      })
      .catch(() => undefined);
  }, [messenger, t]);

  // File → Open Recent: show the list; open a chosen folder (a folder that is gone leaves the
  // list and shows the usual message); Clear Menu empties it.
  useEffect(() => {
    void messenger.setRecentFolders(recent).catch(() => undefined);
  }, [messenger, recent]);
  const openRecent = useCallback(
    async (folder: string) => {
      const info = await messenger.inspectFolder(folder).catch(() => null);
      if (info?.inspection.kind === "not_a_folder") changeRecent((list) => list.filter((f) => f !== folder));
      await openFolder(folder);
    },
    [messenger, openFolder, changeRecent],
  );
  useEffect(() => {
    const stopClear = messenger.onClearRecentMenu(() => changeRecent(() => []));
    // File → Connect with the Agents… (enabled while a taskbag is open): the wizard at step 4, or
    // step 3 while no project folder is known.
    const stopConnect = messenger.onConnectMenu(() => {
      const root = openedRef.current?.root;
      if (root) openWizard({ resume: { root, at: 4 } });
    });
    // File → Update the Taskbag… (enabled while a taskbag is open, Task-A00-30, Task-A01-45).
    const stopCards = messenger.onMoveTasksInMenu(() => void openTasksIn());
    // File → Devices on Your Network… (Task-A04-02-01): an app setting, with or without a taskbag.
    const stopLan = messenger.onLanMenu(() => setLanShown(true));
    // Settings… (Task-A05-cookie962): the one settings dialog, at its Allomos group.
    const stopSettings = messenger.onSettingsMenu(() => setSettingsShown("app"));
    return () => {
      void stopSettings.then((f) => f()).catch(() => undefined);
      void stopLan.then((f) => f()).catch(() => undefined);
      void stopClear.then((f) => f()).catch(() => undefined);
      void stopConnect.then((f) => f()).catch(() => undefined);
      void stopCards.then((f) => f()).catch(() => undefined);
    };
  }, [messenger, changeRecent, openWizard, openTasksIn]);

  const [lanShown, setLanShown] = useState(false);
  /** The settings dialog, and the group it opened at. */
  const [settingsShown, setSettingsShown] = useState<"app" | "taskbag" | null>(null);
  // Settings… chosen while no window was open: this new window shows it (Task-A05-cookie962).
  useEffect(() => {
    if (!active || !settings) return;
    void settings.takeSettingsRequest().then((asked) => asked && setSettingsShown("app"), () => undefined);
  }, [active, settings]);
  /** Read the taskbag again after a change made in this window, noting the stamp so the follow
   * does not read it a second time and call it automatic (Task-A01-47). */
  const readAgain = useCallback(
    async (root: string) => {
      const stamp = await messenger.taskbagStamp(root).catch(() => null);
      const fresh = await messenger.openTaskbag(root);
      if (openedRef.current?.root !== root) return;
      setOpened(fresh);
      if (stamp !== null) stampRef.current = stamp;
    },
    [messenger],
  );

  /** A change to one task made in this window (Task-A01-parade485): the task is replaced in the
   * list as it is, with no reading of the whole taskbag, unless only reading it again can tell
   * (`withTaskChange` says when); the fingerprint moves on, so the follow does not take this
   * window's own write for another session's. */
  const changeTask = useCallback(
    async (root: string, write: () => Promise<TaskChange>) => {
      writing.current += 1;
      try {
        const change = await write();
        const now = openedRef.current;
        if (now?.root !== root) return;
        const next = withTaskChange(now, change, stampRef.current, decorated);
        if (next) {
          setOpened(next);
          stampRef.current = change.stamp_after;
        } else await readAgain(root).catch(() => undefined);
      } finally {
        writing.current -= 1;
        if (writing.current === 0 && followAgain.current) {
          followAgain.current = false;
          followRef.current();
        }
      }
    },
    [readAgain],
  );

  // The start page's Open recent… dialog (Task-A01-43): the same list as File → Open Recent, read
  // afresh when it opens (another window may have changed it).
  const [recentDialog, setRecentDialog] = useState<RecentInfoMap | null>(null);
  const recentButton = useRef<HTMLButtonElement>(null);
  const showRecentDialog = () => {
    setRecent(readRecent());
    setRecentDialog(readRecentInfo());
  };
  const closeRecentDialog = useCallback(() => {
    setRecentDialog(null);
    recentButton.current?.focus();
  }, []);
  // A taskbag opened some other way (File › Open Recent) closes it.
  useEffect(() => {
    if (opened) setRecentDialog(null);
  }, [opened]);

  return (
    <TaskLanguageProvider taskLanguage={opened?.loaded.taskbag?.project.task_language}>
    <div className="app">
      <header className="top">
        <div className="brand" aria-label={t("brand.name")}>
          {/* The Allomos mark; it plays the waiting animation once when the window opens. */}
          <BrandMark />
          {/* The product's name in the interface's language: Allomos, 换肩, 肩代. */}
          <span>{t("brand.name")}</span>
        </div>
        {opened?.loaded.taskbag && (
          <div className="where">
            {/* The name, then Settings on the same line (Task-A05-camera758): the path and Show in
                Finder moved into the settings' General section. */}
            <div className="where-name">
              <strong>{opened.loaded.taskbag.project.name}</strong>
              {companion ? (
                companion.onOthers && (
                  <button type="button" className="link reveal" onClick={companion.onOthers}>
                    {t("companion.other_taskbags")}
                  </button>
                )
              ) : (
              <button type="button" className="link reveal settings-link" onClick={() => setSettingsShown("taskbag")}>
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                  {/* A regular six-tooth gear (Task-A05-lamp100): every tooth the same size and
                      distance from the centre, so it reads as round. */}
                  <path fill="currentColor" fillRule="evenodd" d="M5.68 3.24 L6.31 1.21 L9.69 1.21 L10.32 3.24 L10.96 3.61 L13.04 3.14 L14.73 6.07 L13.29 7.63 L13.29 8.37 L14.73 9.93 L13.04 12.86 L10.96 12.39 L10.32 12.76 L9.69 14.79 L6.31 14.79 L5.68 12.76 L5.04 12.39 L2.96 12.86 L1.27 9.93 L2.71 8.37 L2.71 7.63 L1.27 6.07 L2.96 3.14 L5.04 3.61Z M10.30 8.00 a2.3 2.3 0 1 0 -4.60 0 a2.3 2.3 0 1 0 4.60 0Z" />
                </svg>
                {t("top.settings")}
              </button>
              )}
            </div>
            {/* In a browser, which computer the data comes from (R68). The agent line that stood
                here in the app is gone (Task-A03-root435). */}
            {companion && (
              <div className="where-row">
                <span className="muted small">{t("companion.from", { computer: companion.computer || "—" })}</span>
              </div>
            )}
          </div>
        )}
        {/* For You (Task-A01-oak609, decision 0028): the queue of what needs the person, in a
            window of its own, with how many tasks it lists. The desktop app only. */}
        {opened?.loaded.taskbag && !companion && <ForYouButton messenger={messenger} opened={opened} />}
        <LanguagePicker />
        {/* New window… became the tab bar's + (Task-A01-marble320). */}
      </header>

      <main className="main">
        {opened && !companion && <AppSharingNotice key={opened.root} messenger={messenger} opened={opened} />}
        {!companion && active && <UpdateOffer messenger={messenger} onError={(e) => setError(errorNote(e))} />}
        {!companion && active && <AlmOffer messenger={messenger} onError={(e) => setError(errorNote(e))} />}
        {error && (
          <Banner kind="error" onClose={() => setError(null)}>
            {noteText(error)}
          </Banner>
        )}
        {notices.map((n, i) => (
          <Banner key={i} kind="ok" onClose={() => setNotices((list) => list.filter((_, j) => j !== i))}>
            {noteText(n)}
          </Banner>
        ))}
        {opened && !companion && (
          <UpdateTaskbagNotice
            messenger={messenger}
            root={opened.root}
            cards={cardsNotice(opened)}
            handoffs={oldHandoffs(opened).length}
            onUpdate={openTasksIn}
            onOlder={setOlderShown}
            changes={taskbagChanges}
          />
        )}
        {opened && movingCards && (
          <MoveCardsDialog
            messenger={messenger}
            root={opened.root}
            found={cardRows(opened)}
            handoffs={oldHandoffs(opened)}
            moveIn={movingCards.moveIn}
            section={movingCards.section}
            upgrade={movingCards.upgrade}
            noTasks={(opened.loaded.taskbag?.tasks.length ?? 1) === 0}
            onClose={(message) => {
              setMovingCards(null);
              if (message) setNotices((list) => [...list, { text: message }]);
            }}
          />
        )}
        {!opened && companion && <p className="muted">{t("companion.connecting")}</p>}
        {!opened && !companion && (
          <Welcome
            onOpen={() => openWizard({})}
            onBuild={() => setBuilding(true)}
            onRecent={showRecentDialog}
            recentRef={recentButton}
          />
        )}
        {lanShown && <LanDialog messenger={messenger} onClose={() => setLanShown(false)} />}
        {settingsShown && (settings || opened?.loaded.taskbag) && (
          <SettingsDialog
            // Settings… while it is open at the taskbag's group goes to the Allomos group.
            key={settingsShown}
            messenger={messenger}
            app={settings}
            at={settingsShown}
            fileManagerKey={FILE_MANAGER_KEY}
            taskbag={
              opened?.loaded.taskbag
                ? {
                    name: opened.loaded.taskbag.project.name,
                    format: opened.loaded.taskbag.project.format,
                    root: opened.root,
                    onShowInFileManager: () => messenger.showInFileManager(opened.root).catch((e) => setError(errorNote(e))),
                    labels: opened.loaded.taskbag.project.labels,
                    taskLanguage: opened.loaded.taskbag.project.task_language,
                    onRename: async (name) => {
                      await messenger.renameProject(opened.root, name);
                      await readAgain(opened.root);
                    },
                    onChanged: () => readAgain(opened.root),
                    onUpdate: () => {
                      setSettingsShown(null);
                      void openTasksIn();
                    },
                    onSetUpAgent: (folder) => {
                      setSettingsShown(null);
                      openWizard({ resume: { root: opened.root, at: 4, project: folder } });
                    },
                  }
                : null
            }
            onClose={() => setSettingsShown(null)}
          />
        )}
        {building && (
          <BuildAppDialog
            messenger={messenger}
            onOpened={(o) => {
              show(o, { key: o.readme_added ? "notice.created_here_readme" : "notice.created_nested" });
              // The dialog asks the agent itself: the setup wizard does not open on its own.
              setSkipped(true);
            }}
            onSetup={setSetup}
            onClose={(message) => {
              setBuilding(false);
              if (message) setNotices((list) => [...list, { text: message }]);
            }}
          />
        )}
        {!opened && recentDialog && (
          <RecentDialog
            messenger={messenger}
            folders={recent}
            info={recentDialog}
            onOpen={(folder) => {
              setRecentDialog(null);
              void openRecent(folder);
            }}
            // Removes it from the recent list only (and so from File → Open Recent); the folder stays.
            onForget={(folder) => changeRecent((list) => list.filter((f) => f !== folder))}
            onClose={closeRecentDialog}
          />
        )}

        {wizard && (
          <SetupWizard
            key={wizard.n}
            messenger={messenger}
            folder={wizard.folder}
            resume={wizard.resume}
            onOpened={(o, created) =>
              show(o, created ? { key: o.readme_added ? "notice.created_here_readme" : "notice.created_nested" } : null)
            }
            onSetup={setSetup}
            onElsewhere={() => setWizard(null)}
            onClose={(result) => {
              setWizard(null);
              if (!result) {
                // Cancel (steps 1–3, owner 2026-10-12): back to the start page, and the next start
                // shows it too. The taskbag stays on disk.
                closeTaskbag();
                return;
              }
              // Connect or Not now: the taskbag stays open; the wizard does not open by itself
              // again until the folder is opened again.
              setSkipped(true);
              connected(result);
              const root = openedRef.current?.root;
              if (!root) return;
              void (async () => {
                // Not now while no agent was ever told about Allomos: back to the start page,
                // as Cancel (owner, 2026-10-12).
                const now = await messenger.projectSetup(root).catch(() => null);
                if (!result.watch && now && neverConnected(now)) closeTaskbag();
                // Otherwise read again: the wizard may have recorded the project folder.
                else if (now && openedRef.current?.root === root) setSetup(now);
              })();
            }}
          />
        )}

        {/* What an agent reports with `alm progress` while it works (Task-A05-08); before the
            questions, so a question shows on top. */}
        {opened && !companion && <ProgressDialog messenger={messenger} project={projectFolder(opened.root)} root={opened.root} tasks={opened.loaded.taskbag?.tasks ?? []} />}

        {/* Questions an agent asks with `alm confirm` about the folder this window shows (Task-A05-02). */}
        {/* `alm confirm` asks about the folder holding `.allomos/`, where its --taskbag points. */}
        {opened && !companion && (
          <ConfirmDialog
            messenger={messenger}
            project={projectFolder(opened.root)}
            onCancelled={() => setNotices((list) => [...list, { key: "confirm.cancelled" }])}
          />
        )}

        {opened && (
          <TaskbagView
            opened={opened}
            messenger={messenger}
            onError={(e) => setError(errorNote(e))}
            onFailure={(message) => setError({ text: message })}
            onNotice={(message) => setNotices((list) => [...list, { text: message }])}
            hideOlder={olderShown}
            canOpenSessions={!companion}
            onReload={() => readAgain(opened.root)}
            onChangeTask={(write) => changeTask(opened.root, write)}
            refreshed={refreshed}
            onRefresh={async () => {
              // Refresh now (Task-A01-47): always read again, then say what differs from before.
              const root = opened.root;
              const before = openedRef.current?.loaded.taskbag ?? null;
              const stamp = await messenger.taskbagStamp(root).catch(() => null);
              const fresh = await messenger.openTaskbag(root);
              if (openedRef.current?.root !== root) return;
              setOpened(fresh);
              if (stamp !== null) stampRef.current = stamp;
              setRefreshed({ how: "manual", at: new Date(), changed: whatChanged(before, fresh.loaded.taskbag) });
            }}
          />
        )}
      </main>
    </div>
    </TaskLanguageProvider>
  );
}

/** **Install the alm command** (Task-A07-12, A07-14): in a built app (Mac or Windows) whose own `alm`
 * is not the one Terminal finds. Asked once when the window opens. Nothing is installed unless the
 * person clicks; "Don't ask again" is remembered for this mismatch only (the app asks again when
 * Terminal's `alm` changes), × hides it until the next start. */
/** The offers show in the tab in front, so they start again when another tab comes forward: what
 * × hid stays hidden in this window (Task-A01-marble320). */
let almHidden = false;
let updateHidden: string | null = null;

function AlmOffer({ messenger, onError }: { messenger: Messenger; onError: (e: unknown) => void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<AlmStatus | null>(null);
  const [hidden, setHiddenNow] = useState(almHidden);
  const setHidden = (h: boolean) => {
    almHidden = h;
    setHiddenNow(h);
  };
  const [busy, setBusy] = useState(false);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    let live = true;
    messenger
      .almCommandStatus()
      .then((s) => live && setStatus(s))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [messenger]);
  if (installed) {
    return (
      <Banner kind="ok" onClose={() => setInstalled(false)}>
        {t("alm.installed")}
      </Banner>
    );
  }
  const offer = almOffer(status);
  if (hidden || !offer) return null;
  const install = () => {
    setBusy(true);
    messenger
      .installAlmCommand()
      .then((r) => {
        if (r.cancelled) return;
        setStatus(r.status);
        setInstalled(true);
      })
      .catch(onError)
      .finally(() => setBusy(false));
  };
  const dismiss = () => {
    void messenger.dismissAlmOffer(almDismissFor(status)).catch(() => undefined);
    setHidden(true);
  };
  return (
    <div className="banner update" role="status">
      <span>
        {offer.lines.map((l) => t(l.key, l.params)).join(" ")}
        {offer.paths.map((l) => (
          <span key={l.key} className="alm-path">
            {t(l.key, l.params)}
          </span>
        ))}
      </span>
      <button type="button" className="primary" onClick={install} disabled={busy}>
        {t(offer.button)}
      </button>
      <button type="button" onClick={dismiss} disabled={busy} title={t("alm.dismiss_hint")}>
        {t("alm.dismiss")}
      </button>
      <button type="button" className="banner-close" aria-label={t("banner.close")} title={t("banner.close")} onClick={() => setHidden(true)}>
        ×
      </button>
    </div>
  );
}

/** **A newer Allomos is available** (Task-A07-16). The app asks GitHub at start and then once a
 * day; Check for Updates… asks now and always answers. Download opens the releases page, or
 * Restart to Update installs the downloaded version, as the menu item does; "Skip
 * this version" is remembered; × hides this version in this window. */
function UpdateOffer({ messenger, onError }: { messenger: Messenger; onError: (e: unknown) => void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [asked, setAsked] = useState(false);
  // How much of the installer is downloaded, in percent, while it downloads (A07-fact210).
  const [percent, setPercent] = useState<number | null>(null);
  const [hidden, setHiddenNow] = useState<string | null>(updateHidden);
  const setHidden = (h: string | null) => {
    updateHidden = h;
    setHiddenNow(h);
  };
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  useEffect(() => {
    let live = true;
    const look = (ask: boolean) =>
      messenger
        .updateStatus(ask)
        .then((s) => {
          if (!live) return;
          setStatus(s);
          setAsked(ask);
        })
        .catch(() => undefined);
    void look(false);
    const timer = window.setInterval(() => void look(false), UPDATE_LOOK_MS);
    const stopMenu = messenger.onCheckUpdatesMenu(() => void look(true));
    // The installer was downloaded and checked: ask again, so the menu offers Restart to Update.
    const stopReady = messenger.onUpdateReady(() => void look(false));
    const stopFailed = messenger.onUpdateFailed((problem) => onErrorRef.current(problem));
    return () => {
      live = false;
      window.clearInterval(timer);
      for (const stop of [stopMenu, stopReady, stopFailed]) void stop.then((f) => f()).catch(() => undefined);
    };
  }, [messenger]);
  // While the installer downloads, its percentage is read every second (A07-fact210). Only the
  // progress is asked for: `updateStatus` would ask GitHub again after Check for Updates….
  const downloading = status?.preparing ?? null;
  useEffect(() => {
    if (!downloading) {
      setPercent(null);
      return;
    }
    let live = true;
    const tick = () =>
      messenger
        .updateProgress()
        .then((p) => {
          if (live) setPercent(p);
        })
        .catch(() => undefined);
    void tick();
    const timer = window.setInterval(() => void tick(), 1000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [messenger, downloading]);
  // The menu item: Check for Updates…, Download Allomos <version>… once one is known (with its
  // percentage while it downloads), or Restart to Update to Allomos <version> once its installer
  // is downloaded and checked.
  const item = updateMenuItem(status, percent);
  const itemLatest = item.action === "check" ? null : item.latest;
  // Download waits, greyed out, while the installer downloads (A07-glove300).
  const itemEnabled = !(item.action === "download" && item.waiting);
  const itemPercent = item.action === "download" ? item.percent : null;
  useEffect(() => {
    const text =
      item.action === "restart"
        ? t("menu.restart_update", { latest: itemLatest ?? "" })
        : item.action === "download"
          ? itemPercent !== null
            ? t("menu.downloading_update", { latest: itemLatest ?? "", percent: itemPercent })
            : t("menu.download_update", { latest: itemLatest ?? "" })
          : t("menu.check_updates");
    void messenger.setUpdateItem(text, item.action, itemEnabled).catch(() => undefined);
  }, [messenger, t, item.action, itemLatest, itemEnabled, itemPercent]);
  const note = updateNote(status, asked, hidden, percent);
  if (!note) return null;
  const close = () => {
    setAsked(false);
    if (note.kind === "offer" || note.kind === "downloading") setHidden(note.latest);
  };
  if (note.kind === "preparing") {
    return (
      <Banner kind="ok" onClose={close}>
        {t("update.preparing", { latest: note.latest })}
      </Banner>
    );
  }
  if (note.kind === "current") {
    return (
      <Banner kind="ok" onClose={close}>
        {t("update.up_to_date", { current: note.current })}
      </Banner>
    );
  }
  if (note.kind === "failed") {
    return (
      <Banner kind="error" onClose={close}>
        {t("update.check_failed")}
      </Banner>
    );
  }
  const skip = () => {
    void messenger.skipUpdate(note.latest).catch(() => undefined);
    close();
  };
  return (
    <div className="banner update" role="status">
      <svg className="banner-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12" />
      </svg>
      <span>
        {note.kind === "downloading"
          ? note.percent === null
            ? t("update.preparing", { latest: note.latest })
            : t("update.downloading", { latest: note.latest, percent: note.percent })
          : t("update.available", { latest: note.latest, current: note.current })}
      </span>
      {/* Restart to Update only once the installer is downloaded and checked, as the menu item has
          it: a version whose installer is not ready is never offered (Task-A07-fact210). While it
          downloads, the notice shows the percentage, with Cancel. */}
      {note.kind === "offer" ? (
        <button type="button" className="primary" onClick={() => messenger.restartToUpdate().catch(onError)}>
          {t("menu.restart_update", { latest: note.latest })}
        </button>
      ) : (
        <button type="button" onClick={() => messenger.cancelUpdateDownload().catch(onError)}>
          {t("update.cancel_download")}
        </button>
      )}
      {note.kind === "offer" && (
        <button type="button" onClick={skip}>
          {t("update.skip")}
        </button>
      )}
      <button type="button" className="banner-close" aria-label={t("banner.close")} title={t("banner.close")} onClick={close}>
        ×
      </button>
    </div>
  );
}

/** A message above the task list, with a button that clears it (owner, 2026-10-10). */
function Banner({ kind, onClose, children }: { kind: "ok" | "error"; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className={`banner ${kind}`} role={kind === "error" ? "alert" : "status"}>
      <span>{children}</span>
      <button type="button" className="banner-close" aria-label={t("banner.close")} title={t("banner.close")} onClick={onClose}>
        ×
      </button>
    </div>
  );
}

/** The top bar's For You button (Task-A01-oak609): opens the For You window on this project, and
 * shows how many tasks need the person, read again whenever the taskbag is. */
function ForYouButton({ messenger, opened }: { messenger: Messenger; opened: Opened }) {
  const { t } = useI18n();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const asked = askedNow(await messenger.confirmRequests(projectFolder(opened.root)).catch(() => []));
      const rows = await messenger.humanQueue(opened.root, asked);
      if (live) setCount(rows.length);
    })().catch(() => live && setCount(null));
    return () => {
      live = false;
    };
  }, [messenger, opened]);
  return (
    <button
      type="button"
      className="for-you-button"
      title={t("for_you.button_title")}
      onClick={() => void messenger.openForYou().catch(() => undefined)}
    >
      {t("for_you.name")}
      {count !== null && count > 0 && <span className="for-you-badge">{count}</span>}
    </button>
  );
}

function LanguagePicker() {
  const { t, choice, setChoice } = useI18n();
  return (
    <label className="language">
      <span className="visually-hidden">{t("language.label")}</span>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M2.5 10h15M10 2.5c2.2 2.3 2.2 12.7 0 15M10 2.5c-2.2 2.3-2.2 12.7 0 15" />
      </svg>
      <select value={choice ?? ""} onChange={(e) => setChoice((e.target.value || null) as Language | null)}>
        <option value="">{t("language.system")}</option>
        {LANGUAGES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LANGUAGE_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The first screen with nothing open: the road show's opening slide (slogan, a task shifting
 * between agents and a teammate around the taskbag), with three choices inside the card, one row
 * each with its own hint under its title (design A, approver, 2026-11-11; Task-A01-hose447):
 * Create a new project…, which opens the Create a new project dialog (Task-A03-25-02); Set up an
 * existing project…, which opens the setup wizard (Task-A05-03); Open recent…, which opens the
 * recent projects dialog (Task-A01-43). */
function Welcome({
  onOpen,
  onBuild,
  onRecent,
  recentRef,
}: {
  onOpen: () => void;
  /** Build a new app… (Task-A03-25-02). */
  onBuild: () => void;
  onRecent: () => void;
  recentRef: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useI18n();
  return (
    <div className="welcome-wrap">
      <section className="welcome">
        <div className="welcome-grid">
          <div className="welcome-text">
            {/* Two phrases: Chinese and Japanese break only between them (Safari's engine, which
                draws the macOS window, will not break a run of CJK text marked keep-all at all). */}
            <h1>
              <span className="phrase">{t("welcome.title1")}</span>
              <em className="phrase">{t("welcome.keep")}</em>
            </h1>
            <p className="lede">{t("welcome.lede")}</p>
            <div className="welcome-choices">
              <WelcomeChoice icon="plus" title={t("build.button")} hint={t("welcome.build_hint")} onClick={onBuild} />
              <WelcomeChoice icon="folder" title={t("welcome.open")} hint={t("welcome.open_hint")} onClick={onOpen} />
              <WelcomeChoice
                icon="clock"
                title={t("welcome.open_recent")}
                hint={t("welcome.recent_hint")}
                onClick={onRecent}
                buttonRef={recentRef}
              />
            </div>
          </div>
          <HopFigure />
        </div>
      </section>
    </div>
  );
}

/** One of the start page's choices: an icon, the title, its hint under it, and an arrow; the whole
 * row is the button. Its name is the title; the hint describes it. */
function WelcomeChoice({
  icon,
  title,
  hint,
  onClick,
  buttonRef,
}: {
  icon: "plus" | "folder" | "clock";
  title: string;
  hint: string;
  onClick: () => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const hintId = useId();
  return (
    <button type="button" ref={buttonRef} className="welcome-choice" onClick={onClick} aria-label={title} aria-describedby={hintId}>
      <span className="welcome-choice-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon === "plus" && <path d="M12 5v14M5 12h14" />}
          {icon === "folder" && <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />}
          {icon === "clock" && (
            <>
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5V12l3 2" />
            </>
          )}
        </svg>
      </span>
      <span className="welcome-choice-text">
        <strong>{title}</strong>
        <span id={hintId} className="muted">
          {hint}
        </span>
      </span>
      <span className="welcome-choice-arrow" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

/** The road show's drawing: a task shifts from one agent to another when a quota runs out, then to
 * a teammate; all of them use the same taskbag. */
function HopFigure() {
  const { t } = useI18n();
  return (
    <figure className="hop-figure">
      <svg className="hop" viewBox="0 0 560 330" role="img" aria-labelledby="hop-title">
        <title id="hop-title">{t("fig.title")}</title>
        <defs>
          <marker id="hop-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path className="head" d="M0,0 L10,5 L0,10 z" />
          </marker>
        </defs>
        <path className="arc" d="M120,92 Q187,14 250,92" markerEnd="url(#hop-head)" />
        <path className="arc" d="M310,92 Q373,14 440,92" markerEnd="url(#hop-head)" />
        <text className="why" x="185" y="40" textAnchor="middle">{t("fig.quota")}</text>
        <text className="why" x="375" y="40" textAnchor="middle">{t("fig.handoff")}</text>
        <line className="tie" x1="95" y1="148" x2="246" y2="242" />
        <line className="tie" x1="280" y1="148" x2="280" y2="188" />
        <line className="tie" x1="465" y1="148" x2="314" y2="242" />
        <rect className="who" x="20" y="96" width="150" height="52" rx="10" />
        <rect className="who" x="205" y="96" width="150" height="52" rx="10" />
        <rect className="who person" x="390" y="96" width="150" height="52" rx="10" />
        <text className="name" x="95" y="119" textAnchor="middle">Claude Code</text>
        <text className="sub" x="95" y="137" textAnchor="middle">{t("fig.account", { n: 1 })}</text>
        <text className="name" x="280" y="119" textAnchor="middle">Codex</text>
        <text className="sub" x="280" y="137" textAnchor="middle">{t("fig.account", { n: 2 })}</text>
        <text className="name" x="465" y="119" textAnchor="middle">{t("fig.teammate")}</text>
        <text className="sub" x="465" y="137" textAnchor="middle">{t("fig.their_agents")}</text>
        <path className="bag" d="M246,226 Q240,262 241,300 C241,320 319,320 319,300 Q320,262 314,226 Q300,218 292,207 L268,207 Q260,218 246,226 Z" />
        <path className="bag" d="M268,207 Q260,192 273,190 Q280,197 287,190 Q300,192 292,207 Z" />
        <path className="seam" d="M241,300 C241,310 319,310 319,300" />
        <path className="cord" d="M252,224 C246,252 246,282 252,310" />
        <path className="cord" d="M265,208 Q280,214 295,208" />
        <path className="cord" d="M293,210 Q301,220 298,231" />
        <rect className="toggle" x="294" y="230" width="8" height="12" rx="3" />
        <text className="stencil" x="283" y="268" textAnchor="middle">{t("fig.taskbag")}</text>
        <text className="bagp" x="330" y="268">.allomos/taskbag/</text>
        <text className="bagp faint" x="330" y="285">{t("fig.in_repo")}</text>
      </svg>
    </figure>
  );
}

/** How the task list is grouped; remembered in the window's storage (Task-A01-15). The Handoffs tab after
 * Iterations (Task-A03-06) is gone (Task-A03-polar770): a remembered "handoffs" reads as by area. */
type GroupBy = "area" | "iteration";
const GROUP_BY_KEY = "allomos.groupBy";
/** The Show filter's unticked cells (Task-A01-lens781, Task-A01-rock075). */
const LIST_FILTER_KEY = "allomos.listFilter";
/** The Folder filter, per taskbag (Task-A01-sketch327). */
const FOLDER_FILTER_KEY = "allomos.folderFilter";
const SORT_KEY = "allomos.iterationSort";
/** Whether the dependency tree is on (Task-A01-alpine458): "on" or "off". */
const DEP_TREE_KEY = "allomos.depTree";

function readGroupBy(): GroupBy {
  try {
    const g = localStorage.getItem(GROUP_BY_KEY);
    return g === "iteration" ? g : "area";
  } catch {
    return "area";
  }
}

/** One group of the list as shown: an area or an iteration with its tasks. */
type Group = {
  key: string;
  id: string;
  name: string;
  sub?: string;
  empty: string;
  tasks: Task[];
  /** Every task of the group when `tasks` is filtered by state. */
  counted?: Task[];
  /** Where a new task added in this group goes; none for tasks with an unknown area. */
  newTask?: { area: string | null; iteration: string | null };
  /** The area or iteration this group is, for its Edit form (Task-A01-29); none for Unplanned and unknown areas. */
  edit?: Editing;
  /** The iteration's state when active or closed, shown as a badge in its own colour (Task-A01-root343). */
  iterationState?: "active" | "closed";
  /** The iteration's place in the plan, counted from 1, shown before its ID (Task-A00-turkey877). */
  place?: number;
};

type FrozenTaskOrder = { root: string; refreshed: Refreshed | null; groups: Record<string, string[]> };

function TaskbagView({
  opened,
  messenger,
  onError,
  onFailure,
  onNotice,
  hideOlder,
  canOpenSessions,
  onReload,
  onChangeTask,
  refreshed,
  onRefresh,
}: {
  opened: Opened;
  messenger: Messenger;
  onError: (e: unknown) => void;
  /** Shows what went wrong, in words already written (Monitor ready tasks, Task-A03-moth285). */
  onFailure: (message: string) => void;
  /** Shows what an action did, in the window's notices (Work on it…, Task-A03-galley051). */
  onNotice: (message: ReactNode) => void;
  /** The update notice already says the taskbag is from an older Allomos. */
  hideOlder: boolean;
  /** The desktop app, where agent sessions run: the task pane can reopen them (Task-A03-hive049). */
  canOpenSessions: boolean;
  /** Reads the taskbag again now, after a change made in this window. */
  onReload: () => Promise<void>;
  /** Makes a change to one task and shows it in place, without reading the whole taskbag again
   * (Task-A01-parade485). Rejects as `write` does. */
  onChangeTask: (write: () => Promise<TaskChange>) => Promise<void>;
  /** When the list was last read and how (Task-A01-47). */
  refreshed: Refreshed | null;
  /** Refresh now: reads the taskbag again and reports what changed. */
  onRefresh: () => Promise<void>;
}) {
  const { t, rich } = useI18n();
  const taskT = useTaskT();
  const { taskbag: box, issues, active_iteration: activeIteration } = opened.loaded;
  const [frozenOrder, setFrozenOrder] = useState<FrozenTaskOrder | null>(null);
  const frozenOrderRef = useRef<FrozenTaskOrder | null>(null);
  const deferredEdits = useRef({ generation: 0, pending: 0, applied: 0 });
  const clearFrozenOrder = () => {
    const edits = deferredEdits.current;
    edits.generation += 1;
    edits.pending = 0;
    edits.applied = 0;
    frozenOrderRef.current = null;
    setFrozenOrder(null);
  };
  useEffect(() => clearFrozenOrder(), [opened.root, refreshed]);
  const currentFrozenOrder =
    frozenOrder?.root === opened.root && frozenOrder.refreshed === refreshed ? frozenOrder : null;
  const shownIssues = hideOlder ? issues.filter((i) => i.problem.code !== "taskbag_to_move_in") : issues;
  const [groupBy, setGroupBy] = useState<GroupBy>(readGroupBy);
  const choose = (g: GroupBy) => {
    clearFrozenOrder();
    setGroupBy(g);
    try {
      localStorage.setItem(GROUP_BY_KEY, g);
    } catch {
      /* storage unavailable: the choice lasts until the window closes */
    }
  };
  // Collapsed groups, remembered per project (Task-A01-26).
  const [collapsed, setCollapsed] = useFold(opened.root, "groups");
  const iterations = box?.iterations ?? [];
  // A link from the Monitors list to one of this project's iterations (Task-A03-meteor649): the plan
  // view opens with that iteration's group unfolded and brought into view. The request comes from
  // the same window (an event) or from another one (the storage event), or is kept until this
  // project's window opens.
  const [jumpTo, setJumpTo] = useState<IterationJump | null>(null);
  const [reveal, setReveal] = useState<string | null>(null);
  useEffect(() => {
    const root = opened.root;
    const take = () => {
      const jump = takeJump(root);
      if (jump) setJumpTo(jump);
    };
    const onEvent = (e: Event) => {
      const jump = (e as CustomEvent<IterationJump>).detail;
      if (jumpIsFor(jump, root)) {
        takeJump(root); // cleared here too, in case the storage did not keep it
        setJumpTo(jump);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === JUMP_KEY) take();
    };
    take();
    window.addEventListener(JUMP_EVENT, onEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(JUMP_EVENT, onEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, [opened.root]);
  useEffect(() => {
    if (!jumpTo || !box) return; // wait until the taskbag is read
    if (iterations.some((i) => i.id === jumpTo.id)) {
      if (groupBy !== "iteration") choose("iteration");
      setCollapsed((keys) => setKeys(keys, [`i-${jumpTo.id}`], false));
      setReveal(jumpTo.id);
    }
    setJumpTo(null);
  }, [jumpTo, box, groupBy]);
  useEffect(() => {
    if (!reveal) return;
    document.getElementById(`group-i-${reveal}`)?.scrollIntoView({ block: "start" });
    setReveal(null);
  }, [reveal, groupBy]);
  const lostAfter = lostAfterMinutes(box?.project);
  // Project folders (Task-A01-sketch327): read again whenever the taskbag is, so binding a second
  // folder shows the chips and the Folder filter without reopening the window.
  const [folders, setFolders] = useState<FolderInfo[]>([]);
  useEffect(() => {
    let live = true;
    messenger
      .projectFolders(opened.root)
      .then((f) => live && setFolders(f))
      .catch(() => live && setFolders([]));
    return () => {
      live = false;
    };
    // Not after a change to one task shown in place (Task-A01-parade485): the project is the same.
  }, [messenger, opened.root, box?.project]);
  const folderKey = `${FOLDER_FILTER_KEY}:${opened.root}`;
  const [storedFolder, setStoredFolder] = useState<string | null>(() => {
    try {
      return localStorage.getItem(folderKey);
    } catch {
      return null;
    }
  });
  // A chosen folder that is no longer bound, or fewer than two folders, reads as all folders.
  const folderFilter = readFolderFilter(storedFolder, folders);
  const chooseFolder = (value: string) => {
    clearFrozenOrder();
    setStoredFolder(value);
    try {
      localStorage.setItem(folderKey, value);
    } catch {
      /* storage unavailable: the choice lasts until the window closes */
    }
  };
  // The Show filter (Task-A01-lens781, Task-A01-rock075): a grid, one row per state, a Yes and a No
  // for "Checked by a human" and each other label of the label table (built-in first, decision
  // 0020); everything ticked lists every task.
  const [storedFilter, setStoredFilter] = useState<StateFilter>(() => {
    try {
      return readFilter(localStorage.getItem(LIST_FILTER_KEY));
    } catch {
      return allTicked();
    }
  });
  const stateFilter = tableFilter(storedFilter, box?.project, box?.tasks);
  const ladder = stateFilter.labels;
  const chooseFilter = (f: StateFilter) => {
    clearFrozenOrder();
    setStoredFilter(f);
    try {
      localStorage.setItem(LIST_FILTER_KEY, storeFilter(f));
    } catch {
      /* storage unavailable: the choice lasts until the window closes */
    }
  };
  // The task list's sort (Task-A01-52), remembered like the tab and the filter; one choice for the
  // Iterations and By area tabs (Task-A01-plum588).
  const [sort, setSort] = useState<Sort>(() => {
    try {
      return parseSort(localStorage.getItem(SORT_KEY));
    } catch {
      return parseSort(null);
    }
  });
  const chooseSort = (s: Sort) => {
    clearFrozenOrder();
    setSort(s);
    try {
      localStorage.setItem(SORT_KEY, JSON.stringify(s));
    } catch {
      /* storage unavailable: the choice lasts until the window closes */
    }
  };
  const inOrder = (tasks: Task[], group: string) =>
    keepTaskOrder(sortTasks(tasks, sort, opened.last_changed, opened.created), currentFrozenOrder?.groups[group]);
  // The dependency tree (Task-A01-alpine458), remembered like the sort; one choice for both tabs.
  // The tasks whose children are folded away are remembered per project.
  const [depTree, setDepTree] = useState(() => {
    try {
      return parseDepTree(localStorage.getItem(DEP_TREE_KEY));
    } catch {
      return false;
    }
  });
  const chooseDepTree = (on: boolean) => {
    setDepTree(on);
    try {
      localStorage.setItem(DEP_TREE_KEY, on ? "on" : "off");
    } catch {
      /* storage unavailable: the choice lasts until the window closes */
    }
  };
  const [treeFolded, setTreeFolded] = useFold(opened.root, "tree");
  const stops = (task: Task) => stopFacts(task, box?.tasks ?? [], t, taskT);
  // The search box (Task-A01-36): the task list's search, emptied when another project opens. Cmd/Ctrl+F focuses it.
  const [query, setQuery] = useState("");
  const terms = searchTerms(query);
  const searching = terms.length > 0;
  const searchRef = useRef<HTMLInputElement>(null);
  // Keys go to the tab in front only (Task-A01-marble320).
  const active = useContext(TabActive);
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => setQuery(""), [opened.root]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!activeRef.current || !isSearchShortcut(e)) return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The groups in the order they are shown; the task pane's arrow keys follow this order.
  const groups: Group[] = [];
  if (box && groupBy === "iteration") {
    const places = iterationPlaces(iterations);
    for (const it of iterations) {
      groups.push({
        key: `i-${it.id}`,
        id: it.id,
        name: it.name,
        sub: iterationSub(it, t),
        empty: t("iteration.no_tasks"),
        tasks: inOrder(box.tasks.filter((task) => task.iteration === it.id), `i-${it.id}`),
        newTask: { area: null, iteration: it.id },
        edit: { kind: "iteration", id: it.id },
        iterationState: it.id === activeIteration ? "active" : it.state === "closed" ? "closed" : undefined,
        place: places.get(it.id),
      });
    }
    // Tasks with no iteration, or one that does not exist (reported above), come last.
    const unplanned = inOrder(box.tasks.filter((task) => !iterations.some((i) => i.id === task.iteration)), "unplanned");
    if (unplanned.length > 0)
      groups.push({ key: "unplanned", id: "", name: t("box.unplanned"), empty: "", tasks: unplanned, newTask: { area: null, iteration: null } });
  } else if (box) {
    for (const area of box.areas) {
      groups.push({
        key: `a-${area.id}`,
        id: area.id,
        name: area.name,
        empty: t("area.no_tasks"),
        tasks: inOrder(box.tasks.filter((task) => task.area === area.id), `a-${area.id}`),
        newTask: { area: area.id, iteration: null },
        edit: { kind: "area", id: area.id },
      });
    }
    const lost = inOrder(box.tasks.filter((task) => !box.areas.find((a) => a.id === task.area)), "lost");
    if (lost.length > 0) groups.push({ key: "lost", id: "?", name: t("box.unknown_area"), empty: "", tasks: lost });
  }
  // With a state filter, each group lists only the tasks in that state (its count stays whole)
  // and says how many it hides (Task-A01-42); a group with none left is not drawn, and the banner
  // under the tabs says how many were left out (Task-A01-44).
  // The Folder filter first (Task-A01-sketch327): groups then count only that folder's tasks.
  const byFolder =
    folderFilter.kind === "all"
      ? groups
      : groups
          .map((g) => ({ ...g, tasks: g.tasks.filter((task) => keepFolder(folderFilter, task)) }))
          .filter((g) => g.tasks.length > 0);
  const filtered = filterGroups(byFolder, stateFilter);
  // The tasks the Show filter's presets count (Task-A01-wigwam308): the Folder filter applied.
  const folderTasks = box ? (folderFilter.kind === "all" ? box.tasks : box.tasks.filter((task) => keepFolder(folderFilter, task))) : [];
  // A search keeps only the tasks that match, and groups with none are left out; each group left
  // holds a match, so it opens even if it was collapsed (the collapsed list itself is kept).
  const found = searchGroups(filtered, terms);
  const folded = collapsedWhileSearching(collapsed, found, terms);
  // Task-A01-48: with a filter on, a search lists only the tasks passing both (the search narrows
  // `filtered`, not the whole list); tasks it finds that the filter hides are only counted.
  const matches = searching && box ? box.tasks.filter((task) => taskMatches(task, terms)).length : 0;
  // Task-A01-44, A01-48: the banners under the tabs, the search's on top and the filter's under it.
  const banners = box
    ? taskListBanners({ kind: groupBy === "iteration" ? "iteration" : "area", filter: stateFilter, query: searching ? query : "", groups, filtered, found, matches }, t)
    : { search: [], filter: [] };
  // Nothing matches the filter: only the banner shows (Task-A01-44).
  const nothingShown = !searching && !isAll(stateFilter) && filtered.length === 0;
  // The dependency tree (Task-A01-alpine458): each group's tasks as tree lines, built from the
  // tasks the group shows now, so a blocker the filter hides is not a parent. The tasks are then
  // listed in the tree's order, without those a fold hides. A search opens every fold, so no
  // match is hidden.
  const idRank = new Map(depTree && box ? sortTasks(box.tasks, { key: "id", dir: "asc" }).map((task, i) => [task.id, i]) : []);
  const drawn: (Group & { rows?: TreeRow[] })[] = depTree
    ? found.map((g) => {
        const rows = depTreeRows(g.tasks, searching ? [] : treeFolded, idRank);
        // The group's count and progress still cover the tasks a fold hides.
        return { ...g, rows, tasks: rows.map((r) => r.task), counted: g.counted ?? g.tasks };
      })
    : found;
  // A blocker's hover text in Blocked by (Task-A01-border342): its title and the group it is in.
  const blockerTitle = (id: string) => {
    const blocker = box?.tasks.find((task) => task.id === id);
    if (!blocker) return t("tree.unknown_title", { id });
    const home = groups.find((g) => g.tasks.includes(blocker));
    const where = home ? [home.id, home.name].filter(Boolean).join(" ") : "";
    return where ? t("task.blocker_title", { title: blocker.title, where }) : blocker.title;
  };
  // Tasks in collapsed groups are hidden, so the arrow keys skip them.
  const shown = visibleItems(drawn, folded);
  const foldAll = (on: boolean) => setCollapsed((keys) => setKeys(keys, found.map((g) => g.key), on));

  // The task shown in the pane, by ID, so it stays selected when the taskbag reloads.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    const root = opened.root;
    const take = () => {
      if (!box) return;
      const jump = takeTaskJump(root);
      if (jump && box.tasks.some((task) => task.id === jump.id)) setSelectedId(jump.id);
    };
    const onEvent = (event: Event) => {
      const jump = (event as CustomEvent<TaskJump>).detail;
      if (!taskJumpIsFor(jump, root)) return;
      takeTaskJump(root);
      if (box?.tasks.some((task) => task.id === jump.id)) setSelectedId(jump.id);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === TASK_JUMP_KEY) take();
    };
    take();
    window.addEventListener(TASK_JUMP_EVENT, onEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(TASK_JUMP_EVENT, onEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, [opened.root, box?.tasks]);
  const selected = box?.tasks.find((task) => task.id === selectedId) ?? null;
  const selectTask = (id: string) => setSelectedId((now) => afterClick(now, id));
  // The selected task's history (Task-A01-17), read again whenever the taskbag reloads. Kept with
  // its task's ID, so another task never shows it and a reload does not blank it while reading.
  const [history, setHistory] = useState<{ id: string; history: TaskHistory | null } | null>(null);
  useEffect(() => {
    if (!selectedId) return;
    let live = true;
    messenger
      .taskHistory(opened.root, selectedId)
      .then((h) => live && setHistory({ id: selectedId, history: h }))
      .catch(() => live && setHistory({ id: selectedId, history: null }));
    return () => {
      live = false;
    };
  }, [messenger, opened, selectedId]);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  // Up and down move through the tasks as listed; Esc closes the pane.
  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (!activeRef.current || target?.closest("input, select, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        setSelectedId(null);
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const list = shownRef.current;
      const at = list.findIndex((task) => task.id === selectedId);
      const next = list[Math.max(0, Math.min(list.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))];
      if (next) {
        e.preventDefault();
        setSelectedId(next.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);
  useEffect(() => {
    if (selectedId) document.getElementById(`task-${selectedId}`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId, groupBy]);

  // The task pane's width (Task-A01-56): null is the default; a dragged width is kept in storage as
  // the pane's share of the list-and-pane box (Task-A01-61).
  const layoutRef = useRef<HTMLDivElement | null>(null);
  const [paneRatio, setPaneRatio] = useState<number | null>(() => {
    try {
      return parsePaneRatio(localStorage.getItem(PANE_WIDTH_KEY));
    } catch {
      return null;
    }
  });
  // The person's name for the task pane's changes (Task-A01-18): asked once, kept in the app's settings.
  const [ownerName, setOwnerName] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    messenger
      .ownerName()
      .then((n) => live && setOwnerName(n))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [messenger]);
  const saveOwnerName = async (name: string) => {
    await messenger.saveOwnerName(name);
    setOwnerName(name);
  };
  // Task-A01-47: when the list was last read and how, with Refresh now, under the banners; then
  // (Task-A01-wheel747, moved from the toolbar) the saved name changes are recorded as, on the same line.
  const refreshLine = (
    <div className="list-status">
      {refreshed && <RefreshLine refreshed={refreshed} onRefresh={() => onRefresh().catch(onError)} />}
      {/* Task-A01-40: the saved name changes are recorded as, and where to change it. */}
      <WhoLine name={ownerName} onSave={saveOwnerName} />
    </div>
  );
  const beginDeferredSortEdit = (edit: Edit): number | null => {
    if (sort.key !== "changed" || (edit.field !== "state" && edit.field !== "difficulty")) return null;
    let snapshot = frozenOrderRef.current;
    if (snapshot?.root !== opened.root || snapshot.refreshed !== refreshed) {
      const progress = deferredEdits.current;
      progress.generation += 1;
      progress.pending = 0;
      progress.applied = 0;
      snapshot = {
        root: opened.root,
        refreshed,
        groups: Object.fromEntries(groups.map((group) => [group.key, group.tasks.map((task) => task.id)])),
      };
      frozenOrderRef.current = snapshot;
      setFrozenOrder(snapshot);
    }
    deferredEdits.current.pending += 1;
    return deferredEdits.current.generation;
  };
  const finishDeferredSortEdit = (generation: number | null, applied: boolean) => {
    if (generation === null || deferredEdits.current.generation !== generation) return;
    const progress = deferredEdits.current;
    progress.pending = Math.max(0, progress.pending - 1);
    if (applied) {
      progress.applied += 1;
    } else if (progress.pending === 0 && progress.applied === 0) {
      frozenOrderRef.current = null;
      setFrozenOrder(null);
    }
  };
  // One task changed: shown in place (Task-A01-parade485). The changes below it reach further
  // (an iteration, approvals, AI decisions) and read the whole taskbag again, as before.
  const editTask = async (id: string, edit: Edit, fromListRow = false) => {
    if (!fromListRow && sort.key === "changed" && currentFrozenOrder) clearFrozenOrder();
    const generation = fromListRow ? beginDeferredSortEdit(edit) : null;
    try {
      await onChangeTask(() => messenger.editTask(opened.root, id, edit));
      finishDeferredSortEdit(generation, true);
    } catch (error) {
      finishDeferredSortEdit(generation, false);
      throw error;
    }
  };
  // The task pane's "New…" iteration (Task-A01-39): added, then the task planned in it.
  const planInNewIteration = async (id: string, iteration: NewIteration) => {
    await messenger.addIterationAndPlan(opened.root, id, iteration);
    await onReload().catch(() => undefined);
  };
  const reviewDecisions = async (id: string) => {
    await messenger.reviewAiDecisions(opened.root, id);
    await onReload().catch(() => undefined);
  };
  // Task-A01-baker800: Approve and Withdraw in the task pane (desktop only).
  const approveTask = async (id: string, shown: string, expires: string | null, ready: boolean) => {
    try {
      await messenger.approveTask(opened.root, id, shown, expires, ready);
    } finally {
      // Approve and make ready may have recorded the approval before refusing the second step.
      await onReload().catch(() => undefined);
    }
  };
  const withdrawApproval = async (id: string, reason: string) => {
    await messenger.withdrawApproval(opened.root, id, reason);
    await onReload().catch(() => undefined);
  };

  // New tasks, areas and iterations (Task-A01-19): one form open at a time, with the next free IDs
  // suggested, read again whenever the taskbag reloads.
  const [creating, setCreating] = useState<Creating | null>(null);
  const [nextIds, setNextIds] = useState<NextIds | null>(null);
  useEffect(() => {
    let live = true;
    messenger
      .nextIds(opened.root)
      .then((n) => live && setNextIds(n))
      .catch(() => live && setNextIds(null));
    return () => {
      live = false;
    };
    // Not after a change to one task shown in place (Task-A01-parade485): no ID was taken.
  }, [messenger, opened.root, box?.areas, box?.iterations, box?.tasks.length]);
  const add = async (request: AddRequest) => {
    let shown: string | null = null;
    if (request.kind === "task") {
      // A task made while a folder is chosen in the Folder filter belongs to it (Task-A01-sketch327).
      shown = (await messenger.addTask(opened.root, { ...request.task, folders: newTaskFolders(folderFilter) })).id;
    } else if (request.kind === "area") {
      await messenger.addArea(opened.root, request.id, request.name);
    } else {
      await messenger.addIteration(opened.root, request.iteration);
    }
    setCreating(null);
    await onReload().catch(() => undefined);
    // The new task opens in the pane, so it can be changed further right away.
    if (shown) setSelectedId(shown);
  };
  const createForm = (c: Creating) =>
    box && (
      <CreateForm
        key={c.kind === "task" ? c.group : c.kind}
        creating={c}
        areas={box.areas}
        iterations={iterations}
        next={nextIds}
        base={baseChoice(box.tasks, opened.branches)}
        ownerName={ownerName}
        onSaveName={saveOwnerName}
        onAdd={add}
        onClose={() => setCreating(null)}
      />
    );
  // Renaming, changing and deleting areas and iterations (Task-A01-29): one Edit form open at a
  // time, in its group; opening it closes a New form, and the other way round.
  const [editing, setEditing] = useState<Editing | null>(null);
  const startCreating = (c: Creating) => {
    setEditing(null);
    setCreating(c);
  };
  const startEditing = (e: Editing) => {
    setCreating(null);
    setEditing(e);
  };
  const saveGroup = async (e: Editing, draft: GroupDraft) => {
    if (e.kind === "area") await messenger.renameArea(opened.root, e.id, draft.name.trim());
    else await messenger.changeIteration(opened.root, e.id, toIterationChange(draft));
    setEditing(null);
    await onReload().catch(() => undefined);
  };
  const deleteGroup = async (e: Editing) => {
    if (e.kind === "area") await messenger.deleteArea(opened.root, e.id);
    else await messenger.deleteIteration(opened.root, e.id);
    setEditing(null);
    await onReload().catch(() => undefined);
  };
  const editForm = (e: Editing) => {
    const item = e.kind === "area" ? box?.areas.find((a) => a.id === e.id) : iterations.find((i) => i.id === e.id);
    return (
      item && (
        <GroupEditForm
          key={`${e.kind}-${e.id}`}
          editing={e}
          item={item}
          ownerName={ownerName}
          onSaveName={saveOwnerName}
          onSave={(draft) => saveGroup(e, draft)}
          onDelete={() => deleteGroup(e)}
          onClose={() => setEditing(null)}
        />
      )
    );
  };
  const editingIn = (g: Group) => (g.edit && editing?.kind === g.edit.kind && editing.id === g.edit.id ? editing : null);
  // Which group's New task form is open, if any.
  const creatingIn = (key: string) => (creating?.kind === "task" && creating.group === key ? creating : null);

  const openLink = (href: string) => {
    if (selected) messenger.openTaskLink(opened.root, selected.id, href).catch(onError);
  };
  /** The task Work on it… is open for (Task-A03-galley051). */
  const [proceeding, setProceeding] = useState<Task | null>(null);
  /** The task Prepare a handoff… is open for; its dialog follows the task as it changes. */
  const [handingOver, setHandingOver] = useState<string | null>(null);
  const handOverTask = handingOver ? box?.tasks.find((t) => t.id === handingOver) : undefined;
  // Monitor ready tasks (Task-A03-moth285): the desktop app only, where agent sessions run. The
  // dialog opens from the top bar or the active iteration's card.
  const monitor = useMonitor({ messenger, root: opened.root, active: activeIteration, onError: onFailure });
  const [monitorFrom, setMonitorFrom] = useState<OpenedFrom | null>(null);
  /** The run Edit monitor… is open for (A03-yolk481); the dialog closes when the run ends. */
  const [editingRun, setEditingRun] = useState<string | null>(null);
  const editRun = editingRun ? monitor.runs.find((r) => r.id === editingRun) : undefined;
  const monitorControl = (from: OpenedFrom) =>
    box && (
      <MonitorControl
        monitor={monitor}
        tasks={box.tasks}
        lostAfter={lostAfter} ready={readyTasks(box.tasks, box.areas, iterations, activeIteration).length}
        root={opened.root}
        onOpen={() => setMonitorFrom(from)}
        onEdit={(run) => setEditingRun(run.id)}
        onOpenSession={(id) => messenger.openAgentSession(opened.root, id)}
        onOpenTask={(id) => setSelectedId((now) => afterClick(now, id))}
        onError={onError}
        onNeedYou={() => chooseFilter(presetFilter("needs_you", ladder))}
      />
    );

  return (
    <>
      {/* The update notice above already says the taskbag is from an older Allomos (owner, 2026-10-12: once only). */}
      {shownIssues.length > 0 && <Issues issues={shownIssues} onDownload={() => messenger.openDownloadPage().catch(onError)} />}
      {box ? (
        <>
          {box && (
            <div className="list-tools">
              <div className="group-by" role="group" aria-label={t("group.label")}>
                {(["area", "iteration"] as const).map((g) => (
                  <button key={g} type="button" aria-pressed={groupBy === g} onClick={() => choose(g)}>
                    {t(g === "area" ? "group.by_area" : "group.by_iteration")}
                  </button>
                ))}
              </div>
              <FilterMenu filter={stateFilter} tasks={folderTasks} onChange={chooseFilter} />
              {showFolders(folders) && (
                <label className="state-filter small">
                  {t("filter.folder")}{" "}
                  <select value={folderFilterValue(folderFilter)} onChange={(e) => chooseFolder(e.target.value)}>
                    <option value="all">{t("filter.all_folders")}</option>
                    {folders.map((f) => (
                      <option key={f.name} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                    <option value="none">{t("filter.no_folder")}</option>
                  </select>
                </label>
              )}
              <SortMenu
                sort={sort}
                onChange={chooseSort}
                tree={depTree}
                onTree={chooseDepTree}
                stale={Boolean(currentFrozenOrder && sort.key === "changed")}
                onReorder={clearFrozenOrder}
              />
              <SearchBox ref={searchRef} value={query} onChange={setQuery} />
              {/* Task-A01-26: for the list shown now. */}
              <span className="fold-all">
                <button type="button" className="link small" onClick={() => foldAll(true)}>
                  {t("fold.collapse_all")}
                </button>
                <button type="button" className="link small" onClick={() => foldAll(false)}>
                  {t("fold.expand_all")}
                </button>
              </span>
              {/* Task-A03-moth285: the top bar's button; the Iterations tab has it on the active
                  iteration's card instead, and its status bar here only when there is none. */}
              {canOpenSessions && (groupBy === "area" || (!activeIteration && (monitor.runs.length > 0 || monitor.lost.length > 0))) && monitorControl("top")}
            </div>
          )}
          {/* Task-A01-egg896: one band across the top of both the list and the task pane, so the pane
              starts level with the list. */}
          <div className="list-notices">
            {refreshLine}
            {!searching && !nothingShown && groupBy === "iteration" && iterations.length === 0 && box.tasks.length > 0 && (
              <p className="muted small">
                {rich("box.no_iterations", { add: <code>alm add iteration</code>, plan: <code>alm plan</code> })}
              </p>
            )}
          </div>
          {/* The list scrolls on its own, so its scroll bar stays beside the list, not beside the pane. */}
          <div
            ref={layoutRef}
            className={selected ? (paneRatio !== null ? "list-layout with-pane sized" : "list-layout with-pane") : "list-layout"}
            style={paneRatio !== null ? ({ "--pane-width": `${paneRatio * 100}%` } as CSSProperties) : undefined}
          >
            <div className="areas">
              <ListBanners search={banners.search} filter={banners.filter} onShowAll={() => chooseFilter(allTicked(ladder))} />
              {drawn.map((g) => (
                <TaskGroup
                  key={g.key}
                  anchor={`group-${g.key}`}
                  id={g.id}
                  name={g.name}
                  sub={g.sub}
                  iterationState={g.iterationState}
                  place={g.place}
                  empty={g.empty}
                  tasks={g.tasks}
                  tree={
                    g.rows &&
                    ((id) => {
                      const row = g.rows!.find((r) => r.task.id === id);
                      return row && { row, onFold: () => setTreeFolded((keys) => toggleKey(keys, id)), };
                    })
                  }
                  counted={g.counted}
                  hidden={!searching && !isAll(stateFilter) ? hiddenByFilter(stateFilter, g.counted ?? []) : undefined}
                  onShowAll={() => chooseFilter(allTicked(ladder))}
                  stops={stops}
                  blockerTitle={blockerTitle}
                  onOpenSession={canOpenSessions ? (id) => messenger.openAgentSession(opened.root, id) : undefined}
                  onProceed={canOpenSessions ? setProceeding : undefined}
                  onError={onError}
                  stateMenu={{ ownerName, onSaveName: saveOwnerName, onEdit: (id, edit) => editTask(id, edit, true) }}
                  selectedId={selectedId}
                  onSelect={selectTask}
                  terms={terms}
                  modified={opened.last_changed}
                  lostAfter={lostAfter}
                  collapsed={folded.includes(g.key)}
                  onToggle={() => setCollapsed((keys) => toggleKey(keys, g.key))}
                  onNewTask={
                    g.newTask && box.areas.length > 0
                      ? () => startCreating({ kind: "task", group: g.key, area: g.newTask!.area, iteration: g.newTask!.iteration })
                      : undefined
                  }
                  form={creatingIn(g.key) && createForm(creatingIn(g.key)!)}
                  onEdit={g.edit && (() => startEditing(g.edit!))}
                  editForm={editingIn(g) && editForm(editingIn(g)!)}
                  monitor={canOpenSessions && g.iterationState === "active" ? monitorControl("iteration") : undefined}
                />
              ))}
              {!searching && groupBy === "area" && box.areas.length === 0 && box.tasks.length === 0 && (
                <p className="muted">{t("box.empty")}</p>
              )}
              {/* Matches the filter hides are not "nothing": the filter banner says so (Task-A01-48). */}
              {searching && matches === 0 && (
                <p className="muted search-none" role="status">
                  {t("search.nothing", { query: query.trim() })}
                </p>
              )}
              {/* Task-A01-19: a new area at the end of the by-area list, a new iteration at the end of the by-iteration list. */}
              {searching || nothingShown ? null : creating && creating.kind !== "task" && creating.kind === groupBy ? (
                createForm(creating)
              ) : (
                <p className="add-group">
                  <button type="button" className="link small" onClick={() => startCreating({ kind: groupBy === "iteration" ? "iteration" : "area" })}>
                    {t(groupBy === "iteration" ? "create.new_iteration_button" : "create.new_area_button")}
                  </button>
                </p>
              )}
            </div>
            {/* Task-A01-56: drag the pane's inner edge to change its width; it is kept for next time. */}
            {selected && <PaneResizer layout={layoutRef} ratio={paneRatio} onRatio={setPaneRatio} />}
            {selected && (
              <TaskPane
                task={selected}
                version={opened.versions?.[selected.id] ?? null}
                tasks={box.tasks}
                area={box.areas.find((a) => a.id === selected.area)}
                iteration={iterations.find((i) => i.id === selected.iteration)}
                onClose={() => setSelectedId(null)}
                onOpenTask={selectTask}
                onLink={openLink}
                history={history?.id === selected.id ? history.history : null}
                labels={ladder}
                iterations={iterations}
                ownerName={ownerName}
                onSaveName={saveOwnerName}
                onEdit={(edit) => editTask(selected.id, edit)}
                onReview={() => reviewDecisions(selected.id)}
                onApprove={canOpenSessions ? (shown, expires, ready) => approveTask(selected.id, shown, expires, ready) : undefined}
                onWithdraw={canOpenSessions ? withdrawApproval : undefined}
                nextIterationId={nextIds?.iteration ?? null}
                onNewIteration={(iteration) => planInNewIteration(selected.id, iteration)}
                folders={folders}
                onOpenSession={canOpenSessions ? () => messenger.openAgentSession(opened.root, selected.id) : undefined}
                onTakeOver={canOpenSessions ? () => setProceeding(selected) : undefined}
                onHandOver={canOpenSessions ? () => setHandingOver(selected.id) : undefined}
                lostAfter={lostAfter}
                lastChange={opened.last_changed?.[selected.id]}
                reader={canOpenSessions ? evidenceReader(messenger, opened.root) : undefined}
              />
            )}
          </div>
        </>
      ) : (
        <p className="muted">
          {t(
            issues.some((i) => i.problem.code === "taskbag_to_move_in")
              ? "box.move_in"
              : issues.some((i) => i.problem.code === "taskbag_newer")
                ? "box.needs_newer_app"
                : "box.no_project",
          )}
        </p>
      )}
      {monitorFrom && box && (
        <MonitorDialog
          messenger={messenger}
          root={opened.root}
          tasks={box.tasks}
          areas={box.areas}
          iterations={iterations}
          activeIteration={activeIteration}
          from={monitorFrom}
          onStart={(scope, agents, quiet, every, _offered, sessions, difficulties, models, efforts) => {
            setMonitorFrom(null);
            monitor.start(scope, agents, quiet, every, sessions, difficulties, models, efforts);
          }}
          onClose={() => setMonitorFrom(null)}
        />
      )}
      {editRun && box && (
        <MonitorDialog
          key={editRun.id}
          messenger={messenger}
          root={opened.root}
          tasks={box.tasks}
          areas={box.areas}
          iterations={iterations}
          activeIteration={activeIteration}
          from="iteration"
          editing={editRun}
          onStart={() => undefined}
          onSave={(settings) => {
            setEditingRun(null);
            monitor.edit(editRun, settings);
          }}
          onClose={() => setEditingRun(null)}
        />
      )}
      {handOverTask && (
        <HandoverDialog
          messenger={messenger}
          root={opened.root}
          task={handOverTask}
          lostAfter={lostAfter}
          lastChange={opened.last_changed?.[handOverTask.id]}
          canOpenSession={canOpenSessions}
          onTakeOver={() => {
            setHandingOver(null);
            setProceeding(handOverTask);
          }}
          onClose={() => setHandingOver(null)}
        />
      )}
      {proceeding && (
        <ProceedDialog
          messenger={messenger}
          root={opened.root}
          task={proceeding}
          interval={intervalMinutes(box?.project)}
          lostAfter={lostAfter}
          lastChange={opened.last_changed?.[proceeding.id]}
          working={opened.branches?.[proceeding.id]?.working ?? null}
          onHandOver={() => {
            setProceeding(null);
            setHandingOver(proceeding.id);
          }}
          onOpenTask={setSelectedId}
          onClose={(message) => {
            setProceeding(null);
            if (message) onNotice(message);
          }}
        />
      )}
    </>
  );
}
/** An iteration's release and dates, for the line under its name. */
function iterationSub(it: Iteration, t: ReturnType<typeof useI18n>["t"]): string {
  const parts: string[] = [];
  if (it.release) parts.push(t("iteration.release", { release: it.release }));
  if (it.start && it.end) parts.push(t("iteration.dates", { start: it.start, end: it.end }));
  else if (it.start) parts.push(t("iteration.from", { start: it.start }));
  else if (it.end) parts.push(t("iteration.until", { end: it.end }));
  return parts.join(" · ");
}

function Issues({ issues, onDownload }: { issues: Issue[]; onDownload: () => void }) {
  const { t, rich, problem } = useI18n();
  // A taskbag from a newer Allomos is not a broken file: same look, but titled "Please update
  // Allomos" and without the file and field (owner, 2026-10-12).
  const newer = issues.some((i) => i.problem.code === "taskbag_newer");
  return (
    <section className="issues" aria-label={t("issues.label")}>
      <h2>
        {newer
          ? t("update.newer_title")
          : issues.length === 1
            ? t("issues.title_one")
            : t("issues.title_other", { count: issues.length })}
      </h2>
      <ul>
        {issues.map((i, n) => (
          <li key={n}>
            {i.problem.code !== "taskbag_newer" && (
              <>
                <code>{i.file}</code>
                {i.field && <> · {rich("issues.field", { field: <code>{i.field}</code> })}</>}
              </>
            )}
            <span>{problem(i.problem)}</span>
            {/* A newer taskbag: where to get the newer Allomos (owner, 2026-10-12). */}
            {i.problem.code === "taskbag_newer" && (
              <button type="button" className="link" onClick={onDownload}>
                {t("update.download")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One group of the task list: an area or an iteration, with its progress and its tasks. */
function TaskGroup({
  anchor,
  id,
  name,
  sub,
  iterationState,
  place,
  empty,
  tasks,
  tree,
  counted,
  hidden,
  onShowAll,
  stops,
  blockerTitle,
  selectedId,
  onSelect,
  terms,
  modified,
  lostAfter,
  collapsed,
  onToggle,
  onNewTask,
  form,
  onEdit,
  editForm,
  onOpenSession,
  onProceed,
  onError,
  stateMenu,
  monitor,
}: {
  /** The section's element ID, so a link can bring it into view (Task-A03-meteor649). */
  anchor?: string;
  id: string;
  name: string;
  sub?: string;
  /** An active or closed iteration: a badge and colour of its own (Task-A01-root343). The active
   * one is the one marked active, or else the first planned one, as alm finds it. */
  iterationState?: "active" | "closed";
  place?: number;
  empty: string;
  tasks: Task[];
  /** Each task's place in the dependency tree, when the tree is on (Task-A01-alpine458). */
  tree?: (id: string) => TreeMark | undefined;
  /** Every task of the group, for its count and progress, when `tasks` is filtered by state. */
  counted?: Task[];
  /** What the state filter hides in this group (Task-A01-42); not given without a filter or while searching. */
  hidden?: Hidden;
  /** Turns the state filter off. */
  onShowAll?: () => void;
  /** Why a stopped task is stopped: its Waiting on or Blocked by fact (Task-A01-cactus586). */
  stops?: (task: Task) => StopFact[];
  blockerTitle?: (id: string) => string;
  /** When each task last changed (UTC), by task ID (Task-A01-52), one of each row's facts. */
  modified?: Record<string, string>;
  /** The project's lost limit, in minutes (Task-A01-kernel761). */
  lostAfter: number;
  selectedId: string | null;
  /** Clicking a task opens it in the task pane; clicking it again closes the pane. */
  onSelect: (id: string) => void;
  /** The search's words, marked in each task (Task-A01-36); empty when not searching. */
  terms: string[];
  /** Only the header shows: name, count and progress (Task-A01-26). */
  collapsed: boolean;
  onToggle: () => void;
  /** Opens the New task form in this group (Task-A01-19); not given where no task can be added. */
  onNewTask?: () => void;
  /** The New task form, when it is open in this group. */
  form?: ReactNode;
  /** Opens this area's or iteration's Edit form (Task-A01-29); not given for Unplanned or an unknown area. */
  onEdit?: () => void;
  /** The Edit form, when it is open in this group. */
  editForm?: ReactNode;
  /** Reopens a task's recorded session from its holder's name (Task-A01-cactus586); the desktop app only. */
  onOpenSession?: (id: string) => Promise<void>;
  /** Opens Work on it… for a task nobody holds (Task-A03-galley051), or Take over… for a lost one
   * (Task-A01-voyage603); the desktop app only. */
  onProceed?: (task: Task) => void;
  onError: (e: unknown) => void;
  /** The rows' state menu (Task-A01-frost005). */
  stateMenu?: ComponentProps<typeof TaskRow>["stateMenu"];
  /** The active iteration's Monitor ready tasks button, or its status bar (Task-A03-moth285). */
  monitor?: ReactNode;
}) {
  const { t } = useI18n();
  const taskT = useTaskT();
  const all = counted ?? tasks;
  const { done, total, pct } = groupCount(all.map((t) => t.state));
  const editButton = onEdit && (
    <button type="button" className="link small group-edit" onClick={onEdit} aria-label={t("group_edit.edit_aria", { group: name })}>
      {t(iterationState ? "group_edit.edit_iteration_button" : "group_edit.edit_button")}
    </button>
  );
  return (
    <section id={anchor} className={["area", collapsed ? "collapsed" : "", iterationState ? `${iterationState}-iteration` : ""].filter(Boolean).join(" ")}>
      <header className="area-head">
        {/* Edit sits on the title line, after the name and badge, beside the fold button and
            outside the heading, so it never folds the group (Task-A01-sorbet602). */}
        <div className="title-line">
          <h2>
            <button type="button" className="fold" aria-expanded={!collapsed} onClick={onToggle}>
              {place !== undefined && <span className="place">{place}</span>}
              {id && <span className="id">{id}</span>} {name}
            </button>
            {iterationState && <span className={`badge iteration-${iterationState}`}>{t(`iteration.state_${iterationState}`)}</span>}
          </h2>
          {onEdit && !editForm && !iterationState && editButton}
        </div>
        {/* An iteration's card (A03-yolk481): the count and Edit iteration at the right of the
            title line, so Edit is not taken for Edit monitor… below. */}
        <span className="head-end">
          <span className="count">{t("area.count", { done, total })}</span>
          {onEdit && !editForm && iterationState && editButton}
        </span>
        {sub && <span className="sub">{sub}</span>}
        <div className="meter" role="img" aria-label={t("area.meter", { pct })}>
          <div style={{ width: `${pct}%` }} />
        </div>
        {/* The Auto-monitor section, or its button, under the progress bar (A03-yolk481). */}
        {monitor && <div className="group-monitor">{monitor}</div>}
        {onNewTask && !form && (
          <span className="group-actions">
            <button type="button" className="link small new-task" onClick={onNewTask} aria-label={t("create.new_task_aria", { group: name })}>
              {t("create.new_task_button")}
            </button>
          </span>
        )}
      </header>
      {editForm}
      {form}
      {collapsed ? null : tasks.length === 0 ? (
        !hidden?.count && <p className="muted small">{empty}</p>
      ) : (
        <ul className="tasks">
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              tree={tree?.(task.id)}
              selected={task.id === selectedId}
              onSelect={onSelect}
              terms={terms}
              stops={stops?.(task) ?? []}
              blockerTitle={blockerTitle}
              modified={modified?.[task.id]}
              lostAfter={lostAfter}
              onOpenSession={onOpenSession}
              onProceed={onProceed}
              onError={onError}
              stateMenu={stateMenu}
            />
          ))}
        </ul>
      )}
      {!collapsed && hidden && hidden.count > 0 && (
        <p className="filter-hidden small">
          <span>{hiddenText(hidden, t, taskT)}</span>{" "}
          <button type="button" className="link small" onClick={onShowAll}>
            {t("filter.show_all")}
          </button>
        </p>
      )}
    </section>
  );
}
