// Who stands behind a task, as separate items in the task pane (Task-A03-37): the responsible
// person, the agent, the check and the agent's session.
//
// - Responsible: always the project's approver (approver, 2026-10-22); a per-task field waits for
//   cloud projects with roles.
// - Agent: the session holding the task, or, when nobody holds it, the last one that changed it,
//   with the AI agent it ran under when `alm` recorded one (Task-A03-27).
// - Session: Allomos cannot see whether a session is running. A holder that changed anything in
//   the taskbag within the last 30 minutes is "active"; otherwise "last seen <time>" (approver,
//   2026-10-22). A holder copied from an old board has no change at all and says so, instead of
//   reading as an agent working now (owner, 2026-10-10).
// - Where it runs (Task-A03-hive049): what the agent passed at `alm claim`. A session in the
//   Claude desktop app opens there, one in a terminal resumes in a new terminal. The task keeps
//   it after release and done, so the row then reads "Last session".

import type { Task, TaskHistory } from "./types";

/** Changed the taskbag this recently: "active". */
export const ACTIVE_MINUTES = 30;

export interface PaneAgent {
  /** The session's `--as` name. */
  by: string;
  /** The AI agent `alm` recorded (`claude`, `codex`), if any; the pane names it (quotaFlow's agentName). */
  agent: string | null;
  /** It holds the task now; false: it was the last to change it. */
  holding: boolean;
}

/** The task's agent: its holder, else the newest `alm` change's name; null when neither is known. */
export function paneAgent(task: Task, history: TaskHistory | null): PaneAgent | null {
  const holder = task.holder?.trim();
  const by = holder || history?.events.find((e) => e.via === "alm" && e.by?.trim())?.by?.trim();
  if (!by) return null;
  const seen = history?.seen?.find((s) => s.by === by);
  return { by, agent: seen?.agent || null, holding: !!holder };
}

export type Session =
  | { kind: "active"; at: string }
  | { kind: "last_seen"; at: string }
  /** The holder has no recorded change anywhere in the taskbag. */
  | { kind: "unknown" }
  /** Nobody holds it: the session that last held it (Task-A03-hive049); `at`, its last change. */
  | { kind: "last_session"; at: string | null };

/** Where the recorded session runs, so the pane can reopen it. */
export type SessionPlace = "app" | "terminal";

/** Whether the recorded agent is a Magpie client, in every spelling `quota_agent_id` in Rust reads as
 * `claude-magpie`, a session name such as `claude-magpie/a03` included (Task-A03-market195). */
function magpieAgent(agent?: string | null): boolean {
  const word = (agent ?? "").split("/")[0].trim().toLowerCase();
  return word === "magpie" || /^(claude[-_]magpie|magpie[-_]claude)/.test(word);
}

/** The IDs `sessions.rs` puts in a link or a command line; it uses no other. */
const PLAIN_ID = /^[A-Za-z0-9_.-]+$/;
const plainId = (id?: string | null): boolean => PLAIN_ID.test(id?.trim() ?? "");

/** Where the task's recorded session runs; null: nothing to reopen (older claims, other agents).
 * `magpieApp`: the Magpie Claude desktop app is on this computer. A Magpie desktop session opens
 * there (Task-A03-owl401); every other Magpie session resumes in a terminal, never in the plain
 * Claude app. `reopen` in `sessions.rs` does the same: the two must agree, or the button says one
 * thing and does another (Task-A03-market195). */
export function sessionPlace(task: Task, magpieApp: boolean): SessionPlace | null {
  const s = task.session;
  if (magpieAgent(s?.agent)) {
    const desktop = s?.kind?.trim().toLowerCase() === "desktop";
    if (magpieApp && desktop && plainId(s?.app_session_id)) return "app";
    return plainId(s?.id) ? "terminal" : null;
  }
  if (s?.app_session_id?.trim()) return "app";
  if (s?.id?.trim()) return "terminal";
  return null;
}

/** The open button in the title, after its Change button (Task-A03-smile488): whenever the task
 * records a session and this app can open it (the desktop app), whatever the task's state.
 * Null: no button. */
export function titleOpen(task: Task, canOpen: boolean, magpieApp: boolean): SessionPlace | null {
  return canOpen ? sessionPlace(task, magpieApp) : null;
}

/** The holder's session; when nobody holds the task, the last one it records; else null. */
export function session(task: Task, history: TaskHistory | null, now: Date, magpieApp: boolean): Session | null {
  const holder = task.holder?.trim();
  if (!holder) {
    if (!sessionPlace(task, magpieApp)) return null;
    const by = task.session?.by?.trim();
    return { kind: "last_session", at: (by && history?.seen?.find((s) => s.by === by)?.at) || null };
  }
  const seen = history?.seen?.find((s) => s.by === holder);
  if (!seen) return { kind: "unknown" };
  const at = Date.parse(seen.at);
  if (Number.isNaN(at)) return { kind: "unknown" };
  return now.getTime() - at <= ACTIVE_MINUTES * 60_000 ? { kind: "active", at: seen.at } : { kind: "last_seen", at: seen.at };
}
