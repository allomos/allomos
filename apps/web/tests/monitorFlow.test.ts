// Tests for monitoring ready tasks (Task-A03-moth285): the Which tasks field's counts and first
// choice, the last run line, and reading a run from its file (Task-A03-cow112: the loop itself is
// `alm monitor run`, tested in crates/monitor).
// Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_LEVELS,
  FIRST_FREQUENCY,
  FREQUENCIES,
  STALL_MS,
  firstScope,
  freeAgents,
  frequencyText,
  isRun,
  lastRunCounts,
  lastRunFromFile,
  newerLast,
  levelsOf,
  levelsText,
  attentionShown,
  dayTimeText,
  letGoShown,
  requeueOwn,
  requeuePlace,
  nextCheck,
  parseLevels,
  readEntry,
  readyTasks,
  scopeOptions,
  scopeReady,
  sessionsOf,
  setAgents,
  stalled,
  needYou,
  runState,
} from "../src/monitorFlow.ts";
import { toCheck } from "../src/stopFlow.ts";
import { levelsHold } from "../src/difficultyFlow.ts";
import type { Iteration, Task } from "../src/types.ts";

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

const areas = [{ id: "A02" }, { id: "A01" }];
const it = (id: string, order: number): Iteration => ({ id, name: id, order });
const iterations = [it("I-knit", 2), it("I-haul", 1), it("I-cove", 3)];

const tasks = [
  task("A01-01", { iteration: "I-knit" }),
  task("A01-02", { iteration: "I-haul" }),
  task("A02-01", { iteration: "I-haul" }),
  task("A01-03", { iteration: "I-haul", holder: "claude/x", state: "in_progress" }),
  task("A01-04", { iteration: "I-haul", state: "backlog" }),
  task("A01-05"),
  task("A02-02", { iteration: "I-cove", state: "done" }),
];

test("ready tasks come in alm next's order: active iteration, plan order, unplanned last; then area, then ID", () => {
  assert.deepEqual(
    readyTasks(tasks, areas, iterations, "I-knit").map((t) => t.id),
    ["A01-01", "A02-01", "A01-02", "A01-05"],
  );
  assert.deepEqual(
    readyTasks(tasks, areas, iterations, null).map((t) => t.id),
    ["A02-01", "A01-02", "A01-01", "A01-05"],
  );
  assert.deepEqual(
    readyTasks(tasks, areas, iterations, "I-knit", "I-haul").map((t) => t.id),
    ["A02-01", "A01-02"],
  );
});

test("the counts are the ready tasks nobody holds, in each choice", () => {
  const o = scopeOptions(tasks, areas, iterations, "I-knit");
  assert.deepEqual(o.current, { id: "I-knit", ready: 1 });
  assert.equal(o.all, 4);
  assert.equal(o.other.name, "other");
  assert.equal(o.other.none, false);
  // In plan order, the active one left out; one with none ready is still listed.
  assert.deepEqual(o.other.items, [
    { place: 1, id: "I-haul", ready: 2 },
    { place: 3, id: "I-cove", ready: 0 },
  ]);
  assert.equal(scopeReady(o, { kind: "all" }), 4);
  assert.equal(scopeReady(o, { kind: "iteration", id: "I-knit", current: true }), 1);
  assert.equal(scopeReady(o, { kind: "iteration", id: "I-haul", current: false }), 2);
});

test("without an active iteration, One iteration… lists them all; without iterations, it has none", () => {
  const o = scopeOptions(tasks, areas, iterations, null);
  assert.equal(o.current, null);
  assert.equal(o.other.name, "one");
  assert.deepEqual(
    o.other.items.map((i) => i.id),
    ["I-haul", "I-knit", "I-cove"],
  );
  const none = scopeOptions([task("A01-01")], areas, [], null);
  assert.deepEqual(none.other, { name: "one", items: [], none: true });
  assert.equal(none.all, 1);
});

