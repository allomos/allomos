// The "Blocked by" picker of the task pane's editor (Task-A01-monk912): every task that may block
// this one, ticked when it does, with a search box above the list — the taskbag can hold hundreds
// of tasks, and the one to tick should not need scrolling for. Typing in the box keeps only the
// tasks whose ID or title hold the words (case- and width-insensitive, as the task list's search);
// ticking is unaffected by what the box hides, and an empty result says so instead of showing
// blank space. Kept apart from TaskPane, which is over the line limit (it may only get shorter).

import { useState } from "react";
import { useI18n } from "./i18n";
import { blockerMatches } from "./editFlow";
import { searchTerms } from "./searchFlow";
import type { Task } from "./types";

export function BlockedByPicker({
  choices,
  blockedBy,
  onToggle,
  stateText,
  onCancel,
  busy,
}: {
  /** The tasks that may block this one, in ID order (editFlow.blockerChoices). */
  choices: Task[];
  /** The task IDs ticked now; searching never unticks a task the box hides. */
  blockedBy: string[];
  /** Ticks or unticks one task. */
  onToggle: (id: string) => void;
  /** One state, in the taskbag's language (the pane's taskT). */
  stateText: (task: Task) => string;
  /** Closes the editor, as Escape does on the pane's other fields. */
  onCancel: () => void;
  /** While the change is being saved: nothing can be touched. */
  busy: boolean;
}) {
  const { t } = useI18n();
  // The search box's words: kept here, because they belong to this one editing session.
  const [query, setQuery] = useState("");
  const terms = searchTerms(query);
  const shown = choices.filter((x) => blockerMatches(x, terms));
  return (
    <>
      <input
        type="text"
        className="blocker-search"
        value={query}
        placeholder={t("edit.blocked_by_search_placeholder")}
        aria-label={t("edit.blocked_by_search_label")}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          // Escape empties the box first; the second one closes the editor as elsewhere.
          if (e.key === "Escape") {
            e.preventDefault();
            if (query) setQuery("");
            else onCancel();
          }
        }}
        disabled={busy}
        autoFocus
      />
      <fieldset className="blocker-picker" disabled={busy}>
        <legend className="small">{t("edit.blocked_by_legend")}</legend>
        {shown.length === 0 ? (
          <p className="muted small">{t("edit.blocked_by_search_empty", { query: query.trim() })}</p>
        ) : (
          shown.map((x) => (
            <label key={x.id} className="small">
              <input type="checkbox" checked={blockedBy.includes(x.id)} onChange={() => onToggle(x.id)} />{" "}
              <span className="id">{x.id}</span> {x.title} <span className="muted">({stateText(x)})</span>
            </label>
          ))
        )}
      </fieldset>
      <p className="muted small">{t("edit.blocked_by_hint")}</p>
    </>
  );
}
