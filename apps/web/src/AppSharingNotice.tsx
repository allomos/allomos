import { useEffect, useState } from "react";
import { groupAppChanges } from "./appSharingFlow";
import { fieldName } from "./historyFlow";
import { useI18n } from "./i18n";
import { AgentPicker, AGENT_KEY, PASTE_KEYS, useAgents } from "./AgentPicker";
import { MANUAL, primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";

type SharingMessenger = Pick<WorkspaceMessenger, "appChanges" | "shareAppChanges" | "shareAppChangesRequest" | "copyText"> &
  Pick<AgentMessenger, "findAgents" | "agentAccounts">;
import type { Opened } from "./types";
import { isProblem } from "./types";

/** The summary follows the same taskbag reload as the task list; opening an agent never
 * clears it. Only the agent's explicit shared event does. */
export function AppSharingNotice({ messenger, opened }: { messenger: SharingMessenger; opened: Opened }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const [app, setApp] = useState(opened.app_changes);
  useEffect(() => {
    let live = true;
    // An in-place task edit advances its stamp without a full taskbag reload. Read just the
    // sharing summary in the background as well, so the very first edit shows the notice.
    void messenger.appChanges(opened.root).then((next) => { if (live) setApp(next); }).catch(() => {});
    return () => { live = false; };
  }, [messenger, opened]);
  const group = groupAppChanges(app, opened.loaded.taskbag);
  if (!group) return null;
  return <><section className="banner update app-sharing" aria-label={t("sharing.count", { count: group.count })}>
    <div className="app-sharing-body">
      <details>
        <summary>{t("sharing.count", { count: group.count })}</summary>
        <div className="app-sharing-group">
          <div className="app-sharing-group-title">{t("sharing.group_app", { count: group.count })}</div>
          <ul>{group.items.map((item) => <li key={item.key}>
            <span className="app-sharing-target">
              {item.id ? [item.id, item.title].filter(Boolean).join(" · ") : t("sharing.project")}
            </span>
            {item.fields.length > 0 && <> · {item.fields.map((f) => fieldName(f, t)).join(", ")}</>}
            {item.count > 1 && <> · {t("sharing.item_count", { count: item.count })}</>}
            {" · "}
            <time dateTime={item.latestAt}>{new Date(item.latestAt).toLocaleString()}</time>
          </li>)}</ul>
        </div>
      </details>
      <p className="app-sharing-reason">{t("sharing.reason")}</p>
    </div>
    <button type="button" onClick={() => setAsking(true)}>{t("sharing.ask")}</button>
  </section>
    {asking && <SharingDialog messenger={messenger} root={opened.root} onClose={() => setAsking(false)} />}
  </>;
}

function SharingDialog({ messenger, root, onClose }: { messenger: SharingMessenger; root: string; onClose: () => void }) {
  const { t, problem, language } = useI18n();
  const { agents, slow, choice, setChoice, tool } = useAgents(messenger);
  const [busy, setBusy] = useState(false);
  /** Manual (Task-A03-flood547): the request shown under its choice, asked when it is chosen. */
  const manual = primaryDoes(choice) === "done";
  const showManual = showsManualCopy(choice);
  const [request, setRequest] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) { e.stopPropagation(); onClose(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [busy, onClose]);
  useEffect(() => {
    if (!showManual) {
      setRequest(null);
      return;
    }
    let live = true;
    setRequest(null);
    messenger.shareAppChangesRequest(root, language).then(
      (text) => live && setRequest(text),
      (e) => live && fail(e),
    );
    return () => {
      live = false;
    };
  }, [messenger, showManual, root, language]);
  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));
  const open = async () => {
    // Manual is never opened (its button is Done); the check also leaves `choice` a real id below.
    if (!choice || choice === MANUAL) return;
    setBusy(true); setError(null);
    try {
      await messenger.shareAppChanges(choice, root, language);
      const way = requestWay(tool);
      setMessage(t(way === "typed" ? "sharing.asked" : way === "paste" ? "sharing.asked_paste" : "sharing.asked_sent", { agent: t(AGENT_KEY[choice]), keys: PASTE_KEYS }));
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  return <div className="overlay" role="presentation"><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="sharing-title">
    <h2 id="sharing-title">{t("sharing.ask")}</h2>
    <p>{t("sharing.explain")}</p>
    {error && <p role="alert">{error}</p>}
    {message ? <p role="status">{message}</p> : <AgentPicker agents={agents} slow={slow} choice={choice} onChoose={setChoice} disabled={busy} name="sharing-agent" manual={<div className="manual">
      <textarea className="manual-request" aria-label={t("sharing.request")} readOnly value={request ?? ""} />
      <button type="button" disabled={request === null} onClick={() => { void messenger.copyText(request ?? "").then(() => setCopied(true)).catch(fail); }}>{t(copied ? "manual.copied" : "manual.copy")}</button>
    </div>} />}
    <div className="actions">
      {!message && <button type="button" onClick={onClose} disabled={busy}>{t("wizard.cancel")}</button>}
      {message || manual ? (
        <button type="button" className="primary" onClick={onClose} disabled={busy}>{t("manual.done")}</button>
      ) : (
        <button type="button" className="primary" onClick={() => void open()} disabled={busy || !choice}>{t("cards.open")}</button>
      )}
    </div>
  </section></div>;
}
