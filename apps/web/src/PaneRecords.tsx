// The task pane's records, shown only: outside effects, links and the history of changes. Moved out
// of TaskPane.tsx (Task-A07-sloth465).

import { useI18n, useTaskT } from "./i18n";
import { localTime } from "./timeFlow";
import { changeLine, linkText } from "./historyFlow";
import { agentId, agentName } from "./quotaFlow";
import type { Task, TaskHistory } from "./types";

/** The task's outside effects; nothing when it has none. */
export function EffectsBox({ task }: { task: Task }) {
  const { t } = useI18n();
  if ((task.effects ?? []).length === 0) return null;
  return (
    <div className="pane-check pane-approvals pane-effects">
      <h3>{t("pane.effects")}</h3>
      <ul className="approvals effects">
        {(task.effects ?? []).map((e) => (
          <li key={e.id}>
            <strong>{e.target}</strong>: {e.action}{" "}
            <span className="muted small">{t("pane.effect_by", { by: e.by || t("pane.history_someone"), at: localTime(e.at) })}</span>{" "}
            {!e.result && <span className="badge small">{t("pane.effect_under_way")}</span>}
            <dl className="small">
              <dt>{t("pane.effect_rollback")}</dt>
              <dd>{e.rollback}</dd>
              <dt>{t("pane.effect_approval")}</dt>
              <dd>{e.approval || t("pane.effect_no_approval")}</dd>
              {e.result && (
                <>
                  <dt>{t("pane.effect_result")}</dt>
                  <dd>
                    {e.result}
                    {e.result_at && <span className="muted"> ({localTime(e.result_at)})</span>}
                  </dd>
                </>
              )}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The task's links; nothing when it has none. */
export function LinksBox({ task, onLink }: { task: Task; onLink: (href: string) => void }) {
  const { t } = useI18n();
  if ((task.links ?? []).length === 0) return null;
  return (
    <div className="pane-check pane-approvals pane-links">
      <h3>{t("pane.links")}</h3>
      <ul className="approvals links">
        {(task.links ?? []).map((l) => (
          <li key={`${l.kind}-${l.ref}`}>
            {l.url ? (
              <a
                href={l.url}
                title={l.url}
                onClick={(e) => {
                  e.preventDefault();
                  onLink(l.url!);
                }}
              >
                {linkText(l, t)}
              </a>
            ) : (
              <span title={t("pane.link_no_url")}>{linkText(l, t)}</span>
            )}{" "}
            <span className="muted small">{t("pane.link_by", { by: l.by || t("pane.history_someone"), at: localTime(l.at) })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The task's recorded changes (Task-A01-17), folded; `history` is null until read, or when it cannot be. */
export function HistoryBox({ history, ownerName }: { history: TaskHistory | null; ownerName: string | null }) {
  const { t } = useI18n();
  const taskT = useTaskT();
  return (
    <details className="pane-more">
      <summary>{t("pane.history")}</summary>
      {!history?.since ? (
        <p className="muted small">{t("pane.history_none")}</p>
      ) : history.events.length === 0 ? (
        <p className="muted small">{t("pane.history_empty", { date: localTime(history.since) })}</p>
      ) : (
        <>
          <ol className="history">
            {history.events.map((e, i) => (
              <li key={`${e.at}-${i}`} className="small">
                <span className="muted">
                  {/* Your own pseudonym with your name beside it: joined on this computer only (Task-A01-frolic587). */}
                  {localTime(e.at)} · {e.by && e.by === history.you && ownerName ? t("pane.history_you", { name: ownerName, id: e.by }) : e.by || t("pane.history_someone")}
                  {e.agent && ` · ${agentName(agentId(e.agent))}`}
                </span>
                {e.changes.map((c, j) => (
                  <div key={`${c.field}-${j}`}>{changeLine(c, t, taskT)}</div>
                ))}
              </li>
            ))}
          </ol>
          <p className="muted small">{t("pane.history_since", { date: localTime(history.since) })}</p>
        </>
      )}
    </details>
  );
}
