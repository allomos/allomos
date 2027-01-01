// Create a new task… (Task-A03-galaxy002, approver 2027-01-02): the top bar's New task button and
// the task group's ＋ New task link both open this dialog, which hands the person's instructions to
// an AI agent; the agent creates the task in the taskbag, and the new task goes into backlog and
// waits for approval. The dialog has the frame of Work on it… (`ProceedDialog`): the instruction
// (prefilled and editable), Edit the request… below it, the hint about editing and follow-up
// conversation, the shared agent picker, then Cancel and Create. No run mode: this is manual
// operation, so there is no quiet mode to offer (approver 2027-01-02). Manual shows the request to
// copy right under its choice, as the other dialogs do.

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "./i18n";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";
import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { MANUAL, primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import { copyWithFeedback } from "./manualFlow";
import { edited } from "./proceedFlow";
import { prefill } from "./newTaskFlow";
import { EditRequest } from "./ProceedDialog";
import { isProblem } from "./types";

type NewTaskMessenger = Pick<
  AgentMessenger,
  "proceedWithAgent" | "proceedManualRequest" | "findAgents" | "agentAccounts"
> &
  Pick<WorkspaceMessenger, "copyText">;

/** How long "Copied" shows beside Copy (approver, 2026-11-03: about four seconds). */
const COPIED_MS = 4000;

export function NewTaskDialog({
  messenger,
  root,
  taskbag,
  onClose,
}: {
  messenger: NewTaskMessenger;
  /** The open taskbag. */
  root: string;
  /** The taskbag's name, for the intro line. */
  taskbag: string;
  /** The dialog closes; `message` says what happened (null: Cancel or Done). */
  onClose: (message: ReactNode) => void;
}) {
  const { t, problem, language } = useI18n();
  /** Allomos's instruction: the prefilled opening line, in the interface language. */
  const original = prefill(language);
  /** The person's own instruction, for this dialog only (null: Allomos's); editing it is the person's. */
  const [mine, setMine] = useState<string | null>(null);
  const instruction = mine ?? original;
  const [editing, setEditing] = useState(false);
  const { agents, slow, choice: agent, setChoice: setAgent, tool } = useAgents(messenger);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Manual (Task-A03-flood547): the request shown under its choice, asked again whenever the
   * instruction changes, so it keeps up with the dialog. */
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
    messenger.proceedManualRequest(instruction).then(
      (text) => live && setManualText(text),
      // Without the app's own `alm` the plain instruction is what the agent would have got.
      () => live && setManualText(instruction),
    );
    return () => {
      live = false;
    };
  }, [messenger, showManual, instruction]);

  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));

  const open = async () => {
    // Manual has no agent to open: its button is Done, and the request is already shown below the
    // choice; the check also leaves `agent` a real agent id below.
    if (!agent || agent === MANUAL) return;
    setBusy(true);
    setError(null);
    try {
      await messenger.proceedWithAgent(agent, root, instruction, false);
      const name = t(AGENT_KEY[agent]);
      const way = requestWay(agents?.find((a) => a.id === agent) ?? tool);
      const key = way === "typed" ? "newtask.asked" : (`newtask.asked_${way}` as const);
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
      (text) => messenger.copyText(text),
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
      <section className="dialog wizard new-task-dialog" role="dialog" aria-modal="true" aria-labelledby="newtask-title">
        <h2 id="newtask-title">{t("newtask.title")}</h2>
        <div className="dialog-body wizard-body">
          <p className="muted small">{t("newtask.intro", { taskbag })}</p>
          <label className="newtask-instruction">
            <span>{t("newtask.instruction")}</span>
            <textarea
              className="manual-request"
              rows={8}
              aria-label={t("newtask.instruction")}
              value={instruction}
              onChange={(e) => setMine(e.target.value)}
              disabled={busy}
            />
          </label>
          <p className="request-line">
            <button type="button" onClick={() => setEditing(true)} disabled={busy}>
              {t("proceed.edit_request")}
            </button>
            {mine !== null && <span className="muted small">{t("proceed.edited")}</span>}
          </p>
          <p className="muted small">{t("newtask.hint")}</p>
          <AgentPicker
            agents={agents}
            slow={slow}
            choice={agent}
            onChoose={setAgent}
            disabled={busy}
            name="newtask-agent"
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
                  <button type="button" onClick={() => void copy()} disabled={busy || manualText === null}>
                    {t("manual.copy")}
                  </button>
                  <span className="copied-hint" role="status">
                    {copied ? t("proceed.copied") : ""}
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
              {t("newtask.confirm")}
            </button>
          )}
        </div>

        {editing &&
          createPortal(
            <EditRequest
              heading={t("newtask.edit_title")}
              text={instruction}
              original={original}
              onCancel={() => setEditing(false)}
              onSave={(text) => {
                setMine(edited(text, original));
                setEditing(false);
              }}
            />,
            document.body,
          )}
      </section>
    </div>
  );
}