// Tests for when Monitor ready tasks… offers the automatic heartbeat hook (Task-A03-drama327):
// only a new quiet run with Claude Code or Magpie Claude, and only while the hook is not in place.
// Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { hookOffered } from "../src/heartbeatHookFlow.ts";
import type { HeartbeatHook } from "../src/heartbeatHookFlow.ts";

const base = (a: string) => a.split(":")[0];
const missing: HeartbeatHook = { folder: "/p", state: "missing" };

test("a new quiet run with a Claude agent is offered the hook", () => {
  assert.equal(hookOffered(missing, true, false, ["claude_cli"], base), true);
  assert.equal(hookOffered(missing, true, false, ["codex_cli", "claude_magpie_cli"], base), true);
  assert.equal(hookOffered(missing, true, false, ["claude_cli:work"], base), true);
  assert.equal(hookOffered({ ...missing, state: "changed" }, true, false, ["claude_cli"], base), true);
});

test("normal mode, an edit, no Claude agent or a hook in place offer nothing", () => {
  assert.equal(hookOffered(missing, false, false, ["claude_cli"], base), false);
  assert.equal(hookOffered(missing, true, true, ["claude_cli"], base), false);
  assert.equal(hookOffered(missing, true, false, ["codex_cli", "antigravity_cli"], base), false);
  assert.equal(hookOffered({ ...missing, state: "current" }, true, false, ["claude_cli"], base), false);
  assert.equal(hookOffered(null, true, false, ["claude_cli"], base), false);
});
