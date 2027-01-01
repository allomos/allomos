// The prompt library (task A03-donkey561; renamed from "AI Skills" in A03-cape056):
// a button in the top bar opens the list published at prompts/index.json. A row shows that
// prompt's full text. Open types it into the chosen agent in the open project; Manual shows
// it to copy. The list is data: this file names no prompt.

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useI18n } from "./i18n";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";
import type { Opened } from "./types";
import { ForYouButton } from "./ForYouWindow";
import { NewTaskDialog } from "./NewTaskDialog";
import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { MANUAL, primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import { copyWithFeedback, COPIED_MS } from "./manualFlow";
import { textFor } from "./skillsFlow";
import type { Skill, SkillsRead } from "./skillsFlow";
import { isProblem } from "./types";

// The Create a new task… dialog's request needs the taskbag path, the run-mode paragraph and the
// explanation of the modes (Task-A03-puppy689), so it picks up those three as well.
type SkillsMessenger =
  Pick<
    AgentMessenger,
    | "skillsList"
    | "proceedWithAgent"
    | "proceedManualRequest"
    | "proceedTaskbag"
    | "proceedRunMode"
    | "runModesText"
    | "findAgents"
    | "agentAccounts"
  > &
  Pick<WorkspaceMessenger, "copyText">;

/** The top bar's New task button (Task-A03-galaxy002), the Prompt library button, and For You,
 * and the dialogs they open. */
export function TopActions({
  messenger,
  opened,
  onNotice,
}: {
  messenger: SkillsMessenger & Parameters<typeof ForYouButton>[0]["messenger"];
  opened: Opened;
  /** Shows what the New task dialog did, in the window's notices. */
  onNotice?: (message: ReactNode) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  /** The Create a new task… dialog is open (Task-A03-galaxy002). */
  const [creating, setCreating] = useState(false);
  return (
    <>
      <button type="button" className="skills-button new-task-button" onClick={() => setCreating(true)}>
        {t("create.new_task")}
      </button>
      <button type="button" className="skills-button" aria-pressed={open} onClick={() => setOpen(true)}>
        {t("skills.button")}
      </button>
      <ForYouButton messenger={messenger} opened={opened} />
      {open && <SkillsDialog messenger={messenger} root={opened.root} onClose={() => setOpen(false)} />}
      {creating && (
        <NewTaskDialog
          messenger={messenger}
          root={opened.root}
          taskbag={opened.loaded.taskbag?.project.name ?? ""}
          onClose={(message) => {
            setCreating(false);
            if (message) onNotice?.(message);
          }}
        />
      )}
    </>
  );
}

export function SkillsDialog({
  messenger,
  root,
  onClose,
}: {
  messenger: SkillsMessenger;
  root: string;
  onClose: () => void;
}) {
  const { t, problem, language } = useI18n();
  const [list, setList] = useState<SkillsRead | null>(null);
  const [skill, setSkill] = useState<Skill | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { agents, slow, choice: agent, setChoice: setAgent, tool } = useAgents(messenger);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const manual = primaryDoes(agent) === "done";
  const showManual = showsManualCopy(agent);
  const [request, setRequest] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  const prompt = skill ? textFor(skill.prompt, language) : "";

  const load = () => {
    setError(null);
    messenger.skillsList().then(setList, (e) => fail(e));
  };
  useEffect(load, [messenger]);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  useEffect(() => {
    if (!showManual || !prompt) {
      setRequest(null);
      return;
    }
    let live = true;
    setRequest(null);
    messenger.proceedManualRequest(prompt).then(
      (text) => live && setRequest(text),
      () => live && setRequest(prompt),
    );
    return () => {
      live = false;
    };
  }, [messenger, showManual, prompt]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));

  const openAgent = async () => {
    if (!agent || agent === MANUAL || !prompt) return;
    setBusy(true);
    setError(null);
    try {
      await messenger.proceedWithAgent(agent, root, prompt, false);
      const name = t(AGENT_KEY[agent]);
      const way = requestWay(tool);
      const key = way === "typed" ? "skills.opened" : (`skills.opened_${way}` as const);
      setNotice(t(key, { agent: name, keys: PASTE_KEYS }));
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

  const title = skill ? textFor(skill.title, language) : t("skills.title");
  return (
    <div className="overlay above" role="presentation" data-own-escape="">
      <section className="dialog wizard" role="dialog" aria-modal="true" aria-labelledby="skills-title">
        <h2 id="skills-title">{notice ? t("skills.title") : title}</h2>
        {notice ? (
          <p>{notice}</p>
        ) : (
          <p className="muted small">{skill ? t("skills.read_only") : t("skills.intro")}</p>
        )}
        {/* The notice view has no body: an empty .dialog-body would draw its two border lines. */}
        {!notice && (
        <div className="dialog-body wizard-body">
          {skill ? (
            <>
              <pre className="skills-prompt">{prompt}</pre>
              <h3>{t("skills.agent")}</h3>
              <AgentPicker
                agents={agents}
                slow={slow}
                choice={agent}
                onChoose={setAgent}
                disabled={busy}
                name="skills-agent"
                manual={
                  <div className="manual">
                    <p className="small">{t("skills.manual_intro")}</p>
                    <textarea className="manual-request" readOnly rows={8} aria-label={t("manual.request")} value={request ?? ""} onFocus={(e) => e.currentTarget.select()} />
                    <div className="row start">
                      <button type="button" onClick={() => void copy()} disabled={request === null}>
                        {t("manual.copy")}
                      </button>
                      <span className="muted small" role="status">{copied ? t("manual.copied") : ""}</span>
                    </div>
                  </div>
                }
              />
            </>
          ) : (
            <>
              {list?.skills ? (
                <div className="skills-list">
                  {list.skills.map((item) => (
                    <button type="button" className="skills-row" key={item.id} onClick={() => setSkill(item)}>
                      <strong>{textFor(item.title, language)}</strong>
                      <span>{textFor(item.summary, language)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                list && <p>{t("skills.unavailable")}</p>
              )}
              <p className="muted small">
                {list?.updated ? t("skills.updated", { date: list.updated }) : ""}{" "}
                <button type="button" className="link" onClick={load}>{t("skills.refresh")}</button>
              </p>
            </>
          )}
        </div>
        )}
        {error && <p className="banner error">{error}</p>}
        <div className="row">
          {skill && !notice && (
            <button type="button" className="link skills-back" onClick={() => setSkill(null)} disabled={busy}>{t("skills.back")}</button>
          )}
          <button type="button" onClick={onClose} disabled={busy}>{notice || !skill ? t("skills.close") : t("wizard.cancel")}</button>
          {skill && !notice && (manual ? (
            <button type="button" className="primary" onClick={onClose} disabled={busy}>{t("manual.done")}</button>
          ) : (
            <button type="button" className="primary" onClick={() => void openAgent()} disabled={busy || !agent || !prompt}>{t("cards.open")}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
