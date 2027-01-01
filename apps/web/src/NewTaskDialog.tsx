// Create a new task… (Task-A03-galaxy002, approver 2027-01-02): the top bar's New task button and
// the task group's ＋ New task link both open this dialog, which hands the person's instructions to
// an AI agent; the agent creates the task in the taskbag, and the new task goes into backlog and
// waits for approval. The instruction box is the editing surface itself: prefilled and directly
// editable, with no Edit-the-request button (approver 2027-01-02: the box is smart enough, so the
// button was redundant). The hint points at the box and at follow-up conversation, and the shared
// agent picker follows.
// The request (Task-A03-puppy689, approver 2027-01-02): the confirm button sends the request the
// Work on it… mechanism builds (`newTaskRequest`, with the same claim, worktree and finish steps as
// `proceedRequest`) instead of the box's text alone: the taskbag parameter, the claim, the
// instruction file and the progress and finish steps, with the person's instructions as the task's
// content. There is no task yet, so the agent creates it first and reads the instruction file the
// claim prints.
// Run mode (approver 2027-01-02: this kind of task runs quietly): the same run-mode section Work on
// it… has, from the same source (`run_mode_paragraph` through `proceed_run_mode`), with quiet mode
// chosen first. The person may still choose normal.

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useI18n } from "./i18n";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";
import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { MANUAL, primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import { copyWithFeedback } from "./manualFlow";
import { newTaskId, newTaskRequest, prefill } from "./newTaskFlow";
import { withRunMode } from "./proceedFlow";
import { Markdown } from "./Markdown";
import { isProblem } from "./types";

type NewTaskMessenger = Pick<
  AgentMessenger,
  "proceedWithAgent" | "proceedManualRequest" | "proceedTaskbag" | "proceedRunMode" | "runModesText" | "findAgents" | "agentAccounts"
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
  const { agents, slow, choice: agent, setChoice: setAgent, tool } = useAgents(messenger);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Manual (Task-A03-flood547): the request shown under its choice, asked again whenever the
   * instruction or the run mode changes, so it keeps up with the dialog. */
  const manual = primaryDoes(agent) === "done";
  const showManual = showsManualCopy(agent);
  const [manualText, setManualText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  /** The run mode: quiet first, because the approver decided this kind of task runs quietly
   * (2027-01-02); the person may still choose normal, as in Work on it…. */
  const [quiet, setQuiet] = useState(true);
  /** Quiet mode's paragraph, from the same source as Work on it… (`proceed_run_mode`): undefined
   * while it is read (the confirm button waits), "" when it failed (the request works as before). */
  const [modeText, setModeText] = useState<string | null | undefined>(undefined);
  /** What each mode means, as Work on it… and the build dialogs show it. */
  const [modes, setModes] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    messenger
      .runModesText(language)
      .then((text) => live && setModes(text))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [messenger, language]);
  useEffect(() => {
    if (!quiet) return;
    let live = true;
    setModeText(undefined);
    // The task does not exist yet, so the paragraph names the new task by the same placeholder the
    // request uses for it.
    messenger
      .proceedRunMode(newTaskId(language), agent ?? "claude_cli", language)
      .then((text) => live && setModeText(text))
      .catch(() => live && setModeText(""));
    return () => {
      live = false;
    };
  }, [messenger, quiet, agent, language]);
  /** The taskbag as the agent passes it to `--taskbag`; null while it is read. */
  const [bag, setBag] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    messenger.proceedTaskbag(root).then(
      (arg) => live && setBag(arg),
      () => live && setBag(root),
    );
    return () => {
      live = false;
    };
  }, [messenger, root]);

  /** The request Allomos would type in now: the person's instructions inside it, and the run mode's
   * paragraph after its opening line, as in Work on it…. */
  const plain = bag === null ? null : newTaskRequest(instruction, bag, language);
  const quietParagraph = quiet && modeText !== undefined ? modeText : null;
  const request = plain === null ? null : withRunMode(plain, quietParagraph);
  const requestReady = !quiet || modeText !== undefined;

  useEffect(() => {
    if (!showManual || request === null || !requestReady) {
      setManualText(null);
      return;
    }
    let live = true;
    setManualText(null);
    messenger.proceedManualRequest(request).then(
      (text) => live && setManualText(text),
      // Without the app's own `alm` the plain request is what the agent would have got.
      () => live && setManualText(request),
    );
    return () => {
      live = false;
    };
  }, [messenger, showManual, request, requestReady]);

  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));

  const open = async () => {
    // Manual has no agent to open: its button is Done, and the request is already shown below the
    // choice; the check also leaves `agent` a real agent id below.
    if (!agent || agent === MANUAL || request === null) return;
    setBusy(true);
    setError(null);
    try {
      await messenger.proceedWithAgent(agent, root, request, quiet);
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
          <h3>{t("monitor.mode")}</h3>
          <ul className="agent-list">
            {([true, false] as const).map((q) => (
              <li key={String(q)}>
                <label>
                  <input
                    type="radio"
                    name="newtask-mode"
                    checked={quiet === q}
                    onChange={() => setQuiet(q)}
                    disabled={busy}
                  />{" "}
                  <strong>{t(q ? "build.mode_quiet" : "build.mode_normal")}</strong>{" "}
                  <span className="muted">— {t(q ? "build.mode_quiet_how" : "build.mode_normal_how")}</span>
                </label>
                {quiet === q && <p className="small hint mode-effect">{t(q ? "proceed.mode_quiet_effect" : "proceed.mode_normal_effect")}</p>}
              </li>
            ))}
          </ul>
          {modes && (
            <details className="run-modes">
              <summary>{t("build.mode_more")}</summary>
              <Markdown source={modes} onLink={() => undefined} />
            </details>
          )}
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
            <button
              type="button"
              className="primary"
              onClick={() => void open()}
              disabled={busy || !agent || request === null || (quiet && modeText === undefined)}
            >
              {t("newtask.confirm")}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}