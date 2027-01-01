// Work on it… (Task-A03-galley051, approver 2026-11-03): from a row no session holds, hand the task to
// an AI agent. The dialog has the frame of Update the taskbag… (`MoveCardsDialog`): what Allomos
// found (the task and its state), Edit the request…, what proceeding does, the shared agent
// picker, then Cancel and Open. Open opens the agent in the project folder with the request typed
// in and sends nothing; choosing Manual shows the request to copy right under it and turns the
// button into Done (Task-A03-flood547), so no second step. A blocked or waiting task cannot
// start now, so its request asks the agent to tell the person why and ask what to do. The edited
// request is kept for this dialog only.
// Take over… (Task-A01-voyage603) opens the same dialog from a lost task's row: it says who holds
// the task, how long it has been silent and the working branch to go on on, and its request asks
// the new session to claim it (the takeover) and leave the former session's worktree alone.
// From the task pane it opens for any held task (Task-A01-rocket260, decision 0022 § 6): when the
// holder is not lost, the dialog warns that its session may still be at work, its confirm button
// says so, and the request claims with --take.
// Saving what the former worktree has not pushed (Task-A01-flag101, approver 2026-11-12): when that
// worktree is on this computer the dialog lists its files not committed and commits not pushed, and
// a box (checked by default) adds a step to the request: commit them as WIP and push the working
// branch first. For a holder that is not lost the dialog first asks how to take over: preparing a
// handoff with the holding session (recommended, the default; it opens Prepare a handoff…) or
// forcing the takeover, with a red warning and a red confirm button.
// Run mode (Task-A03-elixir571, approver 2026-11-30): the dialog offers quiet or normal, as the
// monitor's and the build dialogs do (normal first: what Work on it… did before). Quiet adds the
// monitor's own paragraph to the request (the desktop command `proceed_run_mode`) and opens the
// terminal agent with the monitor's quiet permission parameters; a stopped task (blocked, waiting)
// keeps its request that asks the person first, so no mode is offered there.
// The instruction file (Task-A03-iron206): when the dialog opens for a task that can start now, the
// app writes the task's instruction file under the taskbag before the claim (the desktop command
// `proceed_brief`, the store's `runfile::prepare`) and the request names its path directly —
// `alm claim` completes the same file when the task is claimed. A blocked or waiting task writes no
// file: its request asks the person first.

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n, useTaskT } from "./i18n";
import type { AgentMessenger, MonitorMessenger, WorkspaceMessenger } from "./messengerPorts";

type ProceedMessenger = Pick<
  AgentMessenger,
  "proceedTaskbag" | "proceedBrief" | "proceedWithAgent" | "proceedRunMode" | "focusLaunchedTerminal" | "proceedManualRequest" | "formerWorktree" | "runModesText" | "findAgents" | "agentAccounts"
> &
  Pick<MonitorMessenger, "monitorUntrustedDirs" | "openTrustTerminal"> &
  Pick<WorkspaceMessenger, "copyText">;
