// Code Review… (Task-A03-oar836, approver 2026-12-21): the default review prompt the task pane's
// Code Review… dialog opens with, in the interface language. The approver settled the wording
// (2026-12-21): the prompt gives only the task's ID — the review agent reads the taskbag itself
// (its state, branch records and execution records) and decides what to review, whether the task
// is still held or already done with its working branch deleted. The person may edit the prompt
// before starting the agent; the review is not written back to the task, and the review session
// starts with normal permissions, never quiet mode.

import type { Language } from "./i18n";

/** The default review prompt for task `id`, in the interface language `language`. */
export function reviewPrompt(id: string, language: Language): string {
  if (language === "zh-CN") {
    return `请评审任务 ${id} 的工作。

任务的信息都在任务包里。先用 alm 查看这个任务的状态、分支记录和执行记录，然后评审这个任务的代码改动（任务已完成、工作分支已被删除时，按执行记录评审）。给出评审意见。`;
  }
  if (language === "ja") {
    return `タスク ${id} の作業をレビューしてください。

タスクの情報はすべてタスクバッグにあります。まず alm でこのタスクの状態、ブランチの記録、実行記録を見てから、このタスクのコード変更をレビューしてください（タスクが完了していて作業ブランチが削除されているときは、実行記録に従ってレビューしてください）。レビュー意見を出してください。`;
  }
  return `Review the work of task ${id}.

The task's information is all in the taskbag. First use alm to look at the task's state, its branch records and its execution records, then review the task's code changes (when the task is done and its working branch has been deleted, go by the execution records). Give your review.`;
}