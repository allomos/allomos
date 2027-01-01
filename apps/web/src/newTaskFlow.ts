// Create a new task… (Task-A03-galaxy002, approver 2027-01-02): the toolbar's New task button and
// the task group's ＋ New task link both open the same dialog, which hands the person's instructions
// to an AI agent; the agent creates the task in the taskbag, and it goes into backlog first. The
// instruction's opening line is prefilled here, in the interface language (the approver wrote the
// zh-CN line); the person edits it in the dialog. Kept apart from React so it can be tested with
// Node alone (`npm --prefix apps/web test`). Only type imports here: Node strips them.

import type { Language } from "./i18n";

/** The instruction's opening line, prefilled in the interface's language: the person's instructions
 * follow it, and the whole text is editable in the dialog (approver 2027-01-02: exactly this line,
 * then empty space for the instructions). */
export function prefill(language: Language): string {
  return {
    en: "I am about to create a new task. My instructions:\n",
    "zh-CN": "我准备新建一个任务。指示如下：\n",
    ja: "新しいタスクを作ります。指示は次のとおり：\n",
  }[language];
}