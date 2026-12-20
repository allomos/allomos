// Claude trust notice (Task-A03-coach646, approver 2026-12-17): shown wherever a Claude Code
// (claude_cli) or Magpie Claude (claude_magpie_cli) session is about to be started — the monitor
// dialog (new and edit) and the Work on it… dialog's agent choice. It lists the folders Claude has
// not permanently trusted (an extra account's own `CLAUDE_CONFIG_DIR` folder is read too), tells
// the person to run `claude` or `magpie claude run` once in each to trust it, and offers an
// "Open in terminal" button per folder that opens a terminal there running that command. The list
// is read again whenever the window gets focus, so the notice goes away once the trust is given.

import { useEffect, useState } from "react";
import { useI18n } from "./i18n";
import type { MonitorMessenger } from "./messengerPorts";
import { claudeAgents, magpieTerminal } from "./trustFlow";

export function TrustNotice({
  messenger,
  root,
  agents,
}: {
  /** Reads the trust state and opens the terminal. */
  messenger: Pick<MonitorMessenger, "monitorUntrustedDirs" | "openTrustTerminal">;
  /** The taskbag the agents would work from. */
  root: string;
  /** The chosen monitor agent ids (MonitorDialog's picks, or the one agent Work on it… chose). */
  agents: string[];
}) {
  const { t } = useI18n();
  const claude = claudeAgents(agents);
  // The terminal opens with the command of the chosen agents ([`magpieTerminal`]).
  const magpie = magpieTerminal(agents);
  const command = magpie ? "magpie claude run" : "claude";
  const key = claude.join(",");
  const [dirs, setDirs] = useState<string[]>([]);
  useEffect(() => {
    if (key.length === 0) {
      setDirs([]);
      return;
    }
    let request = 0;
    const read = () => {
      const current = ++request;
      void messenger
        .monitorUntrustedDirs(root, key.split(","))
        .then((paths) => {
          if (current === request) setDirs(paths);
        })
        .catch(() => undefined);
    };
    read();
    window.addEventListener("focus", read);
    return () => {
      request++;
      window.removeEventListener("focus", read);
    };
  }, [messenger, root, key]);

  if (claude.length === 0 || dirs.length === 0) return null;
  return (
    <div role="status" className="claude-trust-notice">
      <div className="banner update">
        <p>{t("monitor.untrusted_dirs", { command })}</p>
        <ul>
          {dirs.map((dir) => (
            <li key={dir}>
              <code>{dir}</code>{" "}
              <button
                type="button"
                className="link"
                onClick={() => void messenger.openTrustTerminal(dir, magpie).catch(() => undefined)}
              >
                {t("monitor.trust_open_terminal")}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}