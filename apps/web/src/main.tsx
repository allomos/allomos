import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AboutWindow } from "./AboutWindow";
import { CodeReviewDialog, type CodeReviewMessenger } from "./CodeReviewDialog";
import { CompanionPage } from "./CompanionPage";
import { ElementLabels } from "./ElementLabels";
import { ForYouWindow } from "./ForYouWindow";
import { I18nProvider } from "./i18n";
import { desktopMessenger, desktopTabs } from "./messenger";
import { WindowTabs } from "./WindowTabs";
import "./styles.css";

// `?about`: the app's own About window (Task-A07-28); otherwise a project window, with its tabs
// (its settings are a dialog in the window, Task-A05-cookie962). Outside the desktop app (a phone opening the address of "Devices on your network", Task-A04-02-01) there is
// no app to talk to: the companion page.
const query = new URLSearchParams(window.location.search);
const about = query.has("about");
// Temporary (?review-demo, Task-A03-oar836): shows the Code Review dialog in a plain browser for a
// screenshot; the stub stands in for the desktop app. Not part of the shipped window.
const reviewDemo = query.has("review-demo");
// `?for-you`: the For You window (Task-A01-oak609, decision 0028).
const forYou = query.has("for-you");
const inDesktopApp = "__TAURI_INTERNALS__" in window;
const browserLanguages = () => Promise.resolve([...(navigator.languages ?? [])]);

const demoAgents = [
  { id: "claude_magpie_app", found: "Allomos", how: "link" },
  { id: "codex_cli", found: "/usr/local/bin/codex", how: "sent" },
] as const;
const demoMessenger = {
  findAgents: async () => [...demoAgents],
  agentAccounts: async () => ({ accounts: [], defaults: {} }),
  reviewWithAgent: async () => undefined,
  proceedManualRequest: async (text: string) => text,
  copyText: async () => undefined,
} as unknown as CodeReviewMessenger;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider systemLanguages={inDesktopApp ? desktopMessenger.systemLanguages : browserLanguages}>
      {reviewDemo ? (
        <CodeReviewDialog
          messenger={demoMessenger}
          root="/allomos-taskbag"
          task={{ id: "A03-oar836", title: "在任务详情面板提供「代码评审」按钮" } as never}
          onClose={() => undefined}
        />
      ) : !inDesktopApp ? (
        <CompanionPage />
      ) : about ? (
        <AboutWindow messenger={desktopMessenger} />
      ) : forYou ? (
        <ForYouWindow messenger={desktopMessenger} />
      ) : (
        <WindowTabs messenger={desktopMessenger} tabs={desktopTabs} settings={desktopTabs} />
      )}
    </I18nProvider>
  </StrictMode>,
);

// Number labels (Ctrl+Shift+S) get a root of their own, so they still work if the app fails.
createRoot(document.body.appendChild(document.createElement("div"))).render(<ElementLabels />);
