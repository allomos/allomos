// The shared agent picker (Task-A05-07, approver 2026-10-17): the choice first made in Connect
// with the agents, now used by every feature that opens an AI agent. Agents are grouped (Claude,
// Codex), each with its app and terminal as sub-choices; how the chosen tool will open is shown
// only for it; Manual comes last. Each feature keeps its own request, buttons and Manual text:
// `useAgents` finds the agents and holds the choice, `AgentPicker` draws it.

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useI18n } from "./i18n";
import type { Key } from "./i18n";
import type { AgentMessenger } from "./messengerPorts";
import type { Agent } from "./types";
import { baseAgent } from "./monitorFlow";
import { labelOf } from "./agentAccounts";
import { MANUAL, chooseGroup, firstChoice, foundGroups, groupOf, requestWay, showsManualCopy } from "./agentPickerFlow";
import type { Choice } from "./agentPickerFlow";
import { offer as offerFor, offered } from "./updateTaskbagFlow";
import type { LastUsed, Offer } from "./updateTaskbagFlow";

/** How the chosen tool will open, by how the request reaches it. */
const HOW_KEY = { typed: "agents.how_link", sent: "agents.how_sent", paste: "agents.how_paste" } as const;

export const AGENT_KEY: Record<Agent["id"], Key> = {
  claude_cli: "agents.claude_cli",
  claude_app: "agents.claude_app",
  claude_magpie_cli: "agents.claude_magpie_cli",
  claude_magpie_app: "agents.claude_magpie_app",
  codex_cli: "agents.codex_cli",
  codex_app: "agents.codex_app",
  antigravity_cli: "agents.antigravity_cli",
};

/** The name of a monitor agent (Task-A03-oven548): its agent's name, with its account's name after
 * a dot when it is an extra account. */
export function monitorAgentName(key: string, t: (k: Key) => string): string {
  return labelOf(key, t(AGENT_KEY[baseAgent(key) as Agent["id"]]));
}

/** The keys that paste in a terminal on this computer. */
export const PASTE_KEYS = /Mac/.test(navigator.userAgent) ? "⌘V" : "Ctrl+V";

/** Show "Looking for AI agents…" only when finding them is slow. */
const SPINNER_AFTER_MS = 200;

/** What Update the taskbag…'s choice of agents is worked out from (Task-A03-27): the agent used
 * last, and the entries under `## Agents set up` (null: unreadable). */
export interface OfferFacts {
  last: LastUsed | null;
  entries: string[] | null;
}

/** Choices a feature cannot offer, each with the reason shown beside it (Task-A03-moth285). */
export type Unavailable = Partial<Record<Choice, string>>;

/** The agents on this computer and the person's choice; Manual alone when finding them fails.
 * `facts` narrows them by the rule of Update the taskbag… (Task-A03-27); null while they are still
 * being read (shown as looking); left out: every agent found. The first choice is never one of
 * `unavailable` (none at all when everything is). */
export function useAgents(messenger: Pick<AgentMessenger, "findAgents" | "agentAccounts">, facts?: OfferFacts | null, unavailable?: Unavailable) {
  const [found, setFound] = useState<Agent[] | null>(null);
  const [slow, setSlow] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => live && setSlow(true), SPINNER_AFTER_MS);
    messenger
      .findAgents()
      .then((list) => live && setFound(list))
      .catch(() => live && setFound([]))
      .finally(() => window.clearTimeout(timer));
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [messenger]);
  const offer = useMemo<Offer | null>(
    () => (found === null || facts === null ? null : facts === undefined ? { kind: "all" } : offerFor(found, facts.last, facts.entries)),
    [found, facts],
  );
  const agents = useMemo(() => (found === null || offer === null ? null : offered(found, offer)), [found, offer]);
  useEffect(() => {
    if (!agents) return;
    const first = firstChoice(agents.filter((a) => !unavailable?.[a.id]));
    setChoice(unavailable?.[first] ? null : first);
    // `unavailable` is fixed for a dialog: the first choice follows the agents found.
  }, [agents]);
  /** The chosen tool as found (null for Manual or while looking). */
  const tool = agents?.find((a) => a.id === choice) ?? null;
  return { agents, slow, choice, setChoice, tool, offer };
}

