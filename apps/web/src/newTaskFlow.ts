// Create a new task… (Task-A03-galaxy002, approver 2027-01-02): the toolbar's New task button and
// the task group's ＋ New task link both open the same dialog, which hands the person's instructions
// to an AI agent; the agent creates the task in the taskbag, and it goes into backlog first. The
// instruction's opening line is prefilled here, in the interface language (the approver wrote the
// zh-CN line); the person edits it in the dialog.
// The request (Task-A03-puppy689, approver 2027-01-02): the confirm button now sends the request
// the Work on it… mechanism builds — the taskbag parameter, the claim step, the worktree and the
// progress and finish steps, all from the same sources as `proceedRequest` — with the person's
// instructions in place of an existing task: there is no task yet, so the agent creates it first
// (`alm guide tasks`, then `alm add task`), claims it, reads the instruction file the claim prints
// and works on it. Kept apart from React so it can be tested with Node alone (`npm --prefix apps/web test`).
// Only type imports here: Node strips them.

import type { Language } from "./i18n";
import { claimStep, finishStep, worktreeStep } from "./proceedFlow.ts";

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

/** What stands for the new task's ID in the request and in the run-mode paragraph: the ID does not
 * exist until the agent creates the task, so both name it by this placeholder in the interface's
 * language (Task-A03-puppy689). */
export function newTaskId(language: Language): string {
  return {
    en: "<the new task's ID>",
    "zh-CN": "<新建任务的 ID>",
    ja: "<新しいタスクの ID>",
  }[language];
}

/** The request Allomos types in for a new task: the taskbag parameter, then the person's
 * instructions verbatim (edited or not — the approver, 2027-01-02), then the same steps Work on it…
 * sends, one source each (`claimStep`, `worktreeStep`, `finishStep` from `proceedFlow`), with the
 * new task's ID standing in for a task that does not exist yet. `taskbag` as in `proceedRequest`.
 * The claim step gets no `brief`: the app cannot write the instruction file before the task exists,
 * so the request tells the agent to read the file the claim prints — the same file. */
export function newTaskRequest(instruction: string, taskbag: string, language: Language): string {
  const id = newTaskId(language);
  const tb = `--taskbag "${taskbag}"`;
  if (language === "zh-CN") {
    return `请新建一个任务，然后做它：这个任务袋里还没有这个任务，任务的内容就是我的指示。每条 alm 命令都加上 ${tb}。

我的指示：
${instruction}

1. 建任务：先读 alm guide tasks，照它用 alm add task 建这个任务，标题和内容都从我的指示来。记下它拿到的 ID，下面的 ${id} 就是指它。新任务在储备里，不要把它设为就绪：批准人在「换肩」里批。
2. ${claimStep(id, false, false, null, language)}
3. 阅读：alm show ${id}（它的说明和最新的交接）。
4. ${worktreeStep(language)}
5. ${finishStep(language)}`;
  }
  if (language === "ja") {
    return `タスクをひとつ作って、それからそのタスクを進めてください：このタスクバッグにはまだこのタスクはなく、タスクの内容は私の指示です。alm コマンドはすべて ${tb} を付けて実行してください。

私の指示：
${instruction}

1. タスクを作る：まず alm guide tasks を読み、それに従って alm add task でこのタスクを作ってください。タイトルと内容は私の指示から取ります。得られた ID を控えてください：手順の ${id} はそれを指します。新しいタスクはバックログにあります：準備完了にしないでください。承認者が「肩代」で承認します。
2. ${claimStep(id, false, false, null, language)}
3. 読む：alm show ${id}（説明と最新の引き継ぎ）。
4. ${worktreeStep(language)}
5. ${finishStep(language)}`;
  }
  return `Create a new task and then work on it: this taskbag has no such task yet, and the task's content is my instructions. Run every alm command with ${tb}.

My instructions:
${instruction}

1. Create the task: read alm guide tasks first and follow it, and use alm add task; its title and description come from my instructions. Note the ID it gets: ${id} below stands for that ID. The new task is in backlog: do not make it ready, the approver approves it in Allomos.
2. ${claimStep(id, false, false, null, language)}
3. Read it: alm show ${id} (its description and latest handoff note).
4. ${worktreeStep(language)}
5. ${finishStep(language)}`;
}