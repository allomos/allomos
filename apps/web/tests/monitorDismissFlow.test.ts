// Tests for A03-chess597: a lost row follows its task's latest state at render time ("became"),
// the × shows on every lost row except a dispatchable given-up one, and the three interface
// languages carry the new wording. The dismiss request itself is tested in crates/monitor.
// Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { attentionShown, becameNote, isRun, lostDismissable, readEntry } from "../src/monitorFlow.ts";
import type { Task } from "../src/types.ts";
import en from "../src/i18n/en.json" with { type: "json" };
import zh from "../src/i18n/zh-CN.json" with { type: "json" };
import ja from "../src/i18n/ja.json" with { type: "json" };

const task = (id: string, over: Partial<Task> = {}): Task =>
  ({
    id,
    title: `Task ${id}`,
    area: id.split("-")[0],
    state: "ready",
    holder: null,
    waiting_on: null,
    next_dependency: null,
    iteration: null,
    handoff_note: null,
    without_human_check: null,
    human_check_steps: null,
    description: "",
    ...over,
  }) as Task;

const LOST_AFTER = 30;
const entry = (over: Record<string, unknown> = {}) => ({
  id: "m-1",
  pid: 1,
  record: "present",
  run: { scope: { kind: "all" }, agents: ["claude_cli"], every: 30, started: 0, ...over },
});

test("a lost row of a task that left the dispatchable state shows 'became', not a stale takeover wait (A03-chess597)", () => {
  const now = Date.parse("2026-11-20T00:35:00Z");
  const lost = (id: string, found: number) => ({ agent: "claude_cli", id, holder: "claude-old", at: 1, found });
  const r = readEntry(
    entry({
      lost: [
        lost("A01-done", now - 10 * 60_000),
        lost("A01-waiting", now - 20 * 60_000),
        lost("A01-backlog", now - 30 * 60_000),
        lost("A01-taken", now - 40 * 60_000),
      ],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  const tasks: Task[] = [
    task("A01-done", { state: "done", holder: "claude-old" }),
    task("A01-waiting", { state: "waiting" }),
    task("A01-backlog", { state: "backlog" }),
    // Held by a live monitored session whose heartbeat is fresh: dispatchable no more.
    task("A01-taken", {
      state: "in_progress",
      holder: "claude-new",
      session: { by: "claude-new", monitored: true },
      heartbeat: { by: "claude-new", at: "2026-11-20T00:30:00Z" },
    }),
  ];
  // Every row keeps showing (the person dismisses it), and says the task became something else.
  assert.deepEqual(
    attentionShown(r, tasks, now, LOST_AFTER).map((a) => [a.kind, a.id, a.kind === "lost" ? a.state : a.state]),
    [
      ["lost", "A01-done", "became"],
      ["lost", "A01-waiting", "became"],
      ["lost", "A01-backlog", "became"],
      ["lost", "A01-taken", "became"],
    ],
  );
  // A task gone from the taskbag altogether still shows no row.
  assert.deepEqual(attentionShown(r, [task("A01-waiting", { state: "waiting" })], now, LOST_AFTER).map((a) => a.id), ["A01-waiting"]);
});

test("a lost row of a task still dispatchable keeps waiting or given_up (A03-chess597)", () => {
  const now = Date.parse("2026-11-20T00:35:00Z");
  const lost = (id: string) => ({ agent: "claude_cli", id, holder: "claude-old", at: 1, found: now - 10 * 60_000 });
  const r = readEntry(entry({ lost: [lost("A01-ready"), lost("A01-givenup")], given_up: ["A01-givenup"] }), null);
  assert.ok(r && isRun(r));
  const tasks: Task[] = [task("A01-ready", { state: "ready" }), task("A01-givenup", { state: "ready" })];
  assert.deepEqual(
    attentionShown(r, tasks, now, LOST_AFTER).map((a) => [a.id, a.state]),
    [
      ["A01-ready", "waiting"],
      ["A01-givenup", "given_up"],
    ],
  );
});

test("the × shows on every lost row except a dispatchable given-up one (A03-chess597)", () => {
  assert.equal(lostDismissable("waiting"), true);
  assert.equal(lostDismissable("became"), true);
  assert.equal(lostDismissable("given_up"), false);
});

test("becameNote names the task's state as the panel does, blocked included (A03-chess597)", () => {
  assert.equal(becameNote({ state: "done", open_blockers: undefined }), "state.done");
  assert.equal(becameNote({ state: "dropped", open_blockers: [] }), "state.dropped");
  assert.equal(becameNote({ state: "waiting", open_blockers: undefined }), "state.waiting");
  assert.equal(becameNote({ state: "in_progress", open_blockers: ["A01-1"] }), "state.blocked");
  assert.equal(becameNote({ state: "backlog", open_blockers: undefined }), "state.backlog");
});

test("en, zh-CN and ja carry the became note and the dismiss button, with the same parameters (A03-chess597)", () => {
  const locales: Record<string, Record<string, string>>[] = [en, zh, ja] as never;
  const params = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const key of ["monitor.lost_became", "monitor.lost_dismiss"]) {
    for (const loc of locales) assert.ok(loc[key], `${key} missing`);
  }
  // lost_became fills the found time and the task's state, in every language.
  for (const loc of locales) assert.deepEqual(params(loc["monitor.lost_became"]), ["state", "time"]);
  // The state it fills is the existing state.* word.
  for (const loc of locales) {
    for (const s of ["backlog", "ready", "in_progress", "waiting", "blocked", "done", "dropped"]) {
      assert.ok(loc[`state.${s}`], `state.${s} missing`);
    }
  }
});