import type { SessionTab } from "./monitorFlow";
import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { MANUAL, primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import { copyWithFeedback } from "./manualFlow";
import { canTakeOver, edited, hasUnpushed, proceedRequest, stopped, takeOverRequest, withRunMode, writesBrief } from "./proceedFlow";
import { TrustNotice } from "./TrustNotice";
import { Markdown } from "./Markdown";
import type { FormerWorktree } from "./proceedFlow";
import { agoText, clockText, doingText, heldFact } from "./heartbeatFlow";
import { isBlocked } from "./stopFlow";
import { isProblem } from "./types";
import type { Task } from "./types";

/** How long "Copied" shows beside Copy (approver, 2026-11-03: about four seconds). */
const COPIED_MS = 4000;

export function ProceedDialog({
  messenger,
  root,
  task,
  lostAfter,
  interval,
  lastChange,
  working,
  onHandOver,
  onOpenTask,
  onClose,
}: {
  messenger: ProceedMessenger;
  /** The open taskbag. */
  root: string;
  task: Task;
  /** The project's lost limit, in minutes (Task-A01-kernel761). */
  lostAfter: number;
  /** The project's heartbeat interval, in minutes: how long a holder may take to learn of a takeover. */
  interval: number;
  /** When the task last changed (UTC), for a holder that never beat. */
  lastChange?: string;
  /** The task's working branch, from the history; null when none is recorded. */
  working: string | null;
  /** Prepare a handoff… instead of taking over (Task-A01-flag101): this dialog closes and that one opens. */
  onHandOver?: () => void;
  onOpenTask: (id: string) => void;
  /** The dialog closes; `message` says what happened (null: Cancel or Done). */
  onClose: (message: ReactNode) => void;
}) {
  const { t, rich, problem, language } = useI18n();
  // Take over… (Task-A01-voyage603): a held task, lost or not, worked out when the dialog opens.
  const [now] = useState(() => new Date());
  const [fact] = useState(() => (canTakeOver(task) ? heldFact(task, lostAfter, now, lastChange) : null));
  const takeOver = fact !== null;
  /** Taking over a holder that is not lost (Task-A01-rocket260): its session may still be at work. */
  const held = takeOver && !fact.lost;
  const ask = !takeOver && stopped(task);
  /** How to take over a holder that is not lost (Task-A01-flag101): ask it for a handoff first (the default) or force it. */
  const [way, setWay] = useState<"handover" | "force">("handover");
  const force = held && way === "force";
  /** The simple form: a held task whose session is asked for a handoff first. */
  const simple = held && !force && !!onHandOver;
  /** The tab belongs to this launch, independently of which session the task records later. */
function TerminalLaunchNotice({ messenger, tab, children }: { messenger: Pick<AgentMessenger, "focusLaunchedTerminal">; tab: SessionTab; children: ReactNode }) {
  const { t } = useI18n();
  const [unavailable, setUnavailable] = useState(false);

  const open = async () => {
    const focused = await messenger.focusLaunchedTerminal(tab).catch(() => false);
    setUnavailable(!focused);
  };

  return (
    <>
      {children}{" "}
      <button type="button" onClick={() => void open()}>{t("proceed.open_terminal")}</button>
      {unavailable && <span className="banner-line" role="alert">{t("proceed.terminal_unavailable")}</span>}
    </>
  );
}

/** The former worktree on this computer (undefined while it is read, null when it is not here). */
  const [former, setFormer] = useState<FormerWorktree | null | undefined>(takeOver && working ? undefined : null);
  useEffect(() => {
    if (!takeOver || !working) return;
    let live = true;
    messenger.formerWorktree(root, task.session?.folder ?? null, working).then(
      (w) => live && setFormer(w),
      () => live && setFormer(null),
    );
    return () => {
      live = false;
    };
  }, [messenger, root, takeOver, working, task.session?.folder]);
  /** Commit and push the former worktree's changes first (checked by default, approver 2026-11-12). */
  const [save, setSave] = useState(true);
  const saving = save && !!former && hasUnpushed(former) ? former : null;
  const { agents, slow, choice: agent, setChoice: setAgent, tool } = useAgents(messenger);
  /** The run mode (Task-A03-elixir571): normal keeps the existing behavior, quiet starts the
   * session as automatic monitoring's quiet mode does. Normal first: the Work on it… default. */
  const [quiet, setQuiet] = useState(false);
  /** Quiet mode's paragraph, the monitor's own wording (`proceed_run_mode`): undefined while it is
   * read (Open waits), "" when it failed (the request works as it did before). */
  const [modeText, setModeText] = useState<string | null | undefined>(undefined);
  /** What each mode means, as the monitor's and the build dialogs show it. */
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
    messenger
      .proceedRunMode(task.id, agent ?? "claude_cli", language)
      .then((text) => live && setModeText(text))
      .catch(() => live && setModeText(""));
    return () => {
      live = false;
    };
  }, [messenger, quiet, task.id, agent, language]);
  /** The taskbag as the agent passes it to `--taskbag`; null while it is read. */
  const [taskbag, setTaskbag] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    messenger.proceedTaskbag(root).then(
      (arg) => live && setTaskbag(arg),
      () => live && setTaskbag(root),
    );
    return () => {
      live = false;
    };
  }, [messenger, root]);
  /** The task's instruction file (Task-A03-iron206): the path the app wrote under the taskbag
   * before the claim — the request names it directly. undefined while it is read; null when the
   * request falls back to the file `alm claim` prints (a blocked or waiting task writes no file,
   * or writing the path failed). */
  const [brief, setBrief] = useState<string | null | undefined>(writesBrief(ask) ? undefined : null);
  useEffect(() => {
    if (!writesBrief(ask)) return;
    let live = true;
    messenger.proceedBrief(root, task.id).then(
      (path) => live && setBrief(path),
      () => live && setBrief(null),
    );
    return () => {
      live = false;
    };
  }, [messenger, root, task.id, ask]);
  const plain =
    taskbag === null || brief === undefined
      ? null
      : takeOver
        ? takeOverRequest(task, taskbag, language, { lostAfter: held ? null : fact.lostAfter, working, save: saving }, brief)
        : proceedRequest(task, taskbag, language, brief);
  /** The quiet paragraph, from the monitor's own wording (`proceed_run_mode`); "" once it failed
   * to load, so the request still works, as before. A stopped task's request asks the person
   * first, so no mode is added to it (the picker is not shown for it either). */
  const quietParagraph = quiet && !ask && modeText !== undefined ? modeText : null;
  /** The request Allomos would type in now: the run mode's paragraph sits after its opening line. */
  const original = plain === null ? null : withRunMode(plain, quietParagraph);
  /** The person's own request, for this dialog only (null: Allomos's); the mode resets it. */
  const [mine, setMine] = useState<string | null>(null);
  const request = mine ?? original;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Manual (Task-A03-flood547): the request shown under its choice, asked again whenever what it
   * holds changes — the save box, an edited request — so it keeps up with the dialog. */
  const manual = primaryDoes(agent) === "done";
  const showManual = showsManualCopy(agent);
  const requestReady = !quiet || ask || modeText !== undefined;
  const [manualText, setManualText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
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
      const tab = await messenger.proceedWithAgent(agent, root, request, quiet);
      const name = t(AGENT_KEY[agent]);
      const way = requestWay(agents?.find((a) => a.id === agent) ?? tool);
      const prefix = takeOver ? "takeover.asked" : ask ? "proceed.asked_stopped" : "proceed.asked";
      const key = way === "typed" ? prefix : (`${prefix}_${way}` as const);
      const taskName = (
        <button type="button" className="link proceed-task-link" onClick={() => onOpenTask(task.id)}>
          {task.id} {task.title}
        </button>
      );
      const message = rich(key, { agent: name, keys: PASTE_KEYS, id: agent === "claude_cli" || agent === "claude_magpie_cli" ? taskName : task.id });
      onClose(tab ? (
        <TerminalLaunchNotice key={`${tab.window}:${tab.tty}`} messenger={messenger} tab={tab}>
          {message}
        </TerminalLaunchNotice>
      ) : message);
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

  const taskT = useTaskT();
  const stateWord = <span className={`state-word tint s-${task.state}-text`}>{taskT(`state.${task.state}`)}</span>;
  const named = <strong>{task.id}</strong>;
  const silence =
    fact &&
    (!fact.monitored
      ? t("takeover.manual_session")
      : fact.minutes !== null
        ? t("takeover.silent_for", { ago: agoText(fact.minutes, t) })
        : t("takeover.never_beat"));
  const found = held
    ? rich("takeover.found_held", {
        id: named,
        title: task.title,
        state: stateWord,
        holder: <strong>{task.holder}</strong>,
        ago: fact.busyUntil ? t("takeover.ago_busy", { ago: silence!, busy: t("heartbeat.busy", { time: clockText(fact.busyUntil, now) }) }) : silence!,
      })
    : takeOver
    ? rich("takeover.found", {
        id: named,
        title: task.title,
        holder: <strong>{task.holder}</strong>,
        ago: silence!,
      })
    : isBlocked(task)
      ? rich("proceed.found_blocked", { id: named, title: task.title, state: stateWord, by: (task.open_blockers ?? []).join(", ") })
      : task.state === "waiting"
        ? rich("proceed.found_waiting", { id: named, title: task.title, state: stateWord, on: task.waiting_on ?? "" })
        : rich("proceed.found", { id: named, title: task.title, state: stateWord });

  return (
    <div className="overlay" role="presentation">
      <section className="dialog wizard move-cards proceed" role="dialog" aria-modal="true" aria-labelledby="proceed-title">
        <h2 id="proceed-title">{t(held ? "takeover.title_held" : takeOver ? "takeover.title" : ask ? "proceed.title_ask" : "proceed.title")}</h2>
        <div className="dialog-body wizard-body">
              <p>{found}</p>
              {held && fact.doing && <p className="takeover-doing">{doingText(fact, now, t)}</p>}
              {held && onHandOver && (
                <fieldset className="takeover-way">
                  <legend>{t("takeover.how")}</legend>
                  <label>
                    <input type="radio" name="takeover-way" checked={way === "handover"} onChange={() => setWay("handover")} disabled={busy} />
                    <span>
                      {t("takeover.way_handover")}
                      <span className="muted small block">{t("takeover.way_handover_note")}</span>
                    </span>
                  </label>
                  <label>
                    <input type="radio" name="takeover-way" checked={way === "force"} onChange={() => setWay("force")} disabled={busy} />
                    <span>{t("takeover.way_force")}</span>
                  </label>
                </fieldset>
              )}
              {held && (force || !onHandOver) && <p className="banner error small">{t("takeover.force_warning", { minutes: interval })}</p>}
              {!simple && (
                <>
                  <p className="request-line">
                    <button type="button" onClick={() => setEditing(true)} disabled={request === null || busy}>
                      {t("proceed.edit_request")}
                    </button>
                    {mine !== null && <span className="muted small">{t("proceed.edited")}</span>}
                  </p>
                  {takeOver && (
                    <p className="takeover-branch">
                      {working ? rich("takeover.branch", { branch: <code>{working}</code> }) : t("takeover.branch_unknown")}
                    </p>
                  )}
                  {takeOver && !held && fact.doing && <p className="takeover-doing">{doingText(fact, now, t)}</p>}
                  {takeOver && former === undefined && <p className="muted small">{t("takeover.changes_looking")}</p>}
                  {takeOver && former && <FormerChanges former={former} />}
                  {takeOver && former && hasUnpushed(former) && (
                    <div className="takeover-save">
                      <label>
                        <input type="checkbox" checked={save} onChange={(e) => setSave(e.currentTarget.checked)} disabled={busy} />
                        <span>{t("takeover.save")}</span>
                      </label>
                      <p className="muted small">{t("takeover.save_note")}</p>
                      {held && <p className="error-text small">{t("takeover.save_held_warning")}</p>}
                      {save && <p className="small">{t("takeover.save_added")}</p>}
                    </div>
                  )}
                  {takeOver && former === null && (
                    <p className="banner update small">
                      {t("takeover.worktree")} {working ? t("takeover.elsewhere") : ""}
                    </p>
                  )}
                  {!takeOver && task.state === "backlog" && <p className="banner update small">{t("proceed.backlog")}</p>}
                  <p>
                    {t(held ? "takeover.does_held" : takeOver ? "takeover.does" : isBlocked(task) ? "proceed.does_blocked" : task.state === "waiting" ? "proceed.does_waiting" : "proceed.does")}
                  </p>
                  <p className="muted small">{t("proceed.how")}</p>
                  <AgentPicker
                    agents={agents}
                    slow={slow}
                    choice={agent}
                    onChoose={setAgent}
                    disabled={busy}
                    name="proceed-agent"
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
                  {/* Claude's permanent trust (Task-A03-coach646): the folders the chosen Claude
                      agent has not permanently trusted, each with a button to open a terminal there. */}
                  <TrustNotice messenger={messenger} root={root} agents={agent && agent !== MANUAL ? [agent] : []} />
                  {!ask && (
                    <>
                      <h3>{t("monitor.mode")}</h3>
                      <ul className="agent-list">
                        {([false, true] as const).map((q) => (
                          <li key={String(q)}>
                            <label>
                              <input
                                type="radio"
                                name="proceed-mode"
                                checked={quiet === q}
                                onChange={() => {
                                  setQuiet(q);
                                  // The request Allomos writes changes with the mode; the person's
                                  // own text stays as they left it.
                                  setMine(null);
                                }}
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
                    </>
                  )}
                </>
              )}
        </div>

        {error && <p className="banner error">{error}</p>}

        <div className="row">
              <button type="button" onClick={() => onClose(null)} disabled={busy}>
                {t("wizard.cancel")}
              </button>
              {simple ? (
                <button type="button" className="primary" onClick={() => onHandOver?.()}>
                  {t("handover.button")}
                </button>
              ) : manual ? (
                <button type="button" className="primary" onClick={() => onClose(null)} disabled={busy}>
                  {t("manual.done")}
                </button>
              ) : (
                <button
                  type="button"
                  className={held ? "primary danger" : "primary"}
                  onClick={() => void open()}
                  disabled={busy || !agent || request === null || (quiet && !ask && modeText === undefined)}
                >
                  {t(held ? "takeover.confirm_force" : "cards.open")}
                </button>
              )}
        </div>

        {editing &&
          original !== null &&
          createPortal(
            <EditRequest
              id={task.id}
              text={request ?? original}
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

/** The former worktree's changes not pushed (Task-A01-flag101): in a box of its own, titled, with
 * where the worktree is; it scrolls inside when long, so the dialog keeps its height. */
function FormerChanges({ former }: { former: FormerWorktree }) {
  const { t } = useI18n();
  return (
    <section className="former-changes" aria-labelledby="former-changes-title">
      <h3 id="former-changes-title">{t("takeover.changes_title")}</h3>
      <p className="muted small">{t("takeover.changes_where", { path: former.path })}</p>
      {!hasUnpushed(former) ? (
        <p className="small">{t("takeover.changes_none")}</p>
      ) : (
        <div className="former-list">
          {former.files.length > 0 && (
            <>
              <p className="small">{t("takeover.changes_files", { count: former.files.length })}</p>
              <ul>
                {former.files.map((f) => (
                  <li key={f.path}>
                    <span className={`file-kind k-${f.kind}`}>{t(`takeover.kind_${f.kind}`)}</span> <code>{f.path}</code>
                  </li>
                ))}
              </ul>
            </>
          )}
          {former.commits.length > 0 && (
            <>
              <p className="small">{t("takeover.changes_commits", { count: former.commits.length })}</p>
              <ul>
                {former.commits.map((c) => (
                  <li key={c.hash}>
                    <code>{c.hash}</code> {c.subject}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** Edit the request…: the request in a popup of its own, editable. Use Allomos's request puts the
 * original back (greyed while the text is the original); Save keeps it for this dialog only.
 * `heading` names the popup's title, for a dialog with no task of its own (Create a new task…,
 * Task-A03-galaxy002); `id` names the task the request is for, in the default title. */
export function EditRequest({
  id,
  heading,
  text,
  original,
  onCancel,
  onSave,
}: {
  id?: string;
  heading?: string;
  text: string;
  original: string;
  onCancel: () => void;
  onSave: (text: string) => void;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState(text);
  return (
    <div className="overlay above" role="presentation">
      <section className="dialog card-list-dialog edit-request" role="dialog" aria-modal="true" aria-labelledby="edit-request-title">
        <h2 id="edit-request-title">{heading ?? t("proceed.edit_title", { id: id ?? "" })}</h2>
        <div className="dialog-body wizard-body">
          <p className="muted small">{t("proceed.edit_note")}</p>
          <textarea
            className="manual-request"
            rows={14}
            aria-label={t("manual.request")}
            value={value}
            autoFocus
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        <div className="row">
          <button type="button" className="link reset" disabled={value === original} onClick={() => setValue(original)}>
            {t("proceed.use_original")}
          </button>
          <button type="button" onClick={onCancel}>
            {t("wizard.cancel")}
          </button>
          <button type="button" className="primary" onClick={() => onSave(value)}>
            {t("proceed.save")}
          </button>
        </div>
      </section>
    </div>
  );
}