test("the first choice: the active iteration from its card; from the top bar only when it has ready tasks", () => {
  const active = scopeOptions(tasks, areas, iterations, "I-knit");
  assert.deepEqual(firstScope(active, "top"), { kind: "iteration", id: "I-knit", current: true });
  assert.deepEqual(firstScope(active, "iteration"), { kind: "iteration", id: "I-knit", current: true });
  const empty = scopeOptions(tasks, areas, iterations, "I-cove");
  assert.equal(empty.current?.ready, 0);
  assert.deepEqual(firstScope(empty, "top"), { kind: "all" });
  assert.deepEqual(firstScope(empty, "iteration"), { kind: "iteration", id: "I-cove", current: true });
  assert.deepEqual(firstScope(scopeOptions(tasks, areas, iterations, null), "top"), { kind: "all" });
});

test("the frequency: seven choices, 30 minutes first; hours from 60 on", () => {
  assert.deepEqual([...FREQUENCIES], [1, 5, 10, 30, 60, 90, 120]);
  assert.equal(FIRST_FREQUENCY, 30);
  assert.deepEqual(frequencyText(1), { unit: "minute", n: 1 });
  assert.deepEqual(frequencyText(5), { unit: "minutes", n: 5 });
  assert.deepEqual(frequencyText(60), { unit: "hour", n: 1 });
  assert.deepEqual(frequencyText(90), { unit: "hours", n: 1.5 });
  assert.deepEqual(frequencyText(120), { unit: "hours", n: 2 });
});

test("the last run counts the tasks done and those that need the person now", () => {
  const last = { ended: "2026-11-04T10:00:00Z", scope: { kind: "all" as const }, taken: ["A01-01", "A01-02", "A01-03", "A01-04"] };
  const now = [
    task("A01-01", { state: "done", labels: ["locally verified by agent", "locally verified by human"] }),
    task("A01-02", { state: "done", labels: ["locally verified by agent"], without_human_check: "only a person can try it" }),
    task("A01-03", { state: "waiting", waiting_on: "which colour?" }),
    task("A01-04", { state: "waiting", waiting_on: "a reply", who: "the designer" }),
    task("A01-05", { state: "waiting", waiting_on: "not in this run" }),
  ];
  assert.deepEqual(lastRunCounts(last, now, toCheck), { done: 2, needYou: 2, byAgent: [] });
});

test("the last run counts the done tasks per agent that gave them out", () => {
  const last = {
    ended: "2026-11-09T10:00:00Z",
    scope: { kind: "all" as const },
    taken: ["A01-01", "A01-02", "A01-03", "A01-01"],
    takenBy: { "A01-01": "claude_cli" as const, "A01-02": "codex_cli" as const, "A01-03": "claude_cli" as const },
  };
  const now = [
    task("A01-01", { state: "done", labels: ["locally verified by agent"] }),
    task("A01-02", { state: "done", labels: ["locally verified by agent"] }),
    task("A01-03", { state: "done", labels: ["locally verified by agent"] }),
  ];
  assert.deepEqual(lastRunCounts(last, now, toCheck).byAgent, [
    { agent: "claude_cli", done: 2 },
    { agent: "codex_cli", done: 1 },
  ]);
});

