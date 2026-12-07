// The start page's Build a new app… (Task-A03-25-02). The person picks an empty folder, describes
// the app, chooses the agent (the ones found, or Manual) and quiet or normal mode. Start creates
// the taskbag there as the setup wizard does (Task-A05-03), records the folder as the project
// folder, and opens the agent with one request typed in: the wizard's connect request, then the
// goal prompt (`alm guide goal`) with the description and the run mode. The person presses Enter;
// Allomos sends nothing (approver, 2026-10-16). Manual shows the same request with Copy. The new
// project opens behind the dialog and follows the taskbag as the agent works. With Discuss first
// ticked (Task-A03-tundra474) the agent writes only the goal task; the person talks the goal over
// with it, then tells it to start in their own words.

import { useEffect, useRef, useState } from "react";
import { useI18n } from "./i18n";
import type { AgentMessenger, WorkspaceMessenger } from "./messengerPorts";
import { AGENT_KEY, AgentPicker, PASTE_KEYS, useAgents } from "./AgentPicker";
import { primaryDoes, requestWay, showsManualCopy } from "./agentPickerFlow";
import { Markdown } from "./Markdown";
import { agentOpened } from "./ProgressDialog";
import { saveOpened } from "./updateTaskbagFlow";
import { COPIED_MS } from "./manualFlow";
import { FIRST_MODE, MANUAL, canStart, checkFolder, checkTaskbagFolder, taskbagRoot } from "./buildAppFlow";
import type { FolderCheck, RunMode } from "./buildAppFlow";
import { isProblem } from "./types";
import type { Opened, SetupState } from "./types";

/** The project's name: the folder's own name. */
function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? "Project";
}

