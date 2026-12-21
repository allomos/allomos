// Each iteration's place in the plan, shown as a number (1, 2, 3…) beside its ID (Task-A00-turkey877):
// iteration IDs are words (`I-knit`), so the number is what shows the order. It is counted here
// from the iterations' order, never stored, so it follows `alm move iteration`.

import type { Translator } from "./i18n";
import type { Iteration } from "./types";

/** The iterations in plan order (by `order`, then by ID, as the taskbag sorts them). */
function inPlanOrder(iterations: Iteration[]): Iteration[] {
  return [...iterations].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Iteration ID → its place, counted from 1. */
export function iterationPlaces(iterations: Iteration[]): Map<string, number> {
  return new Map(inPlanOrder(iterations).map((it, i) => [it.id, i + 1]));
}

/** How the New task form's iteration picker shows one: its place, then its name. */
export function placedName(place: number | undefined, name: string): string {
  return place === undefined ? name : `${place} · ${name}`;
}

/** An iteration's release and dates, for the line under its name (moved out of App.tsx,
 * Task-A03-oar836, so that file stays within the project's line limit). */
export function iterationSub(it: Iteration, t: Translator): string {
  const parts: string[] = [];
  if (it.release) parts.push(t("iteration.release", { release: it.release }));
  if (it.start && it.end) parts.push(t("iteration.dates", { start: it.start, end: it.end }));
  else if (it.start) parts.push(t("iteration.from", { start: it.start }));
  else if (it.end) parts.push(t("iteration.until", { end: it.end }));
  return parts.join(" · ");
}
