// Code Review… (Task-A03-oar836, approver 2026-12-21): from the task pane, hand the task's work to
// an AI agent for review. The dialog has the frame of Update the taskbag… (`MoveCardsDialog`) and
// Work on it… (`ProceedDialog`): what the task is, the default review prompt in an editable box
// (the wording the approver settled on 2026-12-21, with the task's ID filled in), the shared agent
// picker, then Cancel and Open. The review agent reads the taskbag itself — its state, branch
// records and execution records — and decides what to review; the app makes no judgement and the
// review is not written back to the task (the person tells the agent in its session what to keep).
// The session starts with normal permissions, never quiet mode. Choosing Manual shows the prompt
// with Copy; the edited prompt is kept for this dialog only, and "Use Allomos's prompt" puts the
// default back.

import { useEffect, useRef, useState } from "react";
import { useI18n, type Key } from "./i18n";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";

export type CodeReviewMessenger = Pick<
  AgentMessenger,
  "findAgents" | "agentAccounts" | "reviewWithAgent" | "proceedManualRequest"
> &
  Pick<WorkspaceMessenger, "copyText">;

/** What the task pane's Code Review… button needs to offer the dialog (Task-A03-oar836). */
export interface CodeReviewOffer {
  messenger: CodeReviewMessenger;
  /** The open taskbag. */
  root: string;
}

import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { MANUAL, primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import { COPIED_MS, copyWithFeedback } from "./manualFlow";
import { edited } from "./proceedFlow";
import { reviewPrompt } from "./reviewFlow";
import { isProblem } from "./types";
import type { Task } from "./types";

export function CodeReviewDialog({ messenger, root, task, onClose }: {
  messenger: CodeReviewMessenger;
  root: string;
  task: Task;
  /** The dialog closes; `message` says what happened (null: Cancel or Done). */
  onClose: (message: string | null) => void;
}) {
  const { t, problem, language } = useI18n();
  // Every agent found is offered: the review needs no narrowing (no Update the taskbag… rule here).
  const { agents, slow, choice: agent, setChoice: setAgent, tool } = useAgents(messenger);
  /** The default prompt Allomos opens with, in the interface language; the person may edit it. */
  const original = reviewPrompt(task.id, language);
  /** The person's own prompt, for this dialog only (null: Allomos's). */
  const [mine, setMine] = useState<string | null>(null);
  const text = mine ?? original;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Manual: the prompt shown under its choice with Copy, kept up with the person's edits. */
  const manual = primaryDoes(agent) === "done";
  const showManual = showsManualCopy(agent);
  const [manualText, setManualText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  useEffect(() => {
    if (!showManual) {
      setManualText(null);
      return;
    }
    let live = true;
    setManualText(null);
    messenger.proceedManualRequest(text).then(
      (value) => live && setManualText(value),
      // Without the app's own `alm` the prompt itself is what the agent would have got.
      () => live && setManualText(text),
    );
    return () => {
      live = false;
    };
  }, [messenger, showManual, text]);

  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));

  const open = async () => {
    // Manual has no agent to open: its button is Done, and the prompt is shown under the choice.
    if (!agent || agent === MANUAL) return;
    setBusy(true);
    setError(null);
    try {
      await messenger.reviewWithAgent(agent, root, text);
      const name = t(AGENT_KEY[agent]);
      const way = requestWay(agents?.find((a) => a.id === agent) ?? tool);
      const key = (way === "typed" ? "review.asked" : `review.asked_${way}`) as Key;
      onClose(t(key, { agent: name, keys: PASTE_KEYS }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const copy = () => {
    setError(null);
    return copyWithFeedback(
      manualText,
      (value) => messenger.copyText(value),
      () => {
        setCopied(true);
        window.clearTimeout(copiedTimer.current);
        copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
      },
      fail,
    );
  };

  return (
    <div className="overlay" role="presentation">
      <section className="dialog wizard proceed code-review" role="dialog" aria-modal="true" aria-labelledby="review-title">
        <h2 id="review-title">{t("review.title")}</h2>
        <div className="dialog-body wizard-body">
          <p>
            <strong>{task.id}</strong> {task.title}
          </p>
          <p className="muted small">{t("review.body")}</p>
          <label className="small" htmlFor="review-prompt">
            {t("review.prompt_label")}
          </label>
          <textarea
            id="review-prompt"
            className="manual-request"
            rows={10}
            aria-label={t("review.prompt_label")}
            value={text}
            onChange={(e) => setMine(edited(e.target.value, original))}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose(null);
              }
            }}
            autoFocus
          />
          <p className="request-line">
            {mine !== null && <span className="muted small">{t("proceed.edited")}</span>}
            {mine !== null && (
              <button type="button" className="link small" onClick={() => setMine(null)}>
                {t("review.use_default")}
              </button>
            )}
          </p>
          <AgentPicker
            agents={agents}
            slow={slow}
            choice={agent}
            onChoose={setAgent}
            disabled={busy}
            name="review-agent"
            manual={
              <div className="manual">
                <p className="small">{t("cards.manual_intro")}</p>
                <textarea
                  className="manual-request"
                  readOnly
                  rows={12}
                  aria-label={t("manual.request")}
                  value={manualText ?? ""}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <div className="row start">
                  <button type="button" onClick={() => void copy()} disabled={manualText === null}>
                    {t("manual.copy")}
                  </button>
                  <span className="muted small" role="status">
                    {copied ? t("manual.copied") : ""}
                  </span>
                </div>
              </div>
            }
          />
        </div>

        {error && <p className="banner error">{error}</p>}

        <div className="row">
          <button type="button" onClick={() => onClose(null)} disabled={busy}>
            {t("wizard.cancel")}
          </button>
          {manual ? (
            <button type="button" className="primary" onClick={() => onClose(null)} disabled={busy}>
              {t("manual.done")}
            </button>
          ) : (
            <button type="button" className="primary" onClick={() => void open()} disabled={busy || !agent}>
              {t("cards.open")}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}