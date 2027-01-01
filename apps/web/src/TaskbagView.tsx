// The open taskbag: the task list with its filters, search and sort, the task pane beside it, and the
// dialogs opened from them. Moved out of App.tsx (Task-A07-sloth465).

import { useContext, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useI18n, useTaskT } from "./i18n";
import { ProceedDialog } from "./ProceedDialog";
import { NewTaskDialog } from "./NewTaskDialog";
import { HandoverDialog } from "./HandoverDialog";
import { Issues } from "./Issues";
import { TaskGroup } from "./TaskGroup";
import { setKeys, toggleKey, visibleItems } from "./foldFlow";
import { collapsedWhileSearching, searchGroups, searchTerms, taskMatches } from "./searchFlow";
import { ListBanners, RefreshLine, SearchBox, isSearchShortcut } from "./Search";
import type { Refreshed } from "./refreshFlow";
import type { TaskChange } from "./taskChangeFlow";
import {
  allTicked,
  filterGroups,
  hiddenByFilter,
  isAll,
  readFilter,
  storeFilter,
  stopFacts,
  tableFilter,
  presetFilter,
  taskListBanners,
  type StateFilter,
} from "./stopFlow";
import { useFold } from "./useFold";
import { keepTaskOrder, parseSort, sortTasks, type Sort } from "./sortFlow";
import { depTreeRows, parseDepTree, type TreeRow } from "./depTreeFlow";
import { SortMenu } from "./SortMenu";
import { FilterMenu } from "./FilterMenu";
import { PaneResizer } from "./PaneResizer";
import { PANE_WIDTH_KEY, parsePaneRatio } from "./paneWidthFlow";
import { WhoLine } from "./WhoForm";
import { afterClick } from "./paneFlow";
import { TaskPane } from "./TaskPane";
import { CreateForm, type AddRequest } from "./CreateForm";
import { baseChoice, type Creating } from "./createFlow";
import { GroupEditForm } from "./GroupEditForm";
import { folderFilterValue, keepFolder, newTaskFolders, readFolderFilter, showFolders, type FolderInfo } from "./folderFlow";
import { toIterationChange, type Editing, type GroupDraft } from "./groupEditFlow";
import { MonitorControl, useMonitor } from "./Monitor";
import { MonitorDialog } from "./MonitorDialog";
import { readyTasks, type OpenedFrom } from "./monitorFlow";
import type { DesktopMessenger, TaskbagMessenger } from "./messengerPorts";
import { evidenceReader } from "./evidenceFlow";
import { intervalMinutes, lostAfterMinutes } from "./heartbeatFlow";
import { TabActive } from "./tabActive";
import type { Edit, NewIteration, NextIds, Opened, Task, TaskHistory } from "./types";
import { useIterationJump, useTaskJump } from "./useListJumps";
import { listGroups, type Group, type GroupBy } from "./taskGroupsFlow";

/** How the task list is grouped, kept in the window's storage (Task-A01-15). */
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

type FrozenTaskOrder = { root: string; refreshed: Refreshed | null; groups: Record<string, string[]> };

