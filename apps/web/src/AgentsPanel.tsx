// "Connect with the agents" (Task-A05-03; before it, Task-A03-03 and Task-A05-02 were two
// panels): lists the AI agents on this computer, lets the person pick one (owner, 2026-10-12) and
// the project folder, then opens it with the request typed in: add Allomos's instructions, and
// nothing else (finding existing tasks and out-of-date files is Update the Taskbag…, Task-A03-radish933).
// Allomos never sends a request; the person does. **Manual** (Task-A05-06), offered
// even when no known agent is found, shows the same request with Copy, for any other AI. The
// agent choice is the shared picker (`AgentPicker`, Task-A05-07), which other features use too.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "./i18n";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";
import { isProblem } from "./types";
import type { InstructionFiles } from "./types";
import { updateNotice } from "./versionFlow";
import { COPIED_MS, MANUAL, MANUAL_LOOK_MS, connectActions, copyWithFeedback, manualWritten } from "./manualFlow";
import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { requestWay, showsManualCopy } from "./agentPickerFlow";
import { agentOpened } from "./ProgressDialog";
import { saveOpened } from "./updateTaskbagFlow";
import type { Seen } from "./manualFlow";

/** What happened when the panel closes. */
export interface ConnectResult {
  /** The message to show, or null. */
  message: string | null;
  /** Agents were asked, or the files were written: which instruction files the project folder
   * had just before, so the window can say when a new one appears (the restart notice). */
  watch?: { project: string; before: InstructionFiles };
}

