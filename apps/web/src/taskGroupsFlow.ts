// The task list's groups: the areas or the iterations, each with its tasks, in the order shown.
// Moved out of App.tsx (Task-A07-sloth465).

import type { Editing } from "./groupEditFlow";
import type { Translator } from "./i18n";
import { iterationPlaces, iterationSub } from "./iterationPlace.ts";
import type { Loaded, Task } from "./types";

/** How the task list is grouped; remembered in the window's storage (Task-A01-15). The Handoffs tab after
 * Iterations (Task-A03-06) is gone (Task-A03-polar770): a remembered "handoffs" reads as by area. */
export type GroupBy = "area" | "iteration";

/** One group of the list as shown: an area or an iteration with its tasks. */
export type Group = {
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

/** The groups in the order they are shown. `inOrder` sorts a group's tasks, given the group's key. */
export function listGroups({
  box,
  groupBy,
  activeIteration,
  inOrder,
  t,
}: {
  box: NonNullable<Loaded["taskbag"]>;
  groupBy: GroupBy;
  activeIteration: string | null | undefined;
  inOrder: (tasks: Task[], group: string) => Task[];
  t: Translator;
}): Group[] {
  const iterations = box.iterations;
  const groups: Group[] = [];
  if (groupBy === "iteration") {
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
  } else {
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
  return groups;
}
