// Tests for the Manual choice of Connect with the agents (Task-A05-06). Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { MANUAL, canCopy, connectActions, copyWithFeedback, manualWritten } from "../src/manualFlow.ts";
import type { Seen } from "../src/manualFlow.ts";

test("Manual closes with Done, even when no known agent is found", () => {
  assert.deepEqual(connectActions(MANUAL, 2, false), { primary: "done", write: false });
  assert.deepEqual(connectActions(MANUAL, 0, false), { primary: "done", write: true });
  // Out of date: the agent updates the files, so Allomos offers no writing.
  assert.deepEqual(connectActions(MANUAL, 0, true), { primary: "done", write: false });
});

test("a found agent is connected; nothing is offered before agents are known", () => {
  assert.deepEqual(connectActions("Claude", 1, false), { primary: "connect", write: false });
  assert.deepEqual(connectActions(null, 0, false), { primary: null, write: true });
});

const seen = (agents_md: boolean, claude_md: boolean, codex: boolean, claude: boolean): Seen => ({
  files: { agents_md, claude_md },
  agents: { codex, claude },
});

test("Manual notices a new instruction file, or one that now mentions Allomos", () => {
  // Nothing changed: nothing seen yet.
  assert.deepEqual(manualWritten(seen(false, false, false, false), seen(false, false, false, false)), []);
  // New files.
  assert.deepEqual(manualWritten(seen(false, false, false, false), seen(true, true, true, true)), ["AGENTS.md", "CLAUDE.md"]);
  // The files were there; the agent added Allomos's section to them.
  assert.deepEqual(manualWritten(seen(true, true, false, false), seen(true, true, true, false)), ["AGENTS.md"]);
  assert.deepEqual(manualWritten(seen(true, true, true, false), seen(true, true, true, true)), ["CLAUDE.md"]);
  // Already connected before: nothing new to notice (Done closes the step).
  assert.deepEqual(manualWritten(seen(true, true, true, true), seen(true, true, true, true)), []);
});

// The **Copy** button of the Manual choice (Task-A03-layer160): the request really goes to the
// clipboard, "Copied" starts only after the desktop says so, and a failure shows a message.

test("Copy waits for the desktop: no request, no copy; no 'Copied' before the desktop answers", async () => {
  const asked: string[] = [];
  let done = 0;
  let failed: unknown = null;
  // Nothing to copy yet (the request is still being read): the click does nothing at all.
  await copyWithFeedback(null, (t) => { asked.push(t); return Promise.resolve(); }, () => done++, (e) => (failed = e));
  assert.deepEqual(asked, []);
  assert.equal(done, 0);
  // The request is there; "Copied" must not start while the copy is still in flight.
  let resolve!: () => void;
  const inflight = new Promise<void>((r) => (resolve = r));
  const running = copyWithFeedback("the request", (t) => { asked.push(t); return inflight; }, () => done++, (e) => (failed = e));
  assert.deepEqual(asked, ["the request"]);
  assert.equal(done, 0, "no 'Copied' before the desktop confirms");
  resolve();
  await running;
  assert.equal(done, 1);
  assert.equal(failed, null);
});

test("a copy that fails shows its message instead of silence", async () => {
  const problem = { code: "clipboard_failed", params: { detail: "the pasteboard refused the text" } };
  let done = 0;
  let failed: unknown = null;
  await copyWithFeedback("the request", () => Promise.reject(problem), () => done++, (e) => (failed = e));
  assert.equal(done, 0, "no 'Copied' for a copy that did not land");
  assert.deepEqual(failed, problem);
});

test("the button guards: Copy waits while the request is being read", () => {
  assert.equal(canCopy(null), false);
  assert.equal(canCopy(""), true, "an empty request is still a request the person can select");
});
