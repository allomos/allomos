// The task pane's Approvals section: the approvals recorded, Withdraw… beside each that applies, and
// Approve…, which shows the description being approved first (Task-A01-baker800). The pane holds what
// is being written, since its other forms close these. Moved out of TaskPane.tsx (Task-A07-sloth465).

import type { ReactNode } from "react";
import { useI18n, type Key } from "./i18n";
import { localTime } from "./timeFlow";
import { canMakeReady, canWithdraw as withdrawable, hasPlan, withdrawnNotice } from "./approvalFlow";
import type { Task } from "./types";

/** Approve… is open: the description it was opened on (what is shown and approved), and the optional expiry. */
export type Approving = { shown: string; expires: string };
/** Withdraw… is open: the approval and the reason written. */
export type Withdrawing = { id: string; reason: string };

export function ApprovalsBox({
  task,
  canApprove,
  canWithdraw,
  approving,
  setApproving,
  withdrawing,
  setWithdrawing,
  onApprove,
  onWithdraw,
  onCancel,
  nameForm,
  busy,
  error,
}: {
  task: Task;
  /** Whether this window can approve and withdraw (the desktop app only). */
  canApprove: boolean;
  canWithdraw: boolean;
  approving: Approving | null;
  setApproving: (now: Approving) => void;
  withdrawing: Withdrawing | null;
  setWithdrawing: (now: Withdrawing) => void;
  /** Approves what is shown; `ready` also makes a backlog task ready. */
  onApprove: (ready: boolean) => void;
  onWithdraw: () => void;
  /** Closes whatever is open in the pane. */
  onCancel: () => void;
  /** Asks for the person's name first; null once it is known. */
  nameForm: (() => ReactNode) | null;
  busy: boolean;
  error: string | null;
}) {
  const { t } = useI18n();
  const withdrawnNow = withdrawnNotice(task);
  return (
    <div className="pane-check pane-approvals">
      <h3>{t("pane.approvals")}</h3>
      {withdrawnNow && (
        <p className="banner error small" role="status">
          {t("pane.approval_withdrawn_notice", { at: localTime(withdrawnNow.withdrawn_at ?? "") })}
        </p>
      )}
      {(task.approvals ?? []).length > 0 && (
        <ul className="approvals">
          {(task.approvals ?? []).map((a) => (
            <li key={a.id} className={a.status === "applies" ? "" : "muted"}>
              {a.words ? `“${a.words}”` : a.id}{" "}
              <span className="muted small">
                {t("pane.approval_by", {
                  by: a.approver || t("pane.history_someone"),
                  channel: t(`pane.approval_channel.${a.channel}` as Key),
                  at: localTime(a.at),
                })}
              </span>{" "}
              <span className="badge small">
                {t(`pane.approval_status.${a.status}` as Key, { at: a.withdrawn_at ? localTime(a.withdrawn_at) : "", expires: a.expires ?? "" })}
              </span>
              {canWithdraw && withdrawable(a) && withdrawing?.id !== a.id && (
                <>
                  {" "}
                  <button
                    type="button"
                    className="link small"
                    onClick={() => {
                      onCancel();
                      setWithdrawing({ id: a.id, reason: "" });
                    }}
                    disabled={busy}
                  >
                    {t("pane.withdraw_button")}
                  </button>
                </>
              )}
              {withdrawing?.id === a.id &&
                (nameForm ? (
                  nameForm()
                ) : (
                  <div className="editor">
                    <textarea
                      value={withdrawing.reason}
                      rows={2}
                      placeholder={t("pane.withdraw_placeholder")}
                      aria-label={t("pane.withdraw_reason")}
                      onChange={(e) => setWithdrawing({ id: a.id, reason: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          onCancel();
                        }
                      }}
                      disabled={busy}
                      autoFocus
                    />
                    <div className="editor-buttons">
                      <button type="button" className="primary" onClick={onWithdraw} disabled={busy || !withdrawing.reason.trim()}>
                        {busy ? t("edit.saving") : t("pane.withdraw_save")}
                      </button>
                      <button type="button" onClick={onCancel} disabled={busy}>
                        {t("edit.cancel")}
                      </button>
                    </div>
                    <p className="muted small">{t("pane.withdraw_hint")}</p>
                    {error && <p className="banner error small">{error}</p>}
                  </div>
                ))}
            </li>
          ))}
        </ul>
      )}
      {canApprove &&
        (approving === null ? (
          <>
            <button
              type="button"
              onClick={() => {
                onCancel();
                setApproving({ shown: task.description, expires: "" });
              }}
              disabled={busy || !hasPlan(task)}
            >
              {t("pane.approve_button")}
            </button>
            <p className="muted small">{t(hasPlan(task) ? "pane.approve_hint" : "pane.approve_no_plan")}</p>
          </>
        ) : nameForm ? (
          nameForm()
        ) : (
          <div className="editor approve-confirm">
            <p className="small">{t("pane.approve_shown")}</p>
            <pre className="approve-plan" tabIndex={0} aria-label={t("pane.approve_shown")}>
              {approving.shown}
            </pre>
            {approving.shown !== task.description && <p className="banner error small">{t("pane.approve_plan_changed")}</p>}
            <label className="small">
              {t("pane.approve_expires")}{" "}
              <input
                type="date"
                value={approving.expires}
                onChange={(e) => setApproving({ ...approving, expires: e.target.value })}
                disabled={busy}
              />
            </label>
            <div className="editor-buttons">
              <button type="button" className="primary" onClick={() => onApprove(false)} disabled={busy}>
                {busy ? t("edit.saving") : t("pane.approve_save")}
              </button>
              {canMakeReady(task) && (
                <button type="button" onClick={() => onApprove(true)} disabled={busy}>
                  {t("pane.approve_and_ready")}
                </button>
              )}
              <button type="button" onClick={onCancel} disabled={busy}>
                {t("edit.cancel")}
              </button>
            </div>
            <p className="muted small">{t("pane.approve_state_hint")}</p>
            {error && <p className="banner error small">{error}</p>}
          </div>
        ))}
    </div>
  );
}
