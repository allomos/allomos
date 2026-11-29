import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "./i18n";
import { requeueOwn, type Run } from "./monitorFlow";
import { MonitorTaskId } from "./MonitorTaskId";
import type { Task } from "./types";

/** Requeue (A03-gadget373). A request being written is not an acknowledgement: wait for the
 * monitor's next record. `status(id, found)` is what a row says about a stopped or requeued
 * task, with its one Requeue button, or null when the row keeps its own text. */
export function useRequeue({ run, tasks, now, lostAfter, requeue, onError }: {
  run: Run;
  tasks: Task[];
  now: number;
  lostAfter?: number;
  requeue: (id: string) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const { t } = useI18n();
  const [requests, setRequests] = useState<Record<string, "sent" | "queued">>({});
  const locked = useRef(new Set<string>());
  useEffect(() => {
    setRequests((before) => {
      const next = { ...before };
      let changed = false;
      for (const [id, phase] of Object.entries(before)) {
        if (phase === "sent" && !run.givenUp.includes(id)) {
          next[id] = "queued";
          changed = true;
        } else if (phase === "queued" && run.givenUp.includes(id)) {
          delete next[id];
          locked.current.delete(id);
          changed = true;
        }
      }
      return changed ? next : before;
    });
  }, [run.givenUp]);
  const send = (id: string) => {
    if (locked.current.has(id)) return;
    locked.current.add(id);
    setRequests((before) => ({ ...before, [id]: "sent" }));
    void requeue(id).catch((error) => {
      locked.current.delete(id);
      setRequests((before) => {
        const next = { ...before };
        delete next[id];
        return next;
      });
      onError(error);
    });
  };
  const ids = [...new Set([...run.givenUp, ...Object.keys(requests)])];
  /** `found` is the row's formatted time it was found; a line of its own has none. */
  const status = (id: string, found?: string): ReactNode => {
    const stopped = run.givenUp.includes(id);
    if (!stopped && !requests[id]) return null;
    const task = tasks.find((task) => task.id === id);
    const working = run.working.some((work) => work.id === id);
    const current = working || (task && (task.state !== "ready" || task.holder || task.open_blockers?.length));
    const unavailable = !task || (task.state !== "ready" && task.state !== "in_progress") || !!task.open_blockers?.length;
    const text = stopped && requests[id] !== "sent"
      ? found ? t("monitor.lost_given_up", { time: found }) : t("monitor.requeue_stopped")
      : `${found ? `${t("monitor.requeue_found", { time: found })} · ` : ""}${
        stopped ? t("monitor.requeue_sending") : working ? t("monitor.requeue_working") : unavailable ? t("monitor.requeue_unavailable") : t("monitor.requeue_waiting")}`;
    return <>
      <span className="monitor-stalled small" role="status">{text}</span>
      {current && task && <span className="muted small">{" · "}{t("monitor.requeue_state", { state: t(`state.${task.open_blockers?.length ? "blocked" : task.state}`) })}</span>}
      {stopped && <>{" "}<button type="button" className="small" disabled={!!requests[id] || run.stopping} onClick={() => send(id)}>
        {t("monitor.requeue")}
      </button></>}
    </>;
  };
  /** Stopped or requeued tasks no notice row shows (a session now works a requeued one: its row
   * says so; one that ended or was confirmed gone shows no row at all, A03-fence371): each gets a
   * line of its own, so its button is never lost and shows once. */
  const own = requeueOwn(run, ids, tasks, now, lostAfter);
  return { status, own };
}

export function RequeueLines({
  ids,
  tasks,
  onOpenTask,
  status,
}: {
  ids: string[];
  tasks: readonly Pick<Task, "id">[];
  onOpenTask: (id: string) => void;
  status: (id: string) => ReactNode;
}) {
  return (
    <>
      {ids.map((id) => (
        <div key={id} className="small">
          <MonitorTaskId id={id} tasks={tasks} onOpenTask={onOpenTask} />
          {" · "}
          {status(id)}
        </div>
      ))}
    </>
  );
}
