// Translate the taskbag… (Task-A05-board831, approver 2026-10-26: designs 1, 2 and 5), from the
// taskbag's settings → Tasks. Laid out like Update the taskbag…: the language, from the searchable
// language menu, with what the agent rewrites and that the task language changes too; then the
// agent (the shared picker, Manual included). Open opens the agent with the request typed in
// (`alm translate <code>` prints the same), and the window's progress popup follows the job.

import { useEffect, useRef, useState } from "react";
import { useI18n } from "./i18n";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";
import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { MANUAL, primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import { LanguageMenu } from "./LanguageMenu";
import { agentOpened } from "./ProgressDialog";
import { COPIED_MS, copyWithFeedback } from "./manualFlow";
import { isProblem } from "./types";

export function TranslateDialog({
  messenger,
  root,
  onClose,
}: {
  messenger: Pick<AgentMessenger, "translateTaskbag" | "translateRequest" | "findAgents" | "agentAccounts"> & Pick<WorkspaceMessenger, "copyText">;
  root: string;
  /** The dialog closes; `message` says what happened (null: Cancel). */
  onClose: (message: string | null) => void;
}) {
  const { t, problem, language } = useI18n();
  const [target, setTarget] = useState<{ code: string; name: string } | null>(null);
  const { agents, slow, choice: agent, setChoice: setAgent, tool } = useAgents(messenger);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Manual (Task-A03-flood547): the request shown under its choice, asked again when the
   * language chosen changes what it holds. */
  const manual = primaryDoes(agent) === "done";
  const showManual = showsManualCopy(agent);
  const [request, setRequest] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  useEffect(() => {
    if (!showManual || !target) {
      setRequest(null);
      return;
    }
    let live = true;
    setRequest(null);
    messenger.translateRequest(root, language, target.code, target.name).then(
      (text) => live && setRequest(text),
      (e) => live && fail(e),
    );
    return () => {
      live = false;
    };
  }, [messenger, showManual, root, language, target]);
  // Esc cancels, unless the language menu is open (it closes first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as Element | null)?.closest?.(".language-drop")) return;
      e.stopPropagation();
      onClose(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));

  const open = async () => {
    // Manual is never opened (its button is Done); the check also leaves `agent` a real id below.
    if (!agent || !target || agent === MANUAL) return;
    setBusy(true);
    setError(null);
    try {
      await messenger.translateTaskbag(agent, root, language, target.code, target.name);
      agentOpened(root, "translate");
      const name = t(AGENT_KEY[agent]);
      const way = requestWay(tool);
      onClose(way === "typed" ? t("translate.asked", { agent: name }) : t(`translate.asked_${way}`, { agent: name, keys: PASTE_KEYS }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const copy = () => {
    setError(null);
    return copyWithFeedback(
      request,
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
    <div className="overlay above" role="presentation" data-own-escape="">
      <section className="dialog wizard move-cards" role="dialog" aria-modal="true" aria-labelledby="translate-title">
        <h2 id="translate-title">{t("translate.title")}</h2>
        <div className="dialog-body wizard-body">
              <h3>{t("translate.language")}</h3>
              <LanguageMenu
                value={target?.code ?? null}
                label={t("translate.language")}
                disabled={busy}
                onChange={(code, name) => setTarget({ code, name })}
              />
              <p className="muted small">{t("translate.what")}</p>
              <p className="small">
                <span className="folder-badge">{t("translate.tag")}</span>{" "}
                {target ? t("translate.sets_language", { language: target.name }) : t("translate.sets_language_any")}
              </p>
              <h3>{t("translate.agent")}</h3>
              <AgentPicker
                agents={agents}
                slow={slow}
                choice={agent}
                onChoose={setAgent}
                disabled={busy}
                name="translate-agent"
                manual={
                  <div className="manual">
                    <p className="small">{t("translate.manual_intro")}</p>
                    <textarea className="manual-request" readOnly rows={12} aria-label={t("manual.request")} value={request ?? ""} onFocus={(e) => e.currentTarget.select()} />
                    <div className="row start">
                      <button type="button" onClick={() => void copy()} disabled={request === null}>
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
            <button type="button" className="primary" onClick={() => void open()} disabled={busy || !agent || !target}>
              {t("cards.open")}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