export function BuildAppDialog({
  messenger,
  onOpened,
  onSetup,
  onClose,
}: {
  messenger: Pick<WorkspaceMessenger, "pickFolder" | "inspectFolder" | "createTaskbag" | "copyText"> &
    Pick<AgentMessenger, "buildApp" | "buildAppRequest" | "runModesText" | "setProjectFolder" | "findAgents" | "agentAccounts">;
  /** The taskbag was just created: the window shows it behind the dialog. */
  onOpened: (o: Opened) => void;
  /** The project folder was recorded. */
  onSetup: (state: SetupState) => void;
  /** The dialog closes; `message` says what happened (null: Cancel before anything was made). */
  onClose: (message: string | null) => void;
}) {
  const { t, rich, problem, language } = useI18n();
  const [folder, setFolder] = useState<FolderCheck | null>(null);
  const [description, setDescription] = useState("");
  /** The taskbag's place the person chose instead of the app folder's own (Task-A03-25-04). */
  const [chosenRoot, setChosenRoot] = useState<string | null>(null);
  /** The place just refused: it already holds a taskbag. */
  const [refused, setRefused] = useState<string | null>(null);
  const root = taskbagRoot(folder, chosenRoot);
  // The shared agent picker (Task-A05-07).
  const { agents, slow, choice: agent, setChoice: setAgent, tool } = useAgents(messenger);
  const [mode, setMode] = useState<RunMode>(FIRST_MODE);
  const [modes, setModes] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Keep a successful creation if setting the project folder or copying fails.
  const [created, setCreated] = useState<Opened | null>(null);
  const [configured, setConfigured] = useState(false);
  const manual = primaryDoes(agent) === "done";
  const showManual = showsManualCopy(agent);
  const [request, setRequest] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  /** Discuss first: the agent writes only the goal task and waits for the person's go-ahead. */
  const [discuss, setDiscuss] = useState(false);

  const fail = (e: unknown) => setError(isProblem(e) ? problem(e) : t("error.unexpected", { detail: String(e) }));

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

  const choose = async () => {
    const path = await messenger.pickFolder(t("build.folder_pick"));
    if (!path) return;
    setError(null);
    try {
      setFolder(checkFolder((await messenger.inspectFolder(path)).inspection));
    } catch (e) {
      fail(e);
    }
  };

  const chooseTaskbag = async () => {
    const path = await messenger.pickFolder(t("build.taskbag_pick"));
    if (!path) return;
    setError(null);
    setRefused(null);
    try {
      const check = checkTaskbagFolder((await messenger.inspectFolder(path)).inspection);
      if (check.kind === "ok") setChosenRoot(check.root);
      else if (check.kind === "has_taskbag") setRefused(check.root);
      else setError(t("error.not_a_folder", { path: check.path }));
    } catch (e) {
      fail(e);
    }
  };

  const quiet = mode === "quiet";

  // Previewing the request only reads inputs. Start and the explicit copy action set up the taskbag.
  useEffect(() => {
    setRequest(null);
    setCopied(false);
    if (!showManual || folder?.kind !== "ok" || !root || description.trim() === "") return;

    let live = true;
    setError(null);
    messenger.buildAppRequest(folder.folder, root, language, description, quiet, discuss).then(
      (text) => live && setRequest(text),
      (e) => live && fail(e),
    );
    return () => {
      live = false;
    };
  }, [messenger, showManual, folder, root, description, language, quiet, discuss]);

  const prepareTaskbag = async (project: string, taskbag: string) => {
    let opened = created;
    if (!opened) {
      opened = await messenger.createTaskbag(taskbag, folderName(project), language);
      setCreated(opened);
      onOpened(opened);
    }
    if (!configured) {
      onSetup(await messenger.setProjectFolder(opened.root, project));
      setConfigured(true);
    }
    return opened;
  };

  /** Start; with Discuss first ticked, the goal task first, talked over before building. */
  const start = async () => {
    // Manual is never started through here (its button is Done); the check also leaves `agent` a real id below.
    if (folder?.kind !== "ok" || !root || !agent || agent === MANUAL) return;
    setBusy(true);
    setError(null);
    try {
      const o = await prepareTaskbag(folder.folder, root);
      await messenger.buildApp(agent, folder.folder, o.root, language, description, quiet, discuss);
      agentOpened(o.root, "build_app");
      // The agent used last, for Update the taskbag… (Task-A03-27).
      saveOpened(o.root, agent);
      const name = t(AGENT_KEY[agent]);
      const way = requestWay(tool);
      const asked = way === "typed" ? t("build.asked", { agent: name }) : t(`build.asked_${way}`, { agent: name, keys: PASTE_KEYS });
      onClose(discuss ? `${asked} ${t("build.asked_discuss")}` : asked);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (busy || request === null || folder?.kind !== "ok" || !root) return;
    setBusy(true);
    setError(null);
    try {
      await prepareTaskbag(folder.folder, root);
      await messenger.copyText(request);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const locked = busy || created !== null;

  return (
    <div className="overlay" role="presentation">
      <section className="dialog wizard build-app" role="dialog" aria-modal="true" aria-labelledby="build-title">
        <h2 id="build-title">{t("build.title")}</h2>
        <p className="muted small">{t("build.intro")}</p>

        <div className="dialog-body wizard-body">
              <h3>{t("build.folder_title")}</h3>
              {folder === null && <p className="muted">{t("build.folder_hint")}</p>}
              {folder?.kind === "ok" && <p>{rich("build.folder_ok", { path: <code>{folder.folder}</code> })}</p>}
              {folder?.kind === "not_empty" && (
                <p className="banner error">
                  <span>{rich("build.folder_not_empty", { path: <code>{folder.folder}</code> })}</span>
                </p>
              )}
              {folder?.kind === "not_a_folder" && <p className="banner error">{t("error.not_a_folder", { path: folder.path })}</p>}
              <div className="row start">
                <button type="button" onClick={() => void choose()} disabled={locked}>
                  {t("wizard.choose")}
                </button>
              </div>

              {folder?.kind === "ok" && root && (
                <>
                  <h3>{t("build.taskbag_title")}</h3>
                  <p>{rich("build.taskbag_at", { path: <code>{root}</code> })}</p>
                  {refused && <p className="banner error">
                      <span>{rich("build.taskbag_has_one", { path: <code>{refused}</code> })}</span>
                    </p>}
                  <div className="row start">
                    <button type="button" onClick={() => void chooseTaskbag()} disabled={locked}>
                      {t("build.taskbag_change")}
                    </button>
                    {chosenRoot && (
                      <button
                        type="button"
                        onClick={() => {
                          setChosenRoot(null);
                          setRefused(null);
                        }}
                        disabled={locked}
                      >
                        {t("build.taskbag_default")}
                      </button>
                    )}
                  </div>
                </>
              )}

              <h3>
                <label htmlFor="build-description">{t("build.description_title")}</label>
              </h3>
              <textarea
                id="build-description"
                className="build-description"
                rows={5}
                value={description}
                placeholder={t("build.description_placeholder")}
                onChange={(e) => setDescription(e.currentTarget.value)}
                // Only busy: what is typed goes into the request — typed in, or shown under
                // Manual at once — and never into the taskbag the folder buttons are locked for.
                disabled={busy}
              />

              <h3>{t("build.agent_title")}</h3>
              <AgentPicker
                agents={agents}
                slow={slow}
                choice={agent}
                onChoose={setAgent}
                disabled={busy}
                name="build-agent"
                manual={
                  <div className="manual">
                    <p className="small">{rich("build.manual_intro", { path: <code>{folder?.kind === "ok" ? folder.folder : ""}</code> })}</p>
                    <textarea
                      className="manual-request"
                      readOnly
                      rows={12}
                      aria-label={t("manual.request")}
                      value={request ?? ""}
                    />
                    <div className="row start">
                      <button type="button" onClick={() => void copy()} disabled={busy || request === null}>
                        {t(created ? "manual.copy" : "build.create_and_copy")}
                      </button>
                      <span className="muted small" role="status">
                        {copied ? t("manual.copied") : ""}
                      </span>
                    </div>
                  </div>
                }
              />

              <h3>{t("build.mode_title")}</h3>
              <ul className="agent-list">
                {(["quiet", "normal"] as const).map((m) => (
                  <li key={m}>
                    <label>
                      <input type="radio" name="build-mode" checked={mode === m} onChange={() => setMode(m)} disabled={busy} />{" "}
                      <strong>{t(m === "quiet" ? "build.mode_quiet" : "build.mode_normal")}</strong>{" "}
                      <span className="muted">— {t(m === "quiet" ? "build.mode_quiet_how" : "build.mode_normal_how")}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {modes && (
                <details className="run-modes">
                  <summary>{t("build.mode_more")}</summary>
                  <Markdown source={modes} onLink={() => undefined} />
                </details>
              )}
              <p className="banner update">{t("build.auto_mode")}</p>
              {/* Browser checks on a local network address can still ask for clicks (Task-A03-36). */}
              <p className="banner update">{t("build.browser_checks")}</p>

              {/* Discuss first (Task-A03-tundra474, approver 2026-10-28): a checkbox, not a menu on
                  Start; unticked each time the dialog opens. */}
              <fieldset className="discuss-first">
                <label>
                  <input type="checkbox" checked={discuss} onChange={(e) => setDiscuss(e.target.checked)} disabled={busy} />{" "}
                  <strong>{t("build.discuss_first")}</strong>
                </label>
                <p className="muted small">{t("build.discuss_intro")}</p>
                <ol className="muted small">
                  <li>{t("build.discuss_wait")}</li>
                  <li>{t("build.discuss_refine")}</li>
                  <li>{t("build.discuss_go")}</li>
                </ol>
              </fieldset>
        </div>

        {error && <p className="banner error">{error}</p>}

        <div className="row">
          <button type="button" onClick={() => onClose(created ? t("build.not_started") : null)} disabled={busy}>
            {t("wizard.cancel")}
          </button>
          {manual ? (
            <button type="button" className="primary" onClick={() => onClose(null)} disabled={busy}>
              {t("manual.done")}
            </button>
          ) : (
            <button type="button" className="primary" onClick={() => void start()} disabled={busy || !canStart(folder, description, agent)}>
              {t("build.start")}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
