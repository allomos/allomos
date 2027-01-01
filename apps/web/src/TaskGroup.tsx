// One group of the task list. Moved out of App.tsx (Task-A07-sloth465).

import type { ComponentProps, ReactNode } from "react";
import { useI18n, useTaskT } from "./i18n";
import { groupCount } from "./groupCountFlow";
import { hiddenText, type Hidden, type StopFact } from "./stopFlow";
import { TaskRow, type TreeMark } from "./TaskRow";
import type { Task } from "./types";

/** One group of the task list: an area or an iteration, with its progress and its tasks. */
export function TaskGroup({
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
  /** Opens the New task entry for this group: the Create a new task… dialog on the desktop app
   * (Task-A03-galaxy002), the New task form otherwise (Task-A01-19); not given where no task can
   * be added. */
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
