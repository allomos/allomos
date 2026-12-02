// The automatic heartbeat hook (Task-A03-drama327, approver 2026-12-02): Monitor ready tasks…
// offers it when a quiet run starts with Claude Code or Magpie Claude, and the Heartbeat settings
// show and remove it. The app writes it (`heartbeat_hook_apply`); these are the decisions only.

/** `heartbeat_hook_status`: the project folder it goes into, and how it stands there. */
export type HeartbeatHook = { folder: string; state: "missing" | "current" | "changed" };

/** The agents whose sessions run the hook: Claude Code and Magpie Claude in a terminal. */
const HOOK_AGENTS: readonly string[] = ["claude_cli", "claude_magpie_cli"];

/**
 * Whether Start offers the hook: a new run (not an edit) in quiet mode, with a Claude agent
 * chosen (`base` gives an agent key's agent, `claude_cli:<account>` being Claude Code's), and
 * the hook not already in place.
 */
export function hookOffered(hook: HeartbeatHook | null, quiet: boolean, editing: boolean, picked: readonly string[], base: (agent: string) => string): boolean {
  if (!hook || !quiet || editing || hook.state === "current") return false;
  return picked.some((a) => HOOK_AGENTS.includes(base(a)));
}