export function AgentPicker({
  agents,
  slow,
  choice,
  onChoose,
  disabled,
  name,
  manual,
  manualTo,
  unavailable,
  how,
}: {
  /** The agents found; null while looking. */
  agents: Agent[] | null;
  /** Looking takes a while: show "Looking for AI agents…". */
  slow: boolean;
  choice: Choice | null;
  onChoose: (choice: Choice) => void;
  disabled?: boolean;
  /** The radio buttons' name, unique in the window. */
  name: string;
  /** Shown under Manual while it is chosen (for example the request with Copy). */
  manual?: ReactNode;
  /** The one agent the request is for (Update the taskbag…, Task-A03-27): Manual says to paste
   * it into that agent rather than any. */
  manualTo?: string;
  /** Choices shown but not offered, each with why (Task-A03-moth285). */
  unavailable?: Unavailable;
  /** What choosing it does, in the feature's own words, in place of how it opens. */
  how?: Partial<Record<Choice, string>>;
}) {
  const { t } = useI18n();
  /** The tool last chosen in each group, so choosing the group again keeps it. */
  const [last, setLast] = useState<Partial<Record<string, Agent["id"]>>>({});
  useEffect(() => {
    const group = groupOf(choice);
    if (choice && choice !== MANUAL && group) setLast((l) => ({ ...l, [group]: choice }));
  }, [choice]);

  if (agents === null) {
    return slow ? (
      <p className="muted searching" role="status">
        <span className="spinner" aria-hidden="true" /> {t("agents.searching")}
      </p>
    ) : null;
  }
  const chosenGroup = groupOf(choice);
  const usable = agents.filter((a) => !unavailable?.[a.id]);
  return (
    <ul className="agent-list">
      {foundGroups(agents).map((g) => {
        const on = chosenGroup === g.name;
        const none = g.tools.every((a) => unavailable?.[a.id]);
        return (
          <li key={g.name}>
            <label className={none ? "muted" : undefined}>
              <input
                type="radio"
                name={`${name}-group`}
                checked={on}
                onChange={() => onChoose(chooseGroup(usable, g.name, last))}
                disabled={disabled || none}
              />{" "}
              <strong>{g.name}</strong>
            </label>
            <ul className="agent-tools">
              {g.tools.map((a) => {
                const picked = on && choice === a.id;
                const why = unavailable?.[a.id];
                return (
                  <li key={a.id}>
                    <label className={on && !why ? undefined : "muted"}>
                      {g.tools.length > 1 && (
                        <>
                          <input
                            type="radio"
                            name={`${name}-tool-${g.name}`}
                            checked={on ? choice === a.id : (last[g.name] ?? (g.tools.find((x) => !unavailable?.[x.id]) ?? g.tools[0]).id) === a.id}
                            onChange={() => onChoose(a.id)}
                            disabled={disabled || !on || Boolean(why)}
                          />{" "}
                        </>
                      )}
                      {t(AGENT_KEY[a.id])}{" "}
                      {/* How it will open: only for the chosen tool (owner, 2026-10-12). */}
                      {picked && (
                        <span className="muted">
                          —{" "}
                          {how?.[a.id] ??
                            t(
                              a.id === "claude_magpie_app" ? "agents.how_app_paste" : HOW_KEY[requestWay(a)],
                              { agent: t(AGENT_KEY[a.id]) },
                            )}{" "}
                          ({a.found})
                        </span>
                      )}
                      {why && <span className="muted small hint">{why}</span>}
                      {/* The Claude app asks once per folder; cancelling it starts the session in no folder. */}
                      {a.id === "claude_app" && !why && <span className="muted small hint">{t("agents.claude_app_trust")}</span>}
                      {/* The chosen tool takes the request from the clipboard: say how, right here (Antigravity's agy sends it itself; Magpie Claude app reuses the manual copy UI below). */}
                      {picked && requestWay(a) === "paste" && !showsManualCopy(a.id) && !how?.[a.id] && (
                        <span className="small hint paste-tip">
                          {t("agents.paste_tip", { keys: PASTE_KEYS })}
                        </span>
                      )}
                    </label>
                    {picked && showsManualCopy(a.id) && manual}
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
      {/* Manual (Task-A05-06): any AI, even when none is found; the person pastes the request. */}
      <li>
        <label className={unavailable?.[MANUAL] ? "muted" : undefined}>
          <input
            type="radio"
            name={`${name}-group`}
            checked={choice === MANUAL}
            onChange={() => onChoose(MANUAL)}
            disabled={disabled || Boolean(unavailable?.[MANUAL])}
          />{" "}
          <strong>{t("agents.manual")}</strong>{" "}
          <span className="muted">— {how?.[MANUAL] ?? (manualTo ? t("agents.manual_how_to", { agent: manualTo }) : t("agents.manual_how"))}</span>
          {unavailable?.[MANUAL] && <span className="muted small hint own-line">{unavailable[MANUAL]}</span>}
        </label>
        {choice === MANUAL && manual}
      </li>
    </ul>
  );
}