test("the tasks a run let go to another session are read, each with who holds it now", () => {
  const r = readEntry(
    entry({
      working: [],
      let_go: [
        { id: "A01-02", agent: "claude_cli", holder: "codex-a01-02", at: 30 },
        { id: "A01-03", agent: "gemini", holder: "x", at: 30 },
        { id: "A01-04", agent: "codex_cli" },
      ],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  assert.deepEqual(r.letGo, [{ id: "A01-02", agent: "claude_cli", holder: "codex-a01-02", at: 30 }], "an unknown agent or a missing holder is left out");
  // Its slot is free again.
  assert.deepEqual(freeAgents(r), ["claude_cli", "codex_cli"]);
  const none = readEntry(entry(), null);
  assert.ok(none && isRun(none));
  assert.deepEqual(none.letGo, [], "a run file from before has none");
});

test("a run's sessions per agent: one unless set, and a free slot for each session it may still start", () => {
  const r = readEntry(entry({ agents: ["claude_cli", "codex_cli"], sessions: { claude_cli: 2, codex_cli: 0, gemini: 3 } }), null);
  assert.ok(r && isRun(r));
  assert.deepEqual(r.sessions, { claude_cli: 2 }, "a count below one and an unknown agent are left out");
  assert.equal(sessionsOf(r, "claude_cli"), 2);
  assert.equal(sessionsOf(r, "codex_cli"), 1);
  // claude_cli has one session at work (the entry's): one more slot for it, and one for codex.
  assert.deepEqual(freeAgents(r), ["claude_cli", "codex_cli"]);
});

test("each agent's difficulty range: every level unless set; a range the run file does not read is left out", () => {
  const r = readEntry(
    entry({ agents: ["claude_cli", "codex_cli"], difficulties: { claude_cli: "3-5", codex_cli: "4", antigravity_cli: "1-2", gemini: "1-2" }, no_task: ["claude_cli", "gemini"] }),
    null,
  );
  assert.ok(r && isRun(r));
  assert.deepEqual(r.difficulties, {
    claude_cli: { low: 3, high: 5 },
    codex_cli: { low: 4, high: 4 },
    antigravity_cli: { low: 1, high: 2 },
  }, "an agent that is not a terminal agent is left out");
  assert.deepEqual(levelsOf(r, "claude_cli"), { low: 3, high: 5 });
  assert.deepEqual(levelsOf(r, "gemini" as never), ALL_LEVELS);
  assert.deepEqual(r.noTask, ["claude_cli"], "an agent that is not a terminal agent is left out of the list too");
  assert.equal(levelsText({ low: 4, high: 4 }), "4");
  assert.equal(levelsText({ low: 1, high: 5 }), "1-5");
});

test("a task is in an agent's range when its level (the default 3 included) is", () => {
  const leveled = (difficulty?: number) => ({ difficulty: difficulty ?? null }) as Pick<Task, "difficulty">;
  assert.equal(levelsHold({ low: 1, high: 2 }, leveled(2)), true);
  assert.equal(levelsHold({ low: 1, high: 2 }, leveled(3)), false);
  assert.equal(levelsHold({ low: 3, high: 5 }, leveled()), true, "no level counts as 3");
  assert.equal(levelsHold({ low: 4, high: 5 }, leveled()), false);
});

test("a difficulty range reads as low-high or one level, both ends from 1 to 5, the low not above the high", () => {
  assert.deepEqual(parseLevels("1-5"), { low: 1, high: 5 });
  assert.deepEqual(parseLevels(" 2 "), { low: 2, high: 2 });
  assert.equal(parseLevels("4-2"), null);
  assert.equal(parseLevels("0-3"), null);
  assert.equal(parseLevels("6"), null);
  assert.equal(parseLevels(3), null);
});

/** A run's entry as `alm monitor status --json` lists it. */
const entry = (over: Record<string, unknown> = {}) => ({
  record: "present",
  id: "m-1",
  pid: 4242,
  next_check: 1_900_000,
  run: {
    scope: { kind: "iteration", id: "I-haul" },
    agents: ["claude_cli", "codex_cli"],
    offered: ["claude_cli", "codex_cli", "antigravity_cli"],
    quiet: true,
    every: 30,
    started: 0,
    taken: ["A01-02"],
    working: [{ agent: "claude_cli", id: "A01-02", session_id: "s-1", tab: { window: 7, tty: "/dev/ttys004" }, at: 10, seen_held: true, seen: "", changed: 20 }],
    stopping: false,
    checked: 100,
    ...over,
  },
});

test("a task dispatched twice is shown only once when it needs you", () => {
  const r = readEntry(entry({ taken: ["A01-02", "A01-02"], working: [] }), "I-haul");
  assert.ok(r && isRun(r));
  assert.deepEqual(needYou(r, [task("A01-02", { state: "waiting" })]), ["A01-02"]);
});

test("a session at a confirmation frees its slot, is not stalled and needs you (Task-A03-candle790)", () => {
  const waiting = [{ agent: "claude_cli", id: "A01-02", session_id: "s-1", tab: { window: 7, tty: "/dev/ttys004" }, at: 10, seen_held: true, seen: "", changed: 20, awaiting_approval: 30 }];
  const r = readEntry(entry({ working: waiting }), "I-haul");
  assert.ok(r && isRun(r));
  assert.equal(r.working[0].awaitingApproval, 30);
  assert.deepEqual(freeAgents(r), ["claude_cli", "codex_cli"]);
  assert.deepEqual(stalled(r, 10 * 60 * 60_000), []);
  assert.deepEqual(needYou(r, []), ["A01-02"]);
  assert.equal(runState(r, [], 10 * 60 * 60_000), "need_you");
});

test("a run is read from its file: scope, agents, sessions at work, next check", () => {
  const r = readEntry(entry(), "I-haul");
  assert.ok(r && isRun(r));
  assert.deepEqual(r.scope, { kind: "iteration", id: "I-haul", current: true });
  assert.equal(nextCheck(r), 1_900_000);
  assert.deepEqual(r.working, [{ agent: "claude_cli", id: "A01-02", sessionId: "s-1", tab: { window: 7, tty: "/dev/ttys004" }, at: 10, changed: 20, claimed: true, takeoverFrom: null, awaitingApproval: null }]);
  assert.deepEqual(freeAgents(r), ["codex_cli"]);
  assert.deepEqual(readEntry(entry(), "I-knit") && (readEntry(entry(), "I-knit") as { scope: unknown }).scope, { kind: "iteration", id: "I-haul", current: false });
  // An agent alm does not know and a frequency the app does not offer are left out.
  const odd = readEntry(entry({ agents: ["claude_cli", "gemini"], every: 7 }), null);
  assert.ok(odd && isRun(odd));
  assert.deepEqual(odd.agents, ["claude_cli"]);
  assert.equal(odd.every, FIRST_FREQUENCY);
  assert.equal(readEntry({ nonsense: true }, null), null);
});

test("a process with no run file is read as running, record missing", () => {
  const l = readEntry({ record: "missing", pid: 77, id: "m-2", taskbag: null }, null);
  assert.ok(l && !isRun(l));
  assert.deepEqual(l, { pid: 77, id: "m-2" });
});

test("a session with no sign of life for 30 minutes shows as stalled", () => {
  const r = readEntry(entry(), null);
  assert.ok(r && isRun(r));
  assert.deepEqual(stalled(r, 20 + STALL_MS - 1), []);
  assert.deepEqual(stalled(r, 20 + STALL_MS).map((c) => c.id), ["A01-02"]);
});

test("agents added or taken off: in the order offered, and never none", () => {
  const r = readEntry(entry(), null);
  assert.ok(r && isRun(r));
  assert.deepEqual(setAgents(r, ["antigravity_cli", "claude_cli"]), ["claude_cli", "antigravity_cli"]);
  assert.deepEqual(setAgents(r, []), ["claude_cli", "codex_cli"]);
});

test("a last run kept on this computer reads in the app's shape, and the later one is shown (A03-pocket537)", () => {
  const kept = lastRunFromFile({ ended: Date.UTC(2026, 10, 9, 1, 0), scope: { kind: "all" }, taken: ["A1", 7], takenBy: { A1: "claude_cli" } });
  assert.deepEqual(kept, {
    ended: "2026-11-09T01:00:00.000Z",
    scope: { kind: "all" },
    taken: ["A1"],
    takenBy: { A1: "claude_cli" },
  });
  assert.equal(lastRunFromFile({ ended: "2026-11-09", scope: { kind: "all" }, taken: [] }), null);
  assert.equal(lastRunFromFile(null), null);

  const window = { ended: "2026-11-09T00:00:00.000Z", scope: { kind: "all" as const }, taken: ["A1"] };
  assert.equal(newerLast(null, kept), kept);
  assert.equal(newerLast(window, null), window);
  assert.equal(newerLast(window, kept), kept);
  assert.equal(newerLast(kept, window), kept);
});

test("a run that cannot read its taskbag says why, until it reads it again (A03-raven398)", () => {
  const base = { id: "m-1", pid: 1, record: "present", run: { scope: { kind: "all" }, agents: ["claude_cli"], every: 30, started: 0 } };
  const at = (unreadable?: string) => readEntry({ ...base, run: { ...base.run, unreadable } }, null) as { unreadable?: string } | null;
  assert.equal(at("taskbag_format")?.unreadable, "taskbag_format");
  assert.equal(at("taskbag_unreadable")?.unreadable, "taskbag_unreadable");
  // A reason a newer alm wrote still says it cannot read the taskbag.
  assert.equal(at("something_new")?.unreadable, "taskbag_unreadable");
  assert.equal("unreadable" in (at(undefined) ?? {}), false);
});

test("a run the app moved to its new alm after an update says which version (A03-cookie729)", () => {
  const base = { id: "m-1", pid: 1, record: "present", run: { scope: { kind: "all" }, agents: ["claude_cli"], every: 30, started: 0 } };
  const moved = readEntry({ ...base, program: { version: "0.1.64", updated_from: "" } }, null) as { updatedTo?: string } | null;
  assert.equal(moved?.updatedTo, "0.1.64");
  // Started by this version, or from before runs named their alm: nothing to say.
  assert.equal("updatedTo" in (readEntry({ ...base, program: { version: "0.1.64" } }, null) ?? {}), false);
  assert.equal("updatedTo" in (readEntry(base, null) ?? {}), false);
});

test("lost sessions are read with what became of their tasks (A03-husky861)", () => {
  const now = Date.now();
  const r = readEntry(
    entry({
      working: [{ agent: "claude_cli", id: "A01-03", at: 10, seen_held: false, prior: "claude-old", changed: 10 }],
      lost: [
        { agent: "claude_cli", id: "A01-03", holder: "claude-old", at: 1, found: now - 5 * 60_000, quota: true, resets: "7:10pm" },
        { agent: "codex_cli", id: "A01-04", holder: "codex-a", at: 1, found: now - 4 * 60_000 },
        { agent: "codex_cli", id: "A01-05", holder: "codex-b", at: 1, found: now - 3 * 60_000 },
        { agent: "gemini", id: "A01-06", holder: "x", at: 1, found: now - 2 * 60_000 },
      ],
      given_up: ["A01-05"],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  assert.equal(r.working[0].takeoverFrom, "claude-old");
  assert.equal(r.working[0].claimed, false);
  // A01-03: a session of the run works it now, so only its session row shows (A03-fence371);
  // the rest are lost and still dispatchable (ready, unheld), newest first.
  const tasks: Task[] = [
    task("A01-03", { state: "in_progress", holder: "claude-new" }),
    task("A01-04", { state: "ready" }),
    task("A01-05", { state: "ready" }),
  ];
  assert.deepEqual(
    attentionShown(r, tasks, now).map((a) => (a.kind === "lost" ? [a.lost.id, a.state, a.lost.quota, a.lost.resets] : [a.id, "not_started"])),
    [
      ["A01-05", "given_up", false, null],
      ["A01-04", "waiting", false, null],
    ],
  );
  const old = readEntry(entry(), null);
  assert.ok(old && isRun(old));
  assert.deepEqual([old.lost, old.givenUp], [[], []]);
});

test("one task keeps one notice row: its lost and not-started records merge into the newer one (A03-fence371)", () => {
  const now = Date.now();
  const r = readEntry(
    entry({
      not_started: [{ agent: "claude_cli", id: "A01-04", at: now - 40 * 60_000, found: now - 30 * 60_000, why: "no_claim", resets: null }],
      lost: [
        { agent: "claude_cli", id: "A01-04", holder: "claude-a", at: 1, found: now - 20 * 60_000 },
        { agent: "claude_cli", id: "A01-04", holder: "claude-a", at: 1, found: now - 10 * 60_000 },
      ],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  // Lost first, then it started again and did not start, then it went lost again: the panel
  // shows the latest record once.
  const tasks: Task[] = [task("A01-04", { state: "ready" })];
  assert.deepEqual(
    attentionShown(r, tasks, now).map((a) => [a.kind, a.id, a.kind === "lost" ? a.lost.found : a.item.found]),
    [["lost", "A01-04", now - 10 * 60_000]],
  );
  // The other way round, the not-started record wins.
  const again = { ...r, lost: [] };
  assert.deepEqual(
    attentionShown(again, tasks, now).map((a) => [a.kind, a.id]),
    [["not_started", "A01-04"]],
  );
});

test("a task a session of this run took over shows only its session row, not its old notices (A03-fence371)", () => {
  const now = Date.now();
  const r = readEntry(
    entry({
      working: [{ agent: "claude_cli", id: "A01-04", at: now - 60_000, changed: now - 60_000, seen_held: true, awaiting_approval: now - 30_000 }],
      lost: [{ agent: "codex_cli", id: "A01-04", holder: "codex-old", at: 1, found: now - 90 * 60_000 }],
      not_started: [{ agent: "codex_cli", id: "A01-04", at: now - 120 * 60_000, found: now - 100 * 60_000, why: "no_claim", resets: null }],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  const tasks: Task[] = [task("A01-04", { state: "in_progress", holder: "claude-new" })];
  assert.deepEqual(attentionShown(r, tasks, now), []);
  // The session row itself is shown, with its wait-for-approval note (its awaitingApproval).
  assert.equal(r.working[0].awaitingApproval, now - 30_000);
});

test("a let-go notice clears once the task ends, the holder changes, or the run takes it back (A03-fence371)", () => {
  const now = Date.now();
  const r = readEntry(
    entry({
      working: [],
      let_go: [
        { id: "A01-held", agent: "claude_cli", holder: "codex-a", at: now - 30 * 60_000 },
        { id: "A01-held", agent: "claude_cli", holder: "codex-b", at: now - 60_000 },
        { id: "A01-done", agent: "claude_cli", holder: "codex-c", at: now - 60_000 },
        { id: "A01-gone", agent: "claude_cli", holder: "codex-d", at: now - 60_000 },
        { id: "A01-taken-over", agent: "claude_cli", holder: "codex-e", at: now - 60_000 },
      ],
      not_started: [{ agent: "codex_cli", id: "A01-taken-over", at: now - 10 * 60_000, found: now - 5 * 60_000, why: "no_claim", resets: null }],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  const tasks: Task[] = [
    task("A01-held", { state: "in_progress", holder: "codex-b" }),
    task("A01-done", { state: "done", holder: "codex-c" }),
    task("A01-taken-over", { state: "ready" }),
    // A01-gone: no longer in the taskbag.
  ];
  assert.deepEqual(
    letGoShown(r, tasks, now).map((l) => [l.id, l.holder]),
    [["A01-held", "codex-b"]],
    "each task once, the latest entry; ended, gone and notice-covered rows clear",
  );
});

test("attentionShown hides tasks that are done, dropped, claimed, or otherwise not dispatchable (A03-throne493)", () => {
  const now = Date.parse("2026-11-20T00:35:00Z");
  const r = readEntry(
    entry({
      scope: { kind: "iteration", id: "I-water" },
      agents: ["codex_cli"],
      difficulties: { codex_cli: "1-3" },
      given_up: ["A01-givenup"],
      working: [{ agent: "codex_cli", id: "A01-working", at: now - 60_000, changed: now - 60_000 }],
      not_started: [
        { agent: "codex_cli", id: "A01-iris713", at: now - 48 * 3600_000, found: now - 47 * 3600_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-dropped", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-claimed", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-waiting", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-backlog", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-missing", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-working", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-ready", at: now - 30 * 60_000, found: now - 20 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-ready", at: now - 15 * 60_000, found: now - 5 * 60_000, why: "quota", resets: "01:00" },
        { agent: "codex_cli", id: "A01-lost", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-givenup", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-other-iter", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-blocked", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-too-hard", at: now - 20 * 60_000, found: now - 10 * 60_000, why: "no_claim", resets: null },
      ],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  const tasks: Task[] = [
    task("A01-iris713", { state: "done", iteration: "I-water" }),
    task("A01-dropped", { state: "dropped", iteration: "I-water" }),
    task("A01-claimed", {
      state: "in_progress",
      holder: "codex/live",
      iteration: "I-water",
      heartbeat: { by: "codex/live", at: "2026-11-20T00:30:00Z" },
    }),
    task("A01-waiting", { state: "waiting", iteration: "I-water" }),
    task("A01-backlog", { state: "backlog", iteration: "I-water" }),
    task("A01-working", { state: "ready", iteration: "I-water" }),
    task("A01-ready", { state: "ready", iteration: "I-water", difficulty: 2 }),
    task("A01-lost", {
      state: "in_progress",
      holder: "codex/old",
      session: { by: "codex/old", monitored: true },
      iteration: "I-water",
      heartbeat: { by: "codex/old", at: "2026-11-19T23:50:00Z" },
    }),
    task("A01-givenup", { state: "ready", iteration: "I-water", difficulty: 2 }),
    task("A01-other-iter", { state: "ready", iteration: "I-other", difficulty: 2 }),
    task("A01-blocked", { state: "ready", iteration: "I-water", difficulty: 2, open_blockers: ["A01-01"] }),
    task("A01-too-hard", { state: "ready", iteration: "I-water", difficulty: 5 }),
  ];
  // Newest found first (A03-fence371): the ready task's later quota record leads.
  assert.deepEqual(
    attentionShown(r, tasks, now).map((a) => (a.kind === "not_started" ? [a.item.id, a.state, a.item.why] : [a.id, "lost"])),
    [
      ["A01-ready", "again", "quota"],
      ["A01-lost", "again", "no_claim"],
      ["A01-givenup", "given_up", "no_claim"],
      ["A01-other-iter", "not_again", "no_claim"],
      ["A01-blocked", "not_again", "no_claim"],
      ["A01-too-hard", "not_again", "no_claim"],
    ],
  );
  // While stopping, a ready task will not be given out again.
  const stopping = { ...r, stopping: true };
  assert.deepEqual(
    attentionShown(stopping, [task("A01-ready", { state: "ready", iteration: "I-water", difficulty: 2 })], now).map(
      (a) => [a.id, a.kind === "not_started" ? a.state : a.state],
    ),
    [["A01-ready", "not_again"]],
  );
});

test("dayTimeText shows HH:MM on the same day and YYYY-MM-DD HH:MM on another day (A03-throne493)", () => {
  const now = new Date(2026, 10, 20, 0, 35).getTime();
  const sameDay = new Date(2026, 10, 20, 0, 25).getTime();
  const twoDaysAgo = new Date(2026, 10, 18, 0, 25).getTime();
  assert.equal(dayTimeText(sameDay, now), "00:25");
  assert.equal(dayTimeText(twoDaysAgo, now), "2026-11-18 00:25");
});

test("each stopped task gets one Requeue place, on its notice row (A03-gadget373, A03-fence371)", () => {
  const now = Date.parse("2026-11-20T00:35:00Z");
  const r = readEntry(
    entry({
      working: [{ agent: "claude_cli", id: "A01-09", at: 10, seen_held: true, changed: 10 }],
      lost: [
        { agent: "claude_cli", id: "A01-03", holder: "claude-old", at: 1, found: now - 5 * 60_000 },
        { agent: "codex_cli", id: "A01-04", holder: "codex-a", at: 1, found: now - 6 * 60_000 },
      ],
      not_started: [
        { agent: "codex_cli", id: "A01-04", at: 1, found: now - 4 * 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-05", at: 1, found: now - 8 * 60_000, why: "no_claim", resets: null },
        { agent: "claude_cli", id: "A01-09", at: 1, found: now - 9 * 60_000, why: "no_claim", resets: null },
      ],
      given_up: ["A01-03", "A01-04", "A01-05", "A01-07"],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  const tasks: Task[] = [
    task("A01-03", { state: "ready" }),
    task("A01-04", { state: "ready" }),
    task("A01-05", { state: "ready" }),
    task("A01-07", { state: "ready" }),
    task("A01-09", { state: "ready" }),
  ];
  // One notice row per task: A01-04 lost first and did not start later, so its newer row carries
  // the button; a session now works A01-09, so it and A01-07 get a line of their own.
  assert.deepEqual(
    ["A01-03", "A01-04", "A01-05", "A01-07", "A01-09"].map((id) => requeuePlace(r, id, tasks, now)),
    ["lost", "not_started", "not_started", "own", "own"],
  );
});

test("a task that ended, was dropped or is gone shows no line, and its Requeue button goes with it (A03-fence371)", () => {
  const now = Date.parse("2026-11-20T00:35:00Z");
  const r = readEntry(
    entry({
      working: [],
      not_started: [
        { agent: "codex_cli", id: "A01-done", at: 1, found: now - 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-dropped", at: 1, found: now - 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-missing", at: 1, found: now - 60_000, why: "no_claim", resets: null },
        { agent: "codex_cli", id: "A01-stopped", at: 1, found: now - 60_000, why: "no_claim", resets: null },
      ],
      given_up: ["A01-done", "A01-dropped", "A01-missing", "A01-stopped"],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  const tasks: Task[] = [
    task("A01-done", { state: "done" }),
    task("A01-dropped", { state: "dropped" }),
    task("A01-stopped", { state: "ready" }),
    // A01-missing: no longer in the taskbag.
  ];
  // The ended, dropped and gone tasks show nothing at all. A01-stopped keeps one notice row,
  // which carries its Requeue button, so it needs no line of its own.
  assert.deepEqual(attentionShown(r, tasks, now).map((a) => a.id), ["A01-stopped"]);
  assert.deepEqual(requeueOwn(r, r.givenUp, tasks, now), []);
  assert.deepEqual(requeuePlace(r, "A01-stopped", tasks, now), "not_started");
});

test("letGoShown picks the entry with the latest timestamp regardless of array order", () => {
  const now = Date.parse("2026-11-20T00:35:00Z");
  const r = readEntry(
    entry({
      working: [],
      let_go: [
        { agent: "claude_cli", id: "A01-01", holder: "newer-holder", at: now - 10_000 },
        { agent: "claude_cli", id: "A01-01", holder: "older-holder", at: now - 60_000 },
      ],
    }),
    null,
  );
  assert.ok(r && isRun(r));
  const tasks: Task[] = [task("A01-01", { state: "in_progress", holder: "newer-holder" })];
  assert.deepEqual(
    letGoShown(r, tasks, now).map((l) => ({ id: l.id, holder: l.holder })),
    [{ id: "A01-01", holder: "newer-holder" }],
  );
});
