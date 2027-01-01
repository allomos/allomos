import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { TaskLanguageProvider, useI18n } from "./i18n";
import type { Message } from "./i18n";
import { usePaced } from "./usePaced";
import { followPace } from "./paceFlow";
import type { ConnectResult } from "./AgentsPanel";
import { ConfirmDialog } from "./ConfirmDialog";
import { ProgressDialog } from "./ProgressDialog";
import { SetupWizard } from "./SetupWizard";
import { BuildAppDialog } from "./BuildAppDialog";
import { AppSharingNotice } from "./AppSharingNotice";
import { MoveCardsDialog } from "./MoveCardsDialog";
import { cardRows, cardsNotice, oldHandoffs, tasksInStart } from "./moveCardsFlow";
import type { MoveIn } from "./moveCardsFlow";
import { directStep, neverConnected, newFiles, stillMissing } from "./setupFlow";
import { offersDownload } from "./updateFlow";
import { outdatedFiles, upgradeFrom } from "./versionFlow";
import { UpdateTaskbagNotice } from "./UpdateTaskbagNotice";
import { AlmOffer, Banner, UpdateOffer } from "./DesktopOffers";
import { TopActions } from "./SkillsDialog";
import { SettingsDialog } from "./SettingsDialog";
import { LanDialog } from "./LanDialog";
import { LanguagePicker } from "./LanguagePicker";
import { Welcome } from "./Welcome";
import { TaskbagView } from "./TaskbagView";
import { whatChanged, type Refreshed } from "./refreshFlow";
import { withTaskChange, type TaskChange } from "./taskChangeFlow";
import {
  decorated,
  withBlocked,
} from "./stopFlow";
import { BrandMark } from "./BrandMark";
import { projectFolder } from "./paths";
import { RecentDialog } from "./RecentDialog";
import { keepListed, noteOpened, readRecent, readRecentInfo, RECENT_INFO_KEY, RECENT_KEY, RECENT_MAX, type RecentInfoMap } from "./recentFlow";
import type { AppSettingsMessenger, DesktopMessenger, TaskbagMessenger } from "./messengerPorts";
import { TabActive } from "./tabActive";
import type { TabStart } from "./tabsFlow";
import { isProblem, type InstructionFiles, type Opened, type Problem, type SetupState } from "./types";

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
  desktop,
  companion,
  settings,
  start = AT_STARTUP,
}: {
  messenger: TaskbagMessenger;
  /** Desktop-host capabilities (omitted on the LAN browser companion). */
  desktop?: DesktopMessenger;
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
    if (!root || !desktop) return;
    try {
      let check = await desktop.versionCheck(root).catch(() => null);
      let start = tasksInStart(check);
      if (start.aside) {
        const fresh = await desktop.moveTaskbagAside(root);
        show(fresh, null);
        // The dialog asks the agent itself: the setup wizard does not open on its own.
        setSkipped(true);
        check = await desktop.versionCheck(fresh.root).catch(() => null);
        start = tasksInStart(check);
      }
      const files = outdatedFiles(check);
      setMovingCards({ moveIn: start.moveIn, section: files.length > 0 ? files.join(", ") : null, upgrade: upgradeFrom(check) });
    } catch (e) {
      setError(errorNote(e));
    }
  }, [desktop, show]);

  /** The open-folder flow (docs/product/OPEN-FOLDER-FLOW.md): the open taskbag's project folder,
   * agent instructions and tasks, and whether the person put off connecting agents this time. */
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [skipped, setSkipped] = useState(false);
  /** Instruction files that were missing when agents were connected: watched until they appear. */
  const [watch, setWatch] = useState<{ project: string; before: InstructionFiles; since: number } | null>(null);
  const refreshSetup = useCallback(
    async (root: string) => {
      if (!desktop) return;
      try {
        const state = await desktop.projectSetup(root);
        if (openedRef.current?.root === root) setSetup(state);
      } catch (e) {
        // A newer format is already in the problem list above the tasks (Task-A01-25); an older
        // Allomos's taskbag in the notice offering to move its tasks in (Task-A01-45).
        if (isProblem(e) && ["taskbag_newer", "taskbag_to_move_in"].includes(e.code)) return;
        setError(errorNote(e));
      }
    },
    [desktop],
  );

  const openFolder = useCallback(
    async (path: string) => {
      if (!desktop) return;
      setError(null);
      try {
        const info = await desktop.inspectFolder(path);
        const i = info.inspection;
        if (i.kind === "found") {
          // Already open in another window: that window comes forward instead (owner, 2026-10-12).
          if (await desktop.showProjectElsewhere(i.root).catch(() => false)) return;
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
    [desktop, messenger, show, openWizard],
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
    if (desktop && active) void desktop.setConnectEnabled(hasTaskbag).catch(() => undefined);
  }, [desktop, hasTaskbag, active]);

  /** Connect with the agents closed (the wizard's last step). */
  const connected = (result: ConnectResult) => {
    const message = result.message;
    if (message) setNotices((list) => [...list, { text: message }]);
    if (result.watch) setWatch({ ...result.watch, since: Date.now() });
  };

  // The restart notice: an AGENTS.md or CLAUDE.md that did not exist before agents were connected
  // has appeared. Agent sessions read these files when they start, so only new ones know.
  useEffect(() => {
    if (!watch || !desktop) return;
    let live = true;
    const look = async () => {
      if (Date.now() - watch.since > WATCH_FILES_FOR_MS) return setWatch(null);
      const now = await desktop.instructionFiles(watch.project).catch(() => null);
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
  }, [desktop, watch]);

  // Follow changes made outside the window (by `alm` or by hand): reload when the files change.
  const root = opened?.root;
  // The outside witness's daily checkpoint (Task-A01-bake791): while a project is open, ask now
  // and every few minutes. Nothing happens unless the witness is on and set to daily and the last
  // checkpoint is a day old; offline, the fingerprint waits and is sent later.
  useEffect(() => {
    if (!root || !desktop) return;
    const tick = () => void desktop.witnessTick(root).catch(() => null);
    tick();
    const timer = window.setInterval(tick, WITNESS_TICK_MS);
    return () => window.clearInterval(timer);
  }, [desktop, root]);
  // The app knows which tab shows which project, and the window is named after the tab in front
  // (Task-A01-27, Task-A01-marble320); a rename shows at once.
  const shownName = opened?.loaded.taskbag?.project.name ?? null;
  useEffect(() => {
    if (opening || !desktop) return;
    void desktop.setWindowProject(root ?? null, shownName).catch(() => undefined);
  }, [desktop, root, shownName, opening]);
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
    if (!desktop) {
      setPushed(false);
      return;
    }
    let live = true;
    let stop: (() => void) | undefined;
    desktop.followTaskbag(root, () => followRef.current()).then(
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
  }, [desktop, root]);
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
    if (!desktop || start.how === "blank") return;
    if (start.how === "open") {
      // A folder that is gone shows the usual message, and leaves Open Recent.
      const folder = start.root;
      void (async () => {
        const info = await desktop.inspectFolder(folder).catch(() => null);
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
        const info = await desktop.inspectFolder(folder).catch(() => null);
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
        given = await desktop.startupFolder();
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
        if (given && (await desktop.inspectFolder(given).catch(() => null))?.inspection.kind === "not_a_folder") {
          try {
            localStorage.removeItem(LAST_ROOT_KEY);
          } catch {
            /* storage unavailable: nothing to forget */
          }
          const folder = projectFolder(given);
          if ((await desktop.inspectFolder(folder).catch(() => null))?.inspection.kind === "not_a_folder") {
            changeRecent((list) => list.filter((f) => f !== folder));
          }
          return;
        }
      }
      if (given) await openFolder(given);
    })();
  }, [desktop, messenger, openFolder, changeRecent, companion, show, start]);

  // The menu is shared by every window: the window in front sets Connect with the Agents… and
  // Open Recent (which other windows may have changed) whenever it comes forward.
  const hasTaskbagRef = useRef(false);
  useEffect(() => {
    if (!desktop) return;
    const stop = desktop.onWindowFocus(() => {
      void desktop.setConnectEnabled(hasTaskbagRef.current).catch(() => undefined);
      setRecent(readRecent());
    });
    return () => void stop.then((f) => f()).catch(() => undefined);
  }, [desktop]);

  // Tasks are written in the interface's language unless the taskbag says otherwise (Task-A01-21):
  // `alm task-language` reads the language saved here.
  useEffect(() => {
    if (!desktop) return;
    void desktop.saveUiLanguage(language).catch(() => undefined);
  }, [desktop, language]);

  // The menu's words follow the interface's language.
  useEffect(() => {
    if (!desktop) return;
    void desktop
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
  }, [desktop, t]);

  // File → Open Recent: show the list; open a chosen folder (a folder that is gone leaves the
  // list and shows the usual message); Clear Menu empties it.
  useEffect(() => {
    if (!desktop) return;
    void desktop.setRecentFolders(recent).catch(() => undefined);
  }, [desktop, recent]);
  const openRecent = useCallback(
    async (folder: string) => {
      if (!desktop) return;
      const info = await desktop.inspectFolder(folder).catch(() => null);
      if (info?.inspection.kind === "not_a_folder") changeRecent((list) => list.filter((f) => f !== folder));
      await openFolder(folder);
    },
    [desktop, openFolder, changeRecent],
  );
  useEffect(() => {
    if (!desktop) return;
    const stopClear = desktop.onClearRecentMenu(() => changeRecent(() => []));
    // File → Connect with the Agents… (enabled while a taskbag is open): the wizard at step 4, or
    // step 3 while no project folder is known.
    const stopConnect = desktop.onConnectMenu(() => {
      const root = openedRef.current?.root;
      if (root) openWizard({ resume: { root, at: 4 } });
    });
    // File → Update the Taskbag… (enabled while a taskbag is open, Task-A00-30, Task-A01-45).
    const stopCards = desktop.onMoveTasksInMenu(() => void openTasksIn());
    // File → Devices on Your Network… (Task-A04-02-01): an app setting, with or without a taskbag.
    const stopLan = desktop.onLanMenu(() => setLanShown(true));
    // Settings… (Task-A05-cookie962): the one settings dialog, at its Allomos group.
    const stopSettings = desktop.onSettingsMenu(() => setSettingsShown("app"));
    return () => {
      void stopSettings.then((f) => f()).catch(() => undefined);
      void stopLan.then((f) => f()).catch(() => undefined);
      void stopClear.then((f) => f()).catch(() => undefined);
      void stopConnect.then((f) => f()).catch(() => undefined);
      void stopCards.then((f) => f()).catch(() => undefined);
    };
  }, [desktop, changeRecent, openWizard, openTasksIn]);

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

  const fullDesktop = useMemo(() => (desktop ? { ...messenger, ...desktop } : undefined), [messenger, desktop]);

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
        {opened?.loaded.taskbag && desktop && !companion && (
          <TopActions
            messenger={desktop}
            opened={opened}
            onNotice={(message) => setNotices((list) => [...list, { text: message }])}
          />
        )}
        <LanguagePicker />
        {/* New window… became the tab bar's + (Task-A01-marble320). */}
      </header>

      <main className="main">
        {opened && desktop && !companion && <AppSharingNotice key={opened.root} messenger={desktop} opened={opened} />}
        {desktop && !companion && active && <UpdateOffer messenger={desktop} onError={(e) => setError(errorNote(e))} />}
        {desktop && !companion && active && <AlmOffer messenger={desktop} onError={(e) => setError(errorNote(e))} />}
        {error && (
          <Banner kind="error" onClose={() => setError(null)}>
            {noteText(error)}
            {desktop && "problem" in error && offersDownload(error.problem) && (
              <>
                {" "}
                <button type="button" className="link" onClick={() => desktop.openDownloadPage().catch((e) => setError(errorNote(e)))}>
                  {t("update.download")}
                </button>
              </>
            )}
          </Banner>
        )}
        {notices.map((n, i) => (
          <Banner key={i} kind="ok" onClose={() => setNotices((list) => list.filter((_, j) => j !== i))}>
            {noteText(n)}
          </Banner>
        ))}
        {opened && desktop && !companion && (
          <UpdateTaskbagNotice
            messenger={desktop}
            root={opened.root}
            cards={cardsNotice(opened)}
            handoffs={oldHandoffs(opened).length}
            onUpdate={openTasksIn}
            onOlder={setOlderShown}
            changes={taskbagChanges}
          />
        )}
        {opened && desktop && movingCards && (
          <MoveCardsDialog
            messenger={desktop}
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
        {lanShown && desktop && <LanDialog messenger={desktop} onClose={() => setLanShown(false)} />}
        {settingsShown && fullDesktop && (settings || opened?.loaded.taskbag) && (
          <SettingsDialog
            // Settings… while it is open at the taskbag's group goes to the Allomos group.
            key={settingsShown}
            messenger={fullDesktop}
            app={settings}
            at={settingsShown}
            fileManagerKey={FILE_MANAGER_KEY}
            taskbag={
              opened?.loaded.taskbag
                ? {
                    name: opened.loaded.taskbag.project.name,
                    format: opened.loaded.taskbag.project.format,
                    root: opened.root,
                    onShowInFileManager: () => fullDesktop.showInFileManager(opened.root).catch((e) => setError(errorNote(e))),
                    labels: opened.loaded.taskbag.project.labels,
                    taskLanguage: opened.loaded.taskbag.project.task_language,
                    onRename: async (name) => {
                      await fullDesktop.renameProject(opened.root, name);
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
        {building && desktop && (
          <BuildAppDialog
            messenger={desktop}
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
        {!opened && recentDialog && desktop && (
          <RecentDialog
            messenger={desktop}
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

        {wizard && fullDesktop && (
          <SetupWizard
            key={wizard.n}
            messenger={fullDesktop}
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
                const now = await fullDesktop.projectSetup(root).catch(() => null);
                if (!result.watch && now && neverConnected(now)) closeTaskbag();
                // Otherwise read again: the wizard may have recorded the project folder.
                else if (now && openedRef.current?.root === root) setSetup(now);
              })();
            }}
          />
        )}

        {/* What an agent reports with `alm progress` while it works (Task-A05-08); before the
            questions, so a question shows on top. */}
        {opened && desktop && !companion && <ProgressDialog messenger={desktop} project={projectFolder(opened.root)} root={opened.root} tasks={opened.loaded.taskbag?.tasks ?? []} />}

        {/* Questions an agent asks with `alm confirm` about the folder this window shows (Task-A05-02). */}
        {/* `alm confirm` asks about the folder holding `.allomos/`, where its --taskbag points. */}
        {opened && desktop && !companion && (
          <ConfirmDialog
            messenger={desktop}
            project={projectFolder(opened.root)}
            onCancelled={() => setNotices((list) => [...list, { key: "confirm.cancelled" }])}
          />
        )}

        {opened && (
          <TaskbagView
            opened={opened}
            messenger={messenger}
            desktop={companion ? undefined : desktop}
            onError={(e) => setError(errorNote(e))}
            onFailure={(message) => setError({ text: message })}
            onNotice={(message) => setNotices((list) => [...list, { text: message }])}
            hideOlder={olderShown}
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
