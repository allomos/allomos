// The shared agent picker (Task-A05-07), kept apart from React so it can be tested with Node alone
// (`npm --prefix apps/web test`). Only type imports here: Node strips them.
//
// Every feature that opens an AI agent (Connect with the agents, Update the taskbag…, Build an
// App) lets the person choose it the same way: agents grouped (Claude, Codex), each with its app
// and terminal as sub-choices, and Manual last (approver, 2026-10-17).

import type { Agent } from "./types";

/** The Manual choice: no agent is opened; the person copies the request. */
export const MANUAL = "manual";

/** A choice: one agent tool, or Manual. */
export type Choice = Agent["id"] | typeof MANUAL;

/** The tools of each agent, in the order the first is chosen: the app before the terminal
 * (owner, 2026-10-10), Claude before Codex. */
export const GROUPS: { name: string; tools: Agent["id"][] }[] = [
  { name: "Claude", tools: ["claude_app", "claude_cli"] },
  { name: "Magpie Claude", tools: ["claude_magpie_cli", "claude_magpie_app"] },
  { name: "Codex", tools: ["codex_app", "codex_cli"] },
  // Google Antigravity's command-line agent `agy` only (approver, 2026-11-07, Task-A03-queen969).
  { name: "Antigravity", tools: ["antigravity_cli"] },
];

/** The groups with at least one tool found, each with its found tools in order. */
export function foundGroups(found: Agent[]): { name: string; tools: Agent[] }[] {
  return GROUPS.map((g) => ({
    name: g.name,
    tools: g.tools.map((id) => found.find((a) => a.id === id)).filter((a): a is Agent => a !== undefined),
  })).filter((g) => g.tools.length > 0);
}

/** The choice made first: the first found tool, else Manual (offered even when none is found). */
export function firstChoice(found: Agent[]): Choice {
  return foundGroups(found)[0]?.tools[0]?.id ?? MANUAL;
}

/** The group a choice belongs to (`MANUAL` for Manual). */
export function groupOf(choice: Choice | null): string | null {
  if (choice === null || choice === MANUAL) return choice;
  return GROUPS.find((g) => g.tools.includes(choice))?.name ?? null;
}

/** Choosing a group (its radio button): the tool last chosen in it, else its first found one. */
export function chooseGroup(found: Agent[], group: string, last: Partial<Record<string, Agent["id"]>>): Choice {
  if (group === MANUAL) return MANUAL;
  const tools = foundGroups(found).find((g) => g.name === group)?.tools ?? [];
  const kept = tools.find((a) => a.id === last[group]);
  return (kept ?? tools[0])?.id ?? MANUAL;
}

/** What a dialog's primary button does with the choice made (Task-A03-flood547): `open` opens the
 * chosen agent with the request; `done` closes the dialog — for Manual the request is shown under
 * its choice already, so the button no longer opens a second step but ends the dialog. */
export function primaryDoes(choice: Choice | null): "open" | "done" {
  return choice === MANUAL ? "done" : "open";
}

/** Whether choosing this option shows the manual request box with its Copy button under it,
 * rather than copying the request to the clipboard automatically (Manual, and Magpie Claude app). */
export function showsManualCopy(choice: Choice | null): boolean {
  return choice === MANUAL || choice === "claude_magpie_app";
}

/** How the request reaches the tool chosen: `sent` (a terminal opens and the agent is given it at
 * once, so nothing is pasted: Magpie Claude on macOS, and Antigravity's `agy` on Windows, approver
 * 2026-11-09), `paste` (a terminal opens and the person pastes it: every other terminal agent,
 * on macOS too since Task-A03-fair193), or `typed` (the app opens the agent with the request typed
 * in, or no tool was chosen). The app says which (`how`); the dialogs' "opened …" messages follow
 * this. */
export type RequestWay = "sent" | "paste" | "typed";

export function requestWay(tool: Pick<Agent, "id" | "how"> | null | undefined): RequestWay {
  if (tool?.how === "sent") return "sent";
  return tool?.how === "paste" ? "paste" : "typed";
}