export function TaskbagView({
  opened,
  messenger,
  desktop,
  onError,
  onFailure,
  onNotice,
  hideOlder,
  onReload,
  onChangeTask,
  refreshed,
  onRefresh,
}: {
  opened: Opened;
  messenger: TaskbagMessenger;
  /** Desktop-host capabilities (omitted on the LAN browser companion). */
  desktop?: DesktopMessenger;
  onError: (e: unknown) => void;
  /** Shows what went wrong, in words already written (Monitor ready tasks, Task-A03-moth285). */
  onFailure: (message: string) => void;
  /** Shows what an action did, in the window's notices (Work on it…, Task-A03-galley051). */
  onNotice: (message: ReactNode) => void;
  /** The update notice already says the taskbag is from an older Allomos. */
  hideOlder: boolean;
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
  // A link from the Monitors list to one of this project's iterations (Task-A03-meteor649).
  useIterationJump({
    root: opened.root,
    box,
    groupBy,
    onShow: (id) => {
      if (groupBy !== "iteration") choose("iteration");
      setCollapsed((keys) => setKeys(keys, [`i-${id}`], false));
    },
  });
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
  const groups = box ? listGroups({ box, groupBy, activeIteration, inOrder, t }) : [];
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
  useTaskJump({ root: opened.root, box, onShow: setSelectedId });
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
    if (!desktop) return;
    try {
      await desktop.approveTask(opened.root, id, shown, expires, ready);
    } finally {
      // Approve and make ready may have recorded the approval before refusing the second step.
      await onReload().catch(() => undefined);
    }
  };
  const withdrawApproval = async (id: string, reason: string) => {
    if (!desktop) return;
    await desktop.withdrawApproval(opened.root, id, reason);
    await onReload().catch(() => undefined);
  };

  // New tasks, areas and iterations (Task-A01-19): one form open at a time, with the next free IDs
  // suggested, read again whenever the taskbag reloads.
  const [creating, setCreating] = useState<Creating | null>(null);
  const [nextIds, setNextIds] = useState<NextIds | null>(null);
  useEffect(() => {
    if (!desktop) {
      setNextIds(null);
      return;
    }
    let live = true;
    desktop
      .nextIds(opened.root)
      .then((n) => live && setNextIds(n))
      .catch(() => live && setNextIds(null));
    return () => {
      live = false;
    };
    // Not after a change to one task shown in place (Task-A01-parade485): no ID was taken.
  }, [desktop, opened.root, box?.areas, box?.iterations, box?.tasks.length]);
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
    if (!selected) return;
    if (!desktop) {
      onError({ code: "companion_read_only" });
      return;
    }
    desktop.openTaskLink(opened.root, selected.id, href).catch(onError);
  };
  /** The task Work on it… is open for (Task-A03-galley051). */
  const [proceeding, setProceeding] = useState<Task | null>(null);
  /** The Create a new task… dialog is open (Task-A03-galaxy002): the desktop app only; the LAN
   * browser companion keeps the New task form, which needs no agent. */
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  /** The task Prepare a handoff… is open for; its dialog follows the task as it changes. */
  const [handingOver, setHandingOver] = useState<string | null>(null);
  const handOverTask = handingOver ? box?.tasks.find((t) => t.id === handingOver) : undefined;
  // Monitor ready tasks (Task-A03-moth285): the desktop app only, where agent sessions run. The
  // dialog opens from the top bar or the active iteration's card.
  const monitor = useMonitor({ messenger: desktop, root: opened.root, active: activeIteration, onError: onFailure });
  const [monitorFrom, setMonitorFrom] = useState<OpenedFrom | null>(null);
  /** The run Edit monitor… is open for (A03-yolk481); the dialog closes when the run ends. */
  const [editingRun, setEditingRun] = useState<string | null>(null);
  const editRun = editingRun ? monitor.runs.find((r) => r.id === editingRun) : undefined;
  const monitorControl = (from: OpenedFrom) =>
    box &&
    desktop && (
      <MonitorControl
        monitor={monitor}
        tasks={box.tasks}
        lostAfter={lostAfter} ready={readyTasks(box.tasks, box.areas, iterations, activeIteration).length}
        root={opened.root}
        onOpen={() => setMonitorFrom(from)}
        onEdit={(run) => setEditingRun(run.id)}
        onOpenSession={(id) => desktop.openAgentSession(opened.root, id)}
        onOpenTask={(id) => setSelectedId((now) => afterClick(now, id))}
        onError={onError}
        onNeedYou={() => chooseFilter(presetFilter("needs_you", ladder))}
      />
    );

  return (
    <>
      {/* The update notice above already says the taskbag is from an older Allomos (owner, 2026-10-12: once only). */}
      {shownIssues.length > 0 && (
        <Issues
          issues={shownIssues}
          onDownload={() => (desktop ? desktop.openDownloadPage().catch(onError) : onError({ code: "companion_read_only" }))}
        />
      )}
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
              {desktop && (groupBy === "area" || (!activeIteration && (monitor.runs.length > 0 || monitor.lost.length > 0))) && monitorControl("top")}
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
                  onOpenSession={desktop ? (id) => desktop.openAgentSession(opened.root, id) : undefined}
                  onProceed={desktop ? setProceeding : undefined}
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
                      ? desktop
                        ? () => setNewTaskOpen(true)
                        : () => startCreating({ kind: "task", group: g.key, area: g.newTask!.area, iteration: g.newTask!.iteration })
                      : undefined
                  }
                  form={creatingIn(g.key) && createForm(creatingIn(g.key)!)}
                  onEdit={g.edit && (() => startEditing(g.edit!))}
                  editForm={editingIn(g) && editForm(editingIn(g)!)}
                  monitor={desktop && g.iterationState === "active" ? monitorControl("iteration") : undefined}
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
                onApprove={desktop ? (shown, expires, ready) => approveTask(selected.id, shown, expires, ready) : undefined}
                onWithdraw={desktop ? withdrawApproval : undefined}
                nextIterationId={nextIds?.iteration ?? null}
                onNewIteration={(iteration) => planInNewIteration(selected.id, iteration)}
                folders={folders}
                onOpenSession={desktop ? () => desktop.openAgentSession(opened.root, selected.id) : undefined}
                onTakeOver={desktop ? () => setProceeding(selected) : undefined}
                onHandOver={desktop ? () => setHandingOver(selected.id) : undefined}
                codeReview={desktop ? { messenger: desktop, root: opened.root } : undefined}
                lostAfter={lostAfter}
                lastChange={opened.last_changed?.[selected.id]}
                reader={desktop ? evidenceReader(desktop, opened.root) : undefined}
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
      {monitorFrom && box && desktop && (
        <MonitorDialog
          messenger={desktop}
          root={opened.root}
          tasks={box.tasks}
          areas={box.areas}
          iterations={iterations}
          activeIteration={activeIteration}
          from={monitorFrom}
          onStart={(scope, agents, quiet, every, _offered, sessions, difficulties, models, efforts, testCommands) => {
            setMonitorFrom(null);
            monitor.start(scope, agents, quiet, every, sessions, difficulties, models, efforts, testCommands);
          }}
          onClose={() => setMonitorFrom(null)}
        />
      )}
      {editRun && box && desktop && (
        <MonitorDialog
          key={editRun.id}
          messenger={desktop}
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
      {handOverTask && desktop && (
        <HandoverDialog
          messenger={desktop}
          root={opened.root}
          task={handOverTask}
          lostAfter={lostAfter}
          lastChange={opened.last_changed?.[handOverTask.id]}
          canOpenSession
          onTakeOver={() => {
            setHandingOver(null);
            setProceeding(handOverTask);
          }}
          onClose={() => setHandingOver(null)}
        />
      )}
      {proceeding && desktop && (
        <ProceedDialog
          messenger={desktop}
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
      {newTaskOpen && box && desktop && (
        <NewTaskDialog
          messenger={desktop}
          root={opened.root}
          taskbag={box.project.name}
          onClose={(message) => {
            setNewTaskOpen(false);
            if (message) onNotice(message);
          }}
        />
      )}
    </>
  );
}
