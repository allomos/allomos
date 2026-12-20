// Task-A03-coach646: which chosen agents need Claude's permanent trust, and which command the
// "Open in terminal" button opens with. Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeAgents, magpieTerminal } from "../src/trustFlow.ts";

test("only Claude Code and Magpie Claude need the trust, extra accounts included", () => {
  assert.deepEqual(
    claudeAgents([
      "claude_cli",
      "codex_cli",
      "claude_magpie_cli",
      "claude_cli:a19f2c3d",
      "antigravity_cli",
      "manual",
    ]),
    ["claude_cli", "claude_magpie_cli", "claude_cli:a19f2c3d"],
  );
  assert.deepEqual(claudeAgents([]), []);
});

test("the terminal opens with magpie only when only Magpie Claude is chosen", () => {
  assert.equal(magpieTerminal(["claude_magpie_cli"]), true);
  assert.equal(magpieTerminal(["claude_magpie_cli", "claude_cli:a19f2c3d"]), false);
  assert.equal(magpieTerminal(["claude_cli"]), false);
  assert.equal(magpieTerminal(["codex_cli"]), false);
  assert.equal(magpieTerminal([]), false);
});