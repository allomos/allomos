// The start page, shown with nothing open. Moved out of App.tsx (Task-A07-sloth465).

import { useId } from "react";
import type { RefObject } from "react";
import { useI18n } from "./i18n";

/** The first screen with nothing open: the road show's opening slide (slogan, a task shifting
 * between agents and a teammate around the taskbag), with three choices inside the card, one row
 * each with its own hint under its title (design A, approver, 2026-11-11; Task-A01-hose447):
 * Create a new project…, which opens the Create a new project dialog (Task-A03-25-02); Set up an
 * existing project…, which opens the setup wizard (Task-A05-03); Open recent…, which opens the
 * recent projects dialog (Task-A01-43). */
export function Welcome({
  onOpen,
  onBuild,
  onRecent,
  recentRef,
}: {
  onOpen: () => void;
  /** Build a new app… (Task-A03-25-02). */
  onBuild: () => void;
  onRecent: () => void;
  recentRef: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useI18n();
  return (
    <div className="welcome-wrap">
      <section className="welcome">
        <div className="welcome-grid">
          <div className="welcome-text">
            {/* Two phrases: Chinese and Japanese break only between them (Safari's engine, which
                draws the macOS window, will not break a run of CJK text marked keep-all at all). */}
            <h1>
              <span className="phrase">{t("welcome.title1")}</span>
              <em className="phrase">{t("welcome.keep")}</em>
            </h1>
            <p className="lede">{t("welcome.lede")}</p>
            <div className="welcome-choices">
              <WelcomeChoice icon="plus" title={t("build.button")} hint={t("welcome.build_hint")} onClick={onBuild} />
              <WelcomeChoice icon="folder" title={t("welcome.open")} hint={t("welcome.open_hint")} onClick={onOpen} />
              <WelcomeChoice
                icon="clock"
                title={t("welcome.open_recent")}
                hint={t("welcome.recent_hint")}
                onClick={onRecent}
                buttonRef={recentRef}
              />
            </div>
          </div>
          <HopFigure />
        </div>
      </section>
    </div>
  );
}

/** One of the start page's choices: an icon, the title, its hint under it, and an arrow; the whole
 * row is the button. Its name is the title; the hint describes it. */
function WelcomeChoice({
  icon,
  title,
  hint,
  onClick,
  buttonRef,
}: {
  icon: "plus" | "folder" | "clock";
  title: string;
  hint: string;
  onClick: () => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const hintId = useId();
  return (
    <button type="button" ref={buttonRef} className="welcome-choice" onClick={onClick} aria-label={title} aria-describedby={hintId}>
      <span className="welcome-choice-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon === "plus" && <path d="M12 5v14M5 12h14" />}
          {icon === "folder" && <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />}
          {icon === "clock" && (
            <>
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5V12l3 2" />
            </>
          )}
        </svg>
      </span>
      <span className="welcome-choice-text">
        <strong>{title}</strong>
        <span id={hintId} className="muted">
          {hint}
        </span>
      </span>
      <span className="welcome-choice-arrow" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

/** The road show's drawing: a task shifts from one agent to another when a quota runs out, then to
 * a teammate; all of them use the same taskbag. */
function HopFigure() {
  const { t } = useI18n();
  return (
    <figure className="hop-figure">
      <svg className="hop" viewBox="0 0 560 330" role="img" aria-labelledby="hop-title">
        <title id="hop-title">{t("fig.title")}</title>
        <defs>
          <marker id="hop-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path className="head" d="M0,0 L10,5 L0,10 z" />
          </marker>
        </defs>
        <path className="arc" d="M120,92 Q187,14 250,92" markerEnd="url(#hop-head)" />
        <path className="arc" d="M310,92 Q373,14 440,92" markerEnd="url(#hop-head)" />
        <text className="why" x="185" y="40" textAnchor="middle">{t("fig.quota")}</text>
        <text className="why" x="375" y="40" textAnchor="middle">{t("fig.handoff")}</text>
        <line className="tie" x1="95" y1="148" x2="246" y2="242" />
        <line className="tie" x1="280" y1="148" x2="280" y2="188" />
        <line className="tie" x1="465" y1="148" x2="314" y2="242" />
        <rect className="who" x="20" y="96" width="150" height="52" rx="10" />
        <rect className="who" x="205" y="96" width="150" height="52" rx="10" />
        <rect className="who person" x="390" y="96" width="150" height="52" rx="10" />
        <text className="name" x="95" y="119" textAnchor="middle">Claude Code</text>
        <text className="sub" x="95" y="137" textAnchor="middle">{t("fig.account", { n: 1 })}</text>
        <text className="name" x="280" y="119" textAnchor="middle">Codex</text>
        <text className="sub" x="280" y="137" textAnchor="middle">{t("fig.account", { n: 2 })}</text>
        <text className="name" x="465" y="119" textAnchor="middle">{t("fig.teammate")}</text>
        <text className="sub" x="465" y="137" textAnchor="middle">{t("fig.their_agents")}</text>
        <path className="bag" d="M246,226 Q240,262 241,300 C241,320 319,320 319,300 Q320,262 314,226 Q300,218 292,207 L268,207 Q260,218 246,226 Z" />
        <path className="bag" d="M268,207 Q260,192 273,190 Q280,197 287,190 Q300,192 292,207 Z" />
        <path className="seam" d="M241,300 C241,310 319,310 319,300" />
        <path className="cord" d="M252,224 C246,252 246,282 252,310" />
        <path className="cord" d="M265,208 Q280,214 295,208" />
        <path className="cord" d="M293,210 Q301,220 298,231" />
        <rect className="toggle" x="294" y="230" width="8" height="12" rx="3" />
        <text className="stencil" x="283" y="268" textAnchor="middle">{t("fig.taskbag")}</text>
        <text className="bagp" x="330" y="268">.allomos/taskbag/</text>
        <text className="bagp faint" x="330" y="285">{t("fig.in_repo")}</text>
      </svg>
    </figure>
  );
}
