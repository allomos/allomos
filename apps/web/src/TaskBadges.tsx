// The badges a task carries in the task pane's header and check boxes (Task-A03-18, Task-A03-19),
// kept apart from TaskPane so that file stays within the project's line limit (Task-A03-oar836).

import { useI18n } from "./i18n";
import { decisionsToReview } from "./stopFlow";
import { checkTitle } from "./TaskRow";
import type { Task } from "./types";

/** "Not human-checked" on a task finished without the human check (Task-A03-18): in the lists
 * and the task pane's header; hovering shows why. */
export function HumanCheckBadge({ task }: { task: Task }) {
  const { t } = useI18n();
  return (
    <span className="badge to-check" title={checkTitle(task, t)}>
      {t("task.not_human_checked")}
    </span>
  );
}

/** "AI decisions to review" on a task that carries that label (Task-A03-19, decision 0020): in the
 * lists and the task pane; hovering says how many the history holds. */
export function AiDecidedBadge({ task }: { task: Task }) {
  const { t } = useI18n();
  const count = decisionsToReview(task).length;
  return (
    <span className="badge ai-decided" title={count > 0 ? t("task.ai_decided_title", { count }) : t("label.meaning.ai_decisions")}>
      {t("task.ai_decided")}
    </span>
  );
}