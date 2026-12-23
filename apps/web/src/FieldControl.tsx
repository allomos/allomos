// The control for the task pane's field being changed: a menu, a picker or a text box. The pane holds
// the draft and saves it. Moved out of TaskPane.tsx (Task-A07-sloth465).

import type { Dispatch, KeyboardEvent, ReactNode, SetStateAction } from "react";
import { useI18n, useTaskT } from "./i18n";
import {
  NEW_ITERATION,
  blockerChoices,
  iterationChoices,
  stateChoices,
  stateDisabled,
  backlogBlocked,
  toggleBlocker,
  toggleLabel,
  type Draft,
  type EditField,
  type NewIterationDraft,
} from "./editFlow";
import { labelText } from "./stopFlow";
import { BlockedByPicker } from "./BlockedByPicker";
import { toggleFolder, type FolderInfo } from "./folderFlow";
import { LEVELS, levelText } from "./difficultyFlow";
import type { Iteration, Task } from "./types";

export function FieldControl({
  field,
  label,
  task,
  tasks,
  labels,
  iterations,
  folders,
  nextIterationId,
  draft,
  setDraft,
  created,
  setCreated,
  busy,
  onKeys,
  onCancel,
}: {
  field: EditField;
  /** The field's name for screen readers. */
  label: string;
  task: Task;
  tasks: Task[];
  labels: string[];
  iterations: Iteration[];
  folders: FolderInfo[];
  nextIterationId: string | null;
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  /** The "New…" iteration being written. */
  created: NewIterationDraft;
  setCreated: Dispatch<SetStateAction<NewIterationDraft>>;
  busy: boolean;
  /** Escape cancels; Enter saves where `enterSaves`. */
  onKeys: (e: KeyboardEvent, enterSaves: boolean) => void;
  onCancel: () => void;
}): ReactNode {
  const { t } = useI18n();
  const taskT = useTaskT();
  /** The Folders picker: one checkbox per bound folder, with its path, and "not found" when
   * Allomos cannot find it (Task-A01-sketch327). Nothing to choose until a folder is bound. */
  const folderPicker = (): ReactNode =>
    folders.length === 0 ? (
      <p className="muted small">{t("edit.no_folders")}</p>
    ) : (
      <fieldset className="folder-picker" disabled={busy}>
        <legend className="small">{t("edit.folders_legend")}</legend>
        {folders.map((f) => (
          <label key={f.name} className="small">
            <input
              type="checkbox"
              checked={draft.folders.includes(f.name)}
              onChange={() => setDraft((d) => ({ ...d, folders: toggleFolder(d.folders, f.name, folders) }))}
            />{" "}
            {f.name} <span className="muted">{f.path}</span>
            {!f.exists && <span className="muted"> · {t("edit.folder_missing")}</span>}
          </label>
        ))}
      </fieldset>
    );

  /** The "Blocked by" task picker: every other task, ticked when it blocks this one, with a
   * search box over the list (Task-A01-monk912). */
  const picker = (): ReactNode => (
    <BlockedByPicker
      choices={blockerChoices(task, tasks)}
      blockedBy={draft.blockedBy}
      onToggle={(id) => setDraft((d) => toggleBlocker(d, id))}
      stateText={(x) => taskT(`state.${x.state}`)}
      onCancel={onCancel}
      busy={busy}
    />
  );

  const set = (value: string) => setDraft((d) => ({ ...d, value }));
  switch (field) {
    case "state":
      return (
        <>
          <select value={draft.value} onChange={(e) => set(e.target.value)} disabled={busy} aria-label={label} autoFocus>
            {stateChoices(task).map((s) => (
              <option key={s} value={s} disabled={stateDisabled(task, s)}>
                {taskT(`state.${s}`)}
              </option>
            ))}
          </select>
          {/* Task-A01-lotus143: why backlog is greyed out. */}
          {backlogBlocked(task) && (
            <p className="muted small">
              {backlogBlocked(task)!.why === "held"
                ? t("edit.backlog_held", { holder: (backlogBlocked(task) as { holder: string }).holder })
                : t("edit.backlog_done")}
            </p>
          )}
          {draft.value === "waiting" && (
            <input
              type="text"
              value={draft.waitingOn}
              placeholder={t("edit.waiting_on_placeholder")}
              aria-label={t("pane.waiting_on")}
              onChange={(e) => setDraft((d) => ({ ...d, waitingOn: e.target.value }))}
              onKeyDown={(e) => onKeys(e, true)}
              disabled={busy}
            />
          )}
          {draft.value === "waiting" && (
            <input
              type="text"
              value={draft.who}
              placeholder={t("edit.who_placeholder")}
              aria-label={t("pane.who")}
              onChange={(e) => setDraft((d) => ({ ...d, who: e.target.value }))}
              onKeyDown={(e) => onKeys(e, true)}
              disabled={busy}
            />
          )}
        </>
      );
    case "blocked_by":
      return picker();
    case "folders":
      return folderPicker();
    case "difficulty":
      // 1 to 5, or none (it then counts as 3; Task-A01-actor813).
      return (
        <select value={draft.value} onChange={(e) => set(e.target.value)} disabled={busy} aria-label={label} autoFocus>
          <option value="">{t("edit.difficulty_none")}</option>
          {LEVELS.map((n) => (
            <option key={n} value={String(n)}>
              {levelText(n, t)}
            </option>
          ))}
        </select>
      );
    case "label":
      // Every label in the table, ticked when the task carries it (decision 0020).
      return labels.length === 0 ? (
        <p className="muted small">{t("edit.labels_none")}</p>
      ) : (
        <fieldset className="label-picker" disabled={busy}>
          <legend className="small">{t("edit.labels_legend")}</legend>
          {labels.map((l) => (
            <label key={l} className="small">
              <input type="checkbox" checked={draft.labels.includes(l)} onChange={() => setDraft((d) => toggleLabel(d, l))} /> {labelText(l, taskT)}
            </label>
          ))}
        </fieldset>
      );
    case "iteration":
      return (
        <>
          <select value={draft.value} onChange={(e) => set(e.target.value)} disabled={busy} aria-label={label} autoFocus>
            {iterationChoices(task, iterations).map((c) => (
              <option key={c.kind + c.value} value={c.value}>
                {c.kind === "new"
                  ? t("edit.new_iteration")
                  : c.kind === "none"
                    ? t("edit.no_iteration")
                    : [c.id, c.name, c.release && `(${c.release})`].filter(Boolean).join(" ")}
              </option>
            ))}
          </select>
          {draft.value === NEW_ITERATION && (
            <div className="new-iteration">
              <label className="small">
                <span>{t("create.name")}</span>
                <input
                  type="text"
                  value={created.name}
                  onChange={(e) => setCreated((c) => ({ ...c, name: e.target.value }))}
                  onKeyDown={(e) => onKeys(e, true)}
                  disabled={busy}
                  autoFocus
                />
              </label>
              <label className="small">
                <span>{t("create.start")}</span>
                <input type="date" value={created.start} onChange={(e) => setCreated((c) => ({ ...c, start: e.target.value }))} disabled={busy} />
              </label>
              <label className="small">
                <span>{t("create.end")}</span>
                <input type="date" value={created.end} onChange={(e) => setCreated((c) => ({ ...c, end: e.target.value }))} disabled={busy} />
              </label>
              <p className="muted small">
                {nextIterationId ? t("edit.new_iteration_hint_id", { id: nextIterationId }) : t("edit.new_iteration_hint")}
              </p>
            </div>
          )}
        </>
      );
    case "description":
    case "handoff_note":
      return (
        <textarea
          value={draft.value}
          rows={field === "description" ? 12 : 3}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => onKeys(e, false)}
          disabled={busy}
          aria-label={label}
          autoFocus
        />
      );
    default:
      return (
        <input
          type="text"
          value={draft.value}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => onKeys(e, true)}
          disabled={busy}
          aria-label={label}
          autoFocus
        />
      );
  }
}
