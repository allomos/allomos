// Tests for the task pane's responsible person, agent, check and session rows (Task-A03-37).
// Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { paneAgent, titleOpen, session, sessionPlace } from "../src/sessionFlow.ts";
import { check } from "../src/stopFlow.ts";
import type { Task, TaskHistory } from "../src/types.ts";

const task = (over: Partial<Task> = {}): Task => ({ id: "A01-01", title: "t", area: "A01", state: "in_progress", ...over }) as Task;
const history = (over: Partial<TaskHistory> = {}): TaskHistory => ({ since: "2026-10-01T00:00:00Z", events: [], seen: [], ...over });
const now = new Date("2026-10-22T10:00:00Z");

test("the session is active while its holder changed the taskbag in the last 30 minutes", () => {
  const h = (at: string) => history({ seen: [{ by: "claude/x", at, agent: "claude" }] });
  const held = task({ holder: "claude/x" });
  assert.deepEqual(session(held, h("2026-10-22T09:31:00Z"), now), { kind: "active", at: "2026-10-22T09:31:00Z" });
  assert.deepEqual(session(held, h("2026-10-22T09:30:00Z"), now), { kind: "active", at: "2026-10-22T09:30:00Z" });
  assert.deepEqual(session(held, h("2026-10-22T09:29:00Z"), now), { kind: "last_seen", at: "2026-10-22T09:29:00Z" });
  // A holder with no recorded change (copied from an old board) is not shown as working.
  assert.deepEqual(session(held, history(), now), { kind: "unknown" });
  assert.deepEqual(session(held, null, now), { kind: "unknown" });
  // Nobody holds it: no session row.
  assert.equal(session(task(), h("2026-10-22T09:59:00Z"), now), null);
});

test("a recorded session says where it runs and is kept as the last session after release", () => {
  // Task-A03-hive049: the app session ID wins; a session ID alone resumes in a terminal.
  assert.equal(sessionPlace(task({ session: { id: "s1", kind: "desktop", app_session_id: "local_1" } })), "app");
  assert.equal(sessionPlace(task({ session: { id: "s1" } })), "terminal");
  assert.equal(sessionPlace(task({ session: { agent: "claude-code" } })), null);
  assert.equal(sessionPlace(task()), null);
  // Task-A03-market195: a Magpie desktop session resumes in a terminal through Magpie.
  assert.equal(
    sessionPlace(task({ session: { agent: "claude-magpie", kind: "desktop", id: "s1", app_session_id: "local_1" } })),
    "terminal",
  );
  // A Magpie terminal session is a terminal either way.
  assert.equal(sessionPlace(task({ session: { agent: "claude-magpie", kind: "terminal", id: "s1" } })), "terminal");
  // The same with an app session ID, whatever the kind and however the agent is spelled: what the
  // button says is what `sessions.rs` does.
  for (const kind of ["terminal", "cli", undefined]) {
    assert.equal(sessionPlace(task({ session: { agent: "claude-magpie", kind, id: "s1", app_session_id: "local_1" } })), "terminal");
  }
  for (const agent of ["magpie", "Claude-Magpie", "claude_magpie_cli", "magpie-claude", "claude-magpie/a03-folk304"]) {
    assert.equal(sessionPlace(task({ session: { agent, kind: "desktop", id: "s1", app_session_id: "local_1" } })), "terminal", agent);
  }
  // Another agent keeps the app link.
  assert.equal(sessionPlace(task({ session: { agent: "claude-code", kind: "desktop", id: "s1", app_session_id: "local_1" } })), "app");
  // An ID that cannot go in a command line is not resumed.
  assert.equal(sessionPlace(task({ session: { agent: "claude-magpie", id: "a b", app_session_id: "local_1" } })), "app");
  // Without a plain session ID there is nothing to resume: the app link stays when recorded.
  assert.equal(
    sessionPlace(task({ session: { agent: "claude-magpie", kind: "desktop", app_session_id: "local_1" } })),
    "app",
  );
  const h = history({ seen: [{ by: "claude/x", at: "2026-10-22T08:00:00Z", agent: "claude" }] });
  const released = task({ state: "ready", holder: null, session: { by: "claude/x", id: "s1" } });
  assert.deepEqual(session(released, h, now), { kind: "last_session", at: "2026-10-22T08:00:00Z" });
  assert.deepEqual(session(released, null, now), { kind: "last_session", at: null });
  // Held: the row reads as before (active, last seen).
  assert.deepEqual(session({ ...released, holder: "claude/x" }, h, now), { kind: "last_seen", at: "2026-10-22T08:00:00Z" });
  // Nothing to reopen and nobody holds it: no row.
  assert.equal(session(task({ holder: null, session: { agent: "claude-code" } }), h, now), null);
});

test("the title shows the open button whenever a session is recorded, on the desktop app", () => {
  // Task-A03-smile488: the Session row's button, after the title's Change, whatever the task's state.
  const app = { id: "s1", kind: "desktop", app_session_id: "local_1" };
  // To check, with a Claude app session: Open in Claude.
  assert.equal(titleOpen(task({ state: "done", without_human_check: "look", session: app }), true), "app");
  // In progress, with a terminal session: Resume in terminal.
  assert.equal(titleOpen(task({ holder: "claude/x", session: { id: "s1" } }), true), "terminal");
  // Released: the last session still opens.
  assert.equal(titleOpen(task({ state: "ready", holder: null, session: app }), true), "app");
  // No session info: no button.
  assert.equal(titleOpen(task(), true), null);
  assert.equal(titleOpen(task({ session: { agent: "claude-code" } }), true), null);
  // The web and phone companions cannot open sessions: no button.
  assert.equal(titleOpen(task({ session: app }), false), null);
});

test("the agent is the holder, else the last session that changed the task through alm", () => {
  const h = history({
    events: [
      { at: "2026-10-21T10:00:00Z", via: "app", command: "edit", kind: "task", changes: [] },
      { at: "2026-10-20T10:00:00Z", by: "codex/y", via: "alm", command: "done", kind: "task", changes: [] },
    ],
    seen: [
      { by: "claude/x", at: "2026-10-22T09:00:00Z", agent: "claude" },
      { by: "codex/y", at: "2026-10-20T10:00:00Z", agent: "codex" },
    ],
  });
  assert.deepEqual(paneAgent(task({ holder: "claude/x" }), h), { by: "claude/x", agent: "claude", holding: true });
  assert.deepEqual(paneAgent(task({ state: "done" }), h), { by: "codex/y", agent: "codex", holding: false });
  assert.deepEqual(paneAgent(task({ holder: "old-board" }), h), { by: "old-board", agent: null, holding: true });
  assert.equal(paneAgent(task(), history()), null);
});

test("the check: checked with a 'by human' label, to check when done without one, otherwise not yet (decision 0020)", () => {
  assert.equal(check(task({ state: "done", labels: ["locally verified by agent", "locally verified by human"] })), "checked");
  assert.equal(check(task({ state: "done", labels: ["deployed and verified by human"] })), "checked");
  assert.equal(check(task({ state: "done", labels: ["locally verified by agent"], without_human_check: "needs a Mac" })), "to_check");
  assert.equal(check(task({ state: "done", labels: ["deployed and verified by agent"] })), "to_check", "no note: still to check");
  assert.equal(check(task({ state: "done" })), "to_check");
  assert.equal(check(task({ labels: ["locally verified by human"] })), "not_yet", "not done");
});