export function AgentsPanel({
  messenger,
  project: startProject,
  taskbag,
  projectFixed,
  actionsIn,
  onProjectChange,
  onDone,
}: {
  messenger: AgentMessenger & Pick<WorkspaceMessenger, "pickFolder" | "copyText">;
  project: string;
  taskbag: string;
  /** The project folder was just chosen (the wizard's step 3): shown, without Change…. */
  projectFixed?: boolean;
  /** Where the buttons go: the wizard's bottom row, where Next is on the other steps. */
  actionsIn?: HTMLElement | null;
  /** Records a project folder the person chose with Change… (the open-folder flow). */
  onProjectChange?: (folder: string) => Promise<void>;
  /** Closes the panel. */
  onDone: (result: ConnectResult) => void;
}) {
  const { t, rich, problem, language } = useI18n();
  const { agents, slow, choice, setChoice } = useAgents(messenger);
  const [project, setProject] = useState(startProject);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Something is out of date with this Allomos (Task-A01-25), so Allomos offers no "write the
   * files for me" (owner, 2026-10-12: the agent updates them). The request is the same connect
   * request; the notice itself is Update the Taskbag…'s (Task-A03-radish933). */
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let live = true;
    messenger
      .versionCheck(taskbag)
      .then((c) => {
        if (!live) return;
        const notice = updateNotice(c);
        setUpdating(notice !== null);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [messenger, taskbag]);

  // One agent (owner, 2026-10-12).
  const chosen = choice && choice !== MANUAL ? [choice] : [];
  const showManual = showsManualCopy(choice);
  const buttons = connectActions(agents === null ? null : choice, agents?.length ?? 0, updating);

  // Manual: the request (the same automatic sending types in), what the project looked like when
  // it was shown, and what the AI has written since.
  const [request, setRequest] = useState<string | null>(null);
  const [before, setBefore] = useState<Seen | null>(null);
  const [written, setWritten] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  useEffect(() => {
    if (!showManual) return;
    let live = true;
    setRequest(null);
    setCopied(false);
    void (async () => {
      try {
        const [text, seen] = await Promise.all([messenger.manualRequest(project, taskbag, language), seenNow()]);
        if (!live) return;
        setRequest(text);
        setBefore(seen);
        setWritten([]);
      } catch (e) {
        if (live) fail(e);
      }
    })();
    return () => {
      live = false;
    };
    // `seenNow` and `fail` read the same props; ask again only when the request would change.
  }, [messenger, showManual, project, taskbag, language, updating]);

  // Watch for what the automatic path watches for: a new instruction file, or one that now tells
  // about Allomos. Done stays available either way (Task-A05-06).
  useEffect(() => {
    if (!showManual || !before) return;
    let live = true;
    const look = async () => {
      const now = await seenNow().catch(() => null);
      if (live && now) setWritten(manualWritten(before, now));
    };
    const timer = window.setInterval(() => void look(), MANUAL_LOOK_MS);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [messenger, showManual, before, project, taskbag]);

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

  const doneManual = () =>
    onDone({
      message: written.length > 0 ? t("manual.finished", { files: written.join(", ") }) : t("manual.pending"),
      watch: before ? { project, before: before.files } : undefined,
    });

  const changeProject = async () => {
    const path = await messenger.pickFolder(t("agents.project"));
    if (!path) return;
    try {
      await onProjectChange?.(path);
      setProject(path);
    } catch (e) {
      fail(e);
    }
  };

  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));

  /** The project's instruction files and which mention Allomos (for Manual). */
  const seenNow = async (): Promise<Seen> => {
    const [files, setup] = await Promise.all([messenger.instructionFiles(project), messenger.projectSetup(taskbag)]);
    return { files, agents: setup.agents };
  };

  /** Which instruction files the project folder has now; when unknown, assume both, so no notice. */
  const filesNow = () =>
    messenger.instructionFiles(project).catch((): InstructionFiles => ({ agents_md: true, claude_md: true }));

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const before = await filesNow();
      await messenger.connectAgents(chosen, project, taskbag, language);
      agentOpened(taskbag, "connect");
      // The agent used last, for Update the taskbag… (Task-A03-27).
      if (chosen[0]) saveOpened(taskbag, chosen[0]);
      onDone({
        // One agent (owner, 2026-10-12); a terminal that takes the request from the clipboard is told so.
        // Antigravity's agy takes the request on its command line and sends it at once (2026-11-09).
        message: (() => {
          const way = requestWay((agents ?? []).find((x) => x.id === chosen[0]));
          const agent = t(AGENT_KEY[chosen[0]]);
          return way === "typed"
            ? t("connect.asked", { agent })
            : t(`connect.asked_${way}`, { agent, keys: PASTE_KEYS });
        })(),
        watch: { project, before },
      });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const write = async () => {
    setBusy(true);
    setError(null);
    try {
      const before = await filesNow();
      const files = await messenger.writeAgentFiles(project, taskbag);
      onDone({
        message: files.length > 0 ? t("agents.written", { files: files.join(", ") }) : null,
        watch: { project, before },
      });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  // Not now on the left, the main button on the right, as Cancel and Next on the wizard's other steps.
  const actions = (
    <>
      <button type="button" onClick={() => onDone({ message: null })} disabled={busy}>
        {t("agents.later")}
      </button>
      {buttons.write && (
        <button type="button" onClick={() => void write()} disabled={busy}>
          {t("agents.write")}
        </button>
      )}
      {buttons.primary === "connect" && (
        <button type="button" className="primary" onClick={() => void ask()} disabled={busy || chosen.length === 0}>
          {t("agents.ask")}
        </button>
      )}
      {buttons.primary === "done" && (
        <button type="button" className="primary" onClick={doneManual} disabled={busy}>
          {t("manual.done")}
        </button>
      )}
    </>
  );

  return (
    <section className="card agents">
      <h2>{t("connect.title")}</h2>
      <p>{t("connect.body")}</p>
      <div className="row project-row">
        <span>{rich("project.line", { path: <code>{project}</code> })}</span>
        {!projectFixed && (
          <button type="button" className="link" onClick={() => void changeProject()} disabled={busy}>
            {t("agents.change")}
          </button>
        )}
      </div>
      <p className="muted">{t("agents.taskbag", { path: taskbag })}</p>
      {agents !== null && agents.length === 0 && <p>{t(updating ? "update.no_agent" : "agents.none")}</p>}
      <AgentPicker
        agents={agents}
        slow={slow}
        choice={choice}
        onChoose={setChoice}
        disabled={busy}
        name="connect-agent"
        manual={
          <div className="manual">
            <p className="small">{rich("manual.intro", { path: <code>{project}</code> })}</p>
            <textarea
              className="manual-request"
              readOnly
              rows={8}
              aria-label={t("manual.request")}
              value={request ?? ""}
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="row start">
              <button type="button" onClick={() => void copy()} disabled={busy || request === null}>
                {t("manual.copy")}
              </button>
              <span className="muted small" role="status">
                {copied ? t("manual.copied") : ""}
              </span>
            </div>
            <p className="small" role="status">
              {written.length > 0 ? t("manual.seen", { files: written.join(", ") }) : t("manual.waiting")}
            </p>
          </div>
        }
      />
      {error && <p className="banner error">{error}</p>}
      {actionsIn ? createPortal(actions, actionsIn) : <div className="row actions">{actions}</div>}
    </section>
  );
}
