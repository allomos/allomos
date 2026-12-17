// The Claude trust notice's decisions (Task-A03-coach646, approver 2026-12-17): which of the
// chosen agents need Claude's permanent trust, and which command the "Open in terminal" button
// runs. Plain module, tested in apps/web/tests/trustFlow.test.ts.

import { baseAgent } from "./monitorFlow.ts";

/** The chosen agents that need Claude's permanent trust: `claude_cli` and `claude_magpie_cli`,
 * default accounts and extra ones (`claude_cli:<id>`) alike. */
export function claudeAgents(agents: string[]): string[] {
  return agents.filter((a) => {
    const base = baseAgent(a);
    return base === "claude_cli" || base === "claude_magpie_cli";
  });
}

/** Whether the terminal opens with Magpie's own command: true only when Magpie Claude is chosen
 * and Claude Code is not (a Claude Code session shares the same trust, so `claude` serves both). */
export function magpieTerminal(agents: string[]): boolean {
  const claude = claudeAgents(agents);
  return claude.length > 0 && claude.every((a) => baseAgent(a) === "claude_magpie_cli");
}