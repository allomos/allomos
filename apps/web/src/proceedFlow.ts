// Work on it… (Task-A03-galley051, approver 2026-11-03; named Proceed… until the approver renamed it,
// 2026-11-04): a task no session holds can be handed to an
// AI agent from its row. Allomos opens the agent with a request typed in: claim the task and work
// it, or, when it cannot start now (blocked, waiting), tell the person why and ask what to do. A
// backlog task is approved by choosing Open, so its request makes it ready first. The request is
// written here, in the interface language; the person may edit it for this one time.

import type { Language } from "./i18n";
import type { Task } from "./types";

/** Whether the row offers Work on it…: no session holds the task, and it is not finished. */
export function canProceed(task: Task): boolean {
  return !task.holder && task.state !== "done" && task.state !== "dropped";
}

/** Whether Take over… can be offered (Task-A01-rocket260, decision 0022 § 6): a session holds the
 * task and it is not finished, lost or not. */
export function canTakeOver(task: Task): boolean {
  return !!task.holder && task.state !== "done" && task.state !== "dropped";
}

/** Blocked (decision 0026: one of its blockers has not finished, as stopFlow's markBlocked worked
 * out; not a state). */
function blocked(task: Task): boolean {
  return (task.open_blockers?.length ?? 0) > 0;
}

/** Blocked or waiting: the agent cannot start, so it asks the person what to do instead. */
export function stopped(task: Task): boolean {
  return blocked(task) || task.state === "waiting";
}

/** Whether opening the dialog for a task writes its instruction file under the taskbag before the
 * claim (Task-A03-iron206): a task that cannot start now — blocked or waiting, `ask` — writes no
 * file; its request asks the person first, and a file left unregistered is swept when the task is
 * done or dropped. */
export function writesBrief(ask: boolean): boolean {
  return !ask;
}

/** `items` joined as a sentence lists them: "A", "A and B", "A, B and C" (in each language). */
function joined(items: string[], language: Language): string {
  const and = { en: " and ", "zh-CN": "和", ja: "と" }[language];
  const comma = { en: ", ", "zh-CN": "、", ja: "、" }[language];
  if (items.length <= 1) return items.join("");
  return items.slice(0, -1).join(comma) + and + items[items.length - 1];
}

/** The request's claim step. With `brief` (Task-A03-iron206) the instruction file already exists
 * before the claim, so the step names its path directly and leaves the claim procedure to the
 * file — the rules inside carry the whole procedure (`--as`, `--branch`, `--working`, session
 * information, push before work, a refused claim means skip). `takeover` marks the request as a
 * takeover (its claim is the takeover); `take` adds `--take` (Task-A01-rocket260). Without `brief`
 * the step falls back to the file `alm claim` prints — the same file, written at the claim.
 * Shared with Create a new task… (Task-A03-puppy689), which passes the placeholder its request
 * names for the task the agent is about to create. Returns the step's text; the caller numbers it. */
export function claimStep(
  id: string,
  takeover: boolean,
  take: boolean,
  brief: string | null,
  language: Language,
): string {
  const flag = take ? " --take" : "";
  if (language === "zh-CN") {
    if (brief) {
      return `先认领，再做别的：先读任务说明文件 ${brief}，照它执行${take ? "，认领时带上 --take，这就是接手" : takeover ? "，这就是接手" : ""}；认领推送成功后才开工。`;
    }
    return `先认领，再做别的：认领它${take ? "，带上 --take" : ""}${takeover ? "，这就是接手" : ""}（alm claim ${id}${flag} --as <你的会话名> --branch <你的分支> ...），并把认领分享出去。认领推送成功后才开工；任务袋没连远程、被 Git 忽略或没用 Git 时，不用推送。试几次仍推送不了，就先不开工，告诉我。认领被拒绝，就是别的会话先拿到了：不要做它，告诉我。认领成功后，先读 alm claim 打印路径的任务说明文件，照它执行，再继续后面的步骤。`;
  }
  if (language === "ja") {
    if (brief) {
      return `ほかのことより先に、引き受けてください：まずタスク説明ファイル ${brief} を読み、それに従ってください${take ? "（--take を付けて、これが引き継ぎになります）" : takeover ? "。それが引き継ぎになります" : ""}；引き受けのプッシュが成功してから作業を始めてください。`;
    }
    return `ほかのことより先に、${take ? "--take を付けて" : ""}引き受けてください${takeover ? "。それが引き継ぎになります" : ""}（alm claim ${id}${flag} --as <あなたのセッション名> --branch <あなたのブランチ> ...）。その引き受けを共有してください。引き受けのプッシュが成功してから作業を始めてください。タスクバッグにリモートがない、Git に無視されている、または Git を使っていないときは、プッシュはいりません。何度か試してもプッシュできないときは、始めずに私に知らせてください。断られたら、別のセッションが先に引き受けています：進めずに私に知らせてください。引き受けに成功したら、まず alm claim が表示するパスのタスク説明ファイルを読み、それに従ってから後の手順へ進みます。`;
  }
  if (brief) {
    return `Claim it before anything else: first read the task instructions file at ${brief} and follow it${take ? ", with --take — that is the takeover" : takeover ? "; that is the takeover" : ""}; start the work only once the claim has been pushed.`;
  }
  return `Claim it before anything else${take ? ", with --take" : ""}${takeover ? "; that is the takeover" : ""} (alm claim ${id}${flag} --as <your session name> --branch <your branch> ...), and share the claim. Start the work only once the push of the claim has succeeded; a taskbag that has no remote, or that Git ignores or does not track, needs no push. If it cannot be pushed after a few tries, do not start: tell me. If the claim is refused, another session got it first: do not work it, tell me. Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on with the later steps.`;
}

/** The request's worktree step: a worktree of its own under the current project's `.worktrees/`,
 * cut from the base branch the claim prints. One source shared with Create a new task…
 * (Task-A03-puppy689); the caller numbers it. */
export function worktreeStep(language: Language): string {
  return {
    en: "Work it in a worktree of its own under the current project's .worktrees/<short-name>, cut from the base branch the claim prints.",
    "zh-CN": "在当前项目路径的 .worktrees/<短名> 工作树里做，工作树从认领时列出的基础分支切出。",
    ja: "現在のプロジェクト直下の .worktrees/<短い名前> ワークツリーで作業してください。ワークツリーは、引き受けたときに表示されるベースブランチから作ります。",
  }[language];
}

/** The request's progress and finish step: `alm label` as it goes, `alm done` when finished,
 * `alm release --note` when it stops. One source shared with Create a new task…
 * (Task-A03-puppy689); the caller numbers it. */
export function finishStep(language: Language): string {
  return {
    en: "Report progress with alm label; finish with alm done, or stop with alm release --note.",
    "zh-CN": "用 alm label 报告进度；做完用 alm done，中途停下用 alm release --note。",
    ja: "進み具合は alm label で知らせ、終わったら alm done、途中でやめるなら alm release --note を使ってください。",
  }[language];
}

/** The request Allomos types in for `task`; `taskbag` is the taskbag's path as the agent, working
 * in the project folder, should pass it to `--taskbag`. `brief` (Task-A03-iron206) is the path of
 * the task's instruction file the app already wrote before the claim — the request names it
 * directly; null while it is being read or when reading it failed, and then the request falls back
 * to the file `alm claim` prints, the same file. */
export function proceedRequest(
  task: Task,
  taskbag: string,
  language: Language,
  brief: string | null,
): string {
  const id = task.id;
  const blockers = task.open_blockers ?? [];
  const tb = `--taskbag "${taskbag}"`;
  if (language === "zh-CN") {
    if (blocked(task)) {
      const by = joined(blockers, language);
      return `请看看这个项目任务袋里的任务 ${id}（“${task.title}”）。每条 alm 命令都加上 ${tb}。

它现在不能开始：它受阻于 ${by}。先不要认领它，也先不要改动它。

1. 阅读：${["alm show " + id, ...blockers.map((b) => "alm show " + b)].join("、")}。
2. 用平常的话告诉我它为什么停下，以及可以怎么处理（例如：先做 ${by}；如果不必再等 ${by}，就用 alm unblock 把它从 ${id} 的前置任务里去掉）。
3. 问我想让你怎么处理 ${id}，在我回答之前不要改动任何东西。`;
    }
    if (task.state === "waiting") {
      return `请看看这个项目任务袋里的任务 ${id}（“${task.title}”）。每条 alm 命令都加上 ${tb}。

它现在不能开始：它在等待：${task.waiting_on ?? ""}。先不要认领它，也先不要改动它。

1. 阅读：alm show ${id}。
2. 用平常的话告诉我它为什么停下，以及可以怎么处理（例如：回答它在等的问题，或去问它在等的人）。
3. 问我想让你怎么处理 ${id}，在我回答之前不要改动任何东西。`;
    }
    const backlog = task.state === "backlog";
    const n = backlog ? 3 : 2;
    return `请执行这个项目任务袋里的任务 ${id}（“${task.title}”）。每条 alm 命令都加上 ${tb}。

${backlog ? `1. 它在储备中。我在「换肩」里选了「执行」，这就是批准：先把它设为就绪（alm ready ${id}）。\n` : ""}${n - 1}. ${claimStep(id, false, false, brief, language)}
${n}. 阅读：alm show ${id}（它的说明和最新的交接）。
${n + 1}. ${worktreeStep(language)}
${n + 2}. ${finishStep(language)}`;
  }
  if (language === "ja") {
    if (blocked(task)) {
      const by = joined(blockers, language);
      return `このプロジェクトのタスクバッグにあるタスク ${id}（「${task.title}」）を見てください。alm コマンドはすべて ${tb} を付けて実行してください。

今は始められません：${by} に止められています。まだ引き受けず、変更もしないでください。

1. 読む：${["alm show " + id, ...blockers.map((b) => "alm show " + b)].join("、")}。
2. なぜ止まっているのか、どうすればよいか（例：先に ${by} を進める。${by} を待たなくてよければ、alm unblock で ${id} のブロック元から外す）を、わかりやすい言葉で教えてください。
3. ${id} をどうしてほしいか私に聞き、私が答えるまで何も変更しないでください。`;
    }
    if (task.state === "waiting") {
      return `このプロジェクトのタスクバッグにあるタスク ${id}（「${task.title}」）を見てください。alm コマンドはすべて ${tb} を付けて実行してください。

今は始められません：次のことを待っています：${task.waiting_on ?? ""}。まだ引き受けず、変更もしないでください。

1. 読む：alm show ${id}。
2. なぜ止まっているのか、どうすればよいか（例：待っている質問に答える。待っている相手に聞く）を、わかりやすい言葉で教えてください。
3. ${id} をどうしてほしいか私に聞き、私が答えるまで何も変更しないでください。`;
    }
    const backlog = task.state === "backlog";
    const n = backlog ? 3 : 2;
    return `このプロジェクトのタスクバッグにあるタスク ${id}（「${task.title}」）を進めてください。alm コマンドはすべて ${tb} を付けて実行してください。

${backlog ? `1. このタスクはバックログにあります。私が「肩代」で「取りかかる」を選んだので、これは承認です：まず準備完了にしてください（alm ready ${id}）。\n` : ""}${n - 1}. ${claimStep(id, false, false, brief, language)}
${n}. 読む：alm show ${id}（説明と最新の引き継ぎ）。
${n + 1}. ${worktreeStep(language)}
${n + 2}. ${finishStep(language)}`;
  }
  if (blocked(task)) {
    const by = joined(blockers, language);
    return `Look at task ${id} ("${task.title}") in this project's taskbag. Run every alm command with ${tb}.

It cannot start now: it is blocked by ${by}. Do not claim it and do not change it yet.

1. Read it: ${joined(["alm show " + id, ...blockers.map((b) => "alm show " + b)], language)}.
2. Tell me in plain words why it is stopped and what could be done about it (for example: work ${by} first, or, if ${id} should not wait for ${blockers.length > 1 ? "them" : "it"} after all, take ${blockers.length > 1 ? "them" : "it"} off its blockers with alm unblock).
3. Ask me what I want you to do with ${id}, and wait for my answer before you change anything.`;
  }
  if (task.state === "waiting") {
    return `Look at task ${id} ("${task.title}") in this project's taskbag. Run every alm command with ${tb}.

It cannot start now: it is waiting on: ${task.waiting_on ?? ""}. Do not claim it and do not change it yet.

1. Read it: alm show ${id}.
2. Tell me in plain words why it is stopped and what could be done about it (for example: answer the question it waits on, or ask the person it waits on).
3. Ask me what I want you to do with ${id}, and wait for my answer before you change anything.`;
  }
  const backlog = task.state === "backlog";
  const n = backlog ? 3 : 2;
  return `Work on task ${id} ("${task.title}") in this project's taskbag. Run every alm command with ${tb}.

${backlog ? `1. It is in backlog. I chose Work on it in Allomos, which approves it: make it ready (alm ready ${id}).\n` : ""}${n - 1}. ${claimStep(id, false, false, brief, language)}
${n}. Read it: alm show ${id} (its description and latest handoff note).
${n + 1}. ${worktreeStep(language)}
${n + 2}. ${finishStep(language)}`;
}

/** The person's edited request, or null when it says the same as Allomos's (then it is not edited). */
export function edited(text: string, original: string): string | null {
  return text === original ? null : text;
}

/** The quiet-mode paragraph (Task-A03-elixir571), as the desktop command `proceed_run_mode` words
 * it — the automatic monitor's own wording, so the task list and monitoring say the same thing
 * about a mode. Added to the request as a block of its own, after its opening line: the place the
 * monitor puts it. A null or empty `paragraph` leaves the request as it is (normal mode, or a
 * stopped task, whose request is the one that asks the person). */
export function withRunMode(request: string, paragraph: string | null): string {
  if (!paragraph) return request;
  const at = request.indexOf("\n\n");
  if (at === -1) return `${request}\n\n${paragraph}`;
  return `${request.slice(0, at + 2)}${paragraph}\n\n${request.slice(at + 2)}`;
}

/** Take over… (Task-A01-voyage603): what the request needs besides the task. */
export interface TakeOver {
  /** The lost limit that applied, in minutes; null when the holder is not lost and the person asks
   * for the takeover anyway (Task-A01-rocket260). */
  lostAfter: number | null;
  /** The task's working branch, as the history records it; null when none is recorded. */
  working: string | null;
  /** Set when the person chose to have the former worktree's changes committed and pushed first
   * (Task-A01-flag101): that worktree as the dialog listed it. */
  save?: FormerWorktree | null;
}

/** The former holder's worktree on this computer and what it has not pushed (Task-A01-flag101),
 * as the desktop app reads it (`former_worktree`). */
export interface FormerWorktree {
  path: string;
  files: { kind: "modified" | "added" | "untracked" | "deleted"; path: string }[];
  commits: { hash: string; subject: string }[];
}

/** Whether the former worktree holds anything not pushed. */
export function hasUnpushed(w: FormerWorktree): boolean {
  return w.files.length > 0 || w.commits.length > 0;
}

/** How many files the request names before it says how many more there are. */
const NAMED_FILES = 30;

/** The files the request names, joined: at most `NAMED_FILES`, then how many more. */
function fileList(w: FormerWorktree, language: Language): string {
  const names = w.files.slice(0, NAMED_FILES).map((f) => f.path);
  const more = w.files.length - names.length;
  const sep = language === "en" ? ", " : "、";
  const tail = more > 0 ? { en: ` and ${more} more`, "zh-CN": `，另外还有 ${more} 个`, ja: `、ほか ${more} 件` }[language] : "";
  return names.join(sep) + tail;
}

/** The step that commits and pushes what the former worktree holds (Task-A01-flag101), numbered `n`;
 * empty when nothing is to be saved. */
function saveStep(n: number, id: string, holder: string, working: string, w: FormerWorktree, language: Language): string {
  const at = `git -C "${w.path}"`;
  const files = w.files.length > 0;
  const commits = w.commits.length;
  if (language === "zh-CN") {
    const commit = files
      ? `把没提交的文件（${fileList(w, language)}）作为一个 WIP 提交（${at} add -A，然后 ${at} commit -m "WIP: 接手前替 ${holder} 保存的改动（${id}）"，带上你的署名行），`
      : "";
    const with_ = commits > 0 ? `连同已提交但没推送的 ${commits} 个提交，` : "";
    return `${n}. 我在「换肩」里选了「先替它提交并推送这些改动」，所以这一次你可以改动前一个持有者的工作树：${w.path}。在那里${commit}${with_}把工作分支 ${working} 推送到 origin（${at} push origin ${working}），并确认没有「ahead」（${at} status -sb）。此外不要改动、删除那里的任何东西。你看到的改动和我在「换肩」里看到的不一样时，先问我。
`;
  }
  if (language === "ja") {
    const commit = files
      ? `コミットされていないファイル（${fileList(w, language)}）を一つの WIP コミットにし（${at} add -A、続けて ${at} commit -m "WIP: 引き継ぎ前に ${holder} の代わりに保存した変更（${id}）"、あなたの署名行を付けて）、`
      : "";
    const with_ = commits > 0 ? `コミット済みでまだプッシュされていない ${commits} 件のコミットとともに、` : "";
    return `${n}. 私が「肩代」で「先にこれらの変更を代わりにコミットしてプッシュする」を選んだので、今回は前の持ち主のワークツリーを変更してかまいません：${w.path}。そこで${commit}${with_}作業ブランチ ${working} を origin にプッシュし（${at} push origin ${working}）、「ahead」がないことを確かめてください（${at} status -sb）。それ以外は、そこにあるものを変更・削除しないでください。見つかった変更が私が「肩代」で見たものと違うときは、先に私に聞いてください。
`;
  }
  const commit = files
    ? `commit the files it has not committed (${fileList(w, language)}) as one WIP commit (${at} add -A, then ${at} commit -m "WIP: changes saved for ${holder} before the takeover (${id})", with your attribution line), then `
    : "";
  const with_ = commits > 0 ? ` with the ${commits} commit${commits > 1 ? "s" : ""} it committed but did not push` : "";
  return `${n}. I chose "Commit and push these changes for it first" in Allomos, so this once you may change the former holder's worktree: ${w.path}. There, ${commit}push the working branch ${working}${with_} to origin (${at} push origin ${working}), and make sure it is not "ahead" (${at} status -sb). Apart from that, change or delete nothing there. If the changes you find differ from what I saw in Allomos, ask me first.
`;
}

/** The request Allomos types in to take a lost task over (Task-A01-voyage603): claiming a lost task
 * is the takeover (Task-A01-sign613); the work goes on on the task's working branch; the former
 * holder's worktree may hold changes it never committed, which the new session looks at but leaves
 * alone. A holder that is not lost (Task-A01-rocket260) needs `--take`, which the request says the
 * person asked for, and may still be at work, so the new session is told to expect its pushes.
 * `taskbag` as in `proceedRequest`; `brief` as in `proceedRequest` (Task-A03-iron206). */
export function takeOverRequest(
  task: Task,
  taskbag: string,
  language: Language,
  take: TakeOver,
  brief: string | null,
): string {
  const id = task.id;
  const holder = task.holder ?? "";
  const tb = `--taskbag "${taskbag}"`;
  const w = take.working;
  const held = take.lostAfter === null;
  // Saving needs the working branch and something to save (Task-A01-flag101).
  const save = w && take.save && hasUnpushed(take.save) ? take.save : null;
  const n = save ? 4 : 3;
  if (language === "zh-CN") {
    return `请接手这个项目任务袋里${held ? "的" : "失联的"}任务 ${id}（“${task.title}”）。每条 alm 命令都加上 ${tb}。

${held ? `它由 ${holder} 持有，没有失联：原会话可能还在工作。这次接手是我在「换肩」里要求的，所以可以用 --take。` : `它由 ${holder} 持有，但超过 ${take.lostAfter} 分钟没有心跳，也没有未到期的忙碌窗口：它失联了。`}

1. ${claimStep(id, true, held, brief, language)}
2. 阅读：alm show ${id}（它的说明和最新的交接）。
${save ? saveStep(3, id, holder, w!, save, language) : ""}${n}. 在原工作分支${w ? ` ${w}` : "（认领时列出）"}上继续：在当前项目路径的 .worktrees/ 下为它开一个你自己的工作树（git worktree add .worktrees/<短名> ${w ?? "<工作分支>"}，不带 -b）。
${n + 1}. 只有推送过的东西才算数：从工作分支上的提交和交接说明接着做。${save ? `前一个会话的工作树里没推送的改动，第 3 步已经推送；除了第 3 步，不要改动、提交或删除那里的东西。` : `前一个会话的工作树（认领时列出）里可能有它没提交的改动，但那个文件夹只在它所在的电脑上有用：在同一台电脑上可以去看，但不要改动、提交或删除那里的东西；在另一台电脑上就看工作分支和交接说明。`}拿不准就问我。
${held ? `${n + 2}. 原会话要到下一次运行 alm 才知道任务被接手，在这之前它可能还会往这个分支推送：提交前先取最新的改动；如果它的提交和你的冲突，告诉我。\n${n + 3}` : `${n + 2}`}. 用 alm label 报告进度；做完用 alm done，中途停下用 alm release --note。`;
  }
  if (language === "ja") {
    return `このプロジェクトのタスクバッグにある${held ? "" : "応答なしの"}タスク ${id}（「${task.title}」）を引き継いでください。alm コマンドはすべて ${tb} を付けて実行してください。

${held ? `${holder} が引き受けていて、応答なしではありません：元のセッションはまだ作業中かもしれません。この引き継ぎは私が「肩代」で頼んだものなので、--take を使ってかまいません。` : `${holder} が引き受けていますが、${take.lostAfter} 分を超えてハートビートがなく、作業中の期間もありません：応答なしです。`}

1. ${claimStep(id, true, held, brief, language)}
2. 読む：alm show ${id}（説明と最新の引き継ぎ）。
${save ? saveStep(3, id, holder, w!, save, language) : ""}${n}. 元の作業ブランチ${w ? ` ${w}` : "（引き受けたときに表示されます）"}で続けてください：現在のプロジェクト直下の .worktrees/ 配下に自分専用のワークツリーを作ります（git worktree add .worktrees/<短い名前> ${w ?? "<作業ブランチ>"}、-b なし）。
${n + 1}. プッシュされたものだけが引き継げます：作業ブランチのコミットと引き継ぎメモから続けてください。${save ? `前のセッションのワークツリーにあったまだプッシュされていない変更は、手順 3 でプッシュ済みです。手順 3 のほかは、そこにあるものを変更・コミット・削除しないでください。` : `前のセッションのワークツリー（引き受けたときに表示されます）にはコミットされていない変更があるかもしれませんが、そのフォルダーが役に立つのは同じコンピューターの上だけです。同じコンピューターでは見てもかまいませんが、そこにあるものを変更・コミット・削除しないでください。別のコンピューターでは作業ブランチと引き継ぎメモを見てください。`}迷ったら私に聞いてください。
${held ? `${n + 2}. 元のセッションは次に alm を実行するまで引き継がれたことを知らないので、それまでこのブランチにプッシュするかもしれません：コミットの前に最新の変更を取り込み、そのコミットとぶつかったら私に教えてください。\n${n + 3}` : `${n + 2}`}. 進み具合は alm label で知らせ、終わったら alm done、途中でやめるなら alm release --note を使ってください。`;
  }
  return `Take over ${held ? "" : "the lost "}task ${id} ("${task.title}") in this project's taskbag. Run every alm command with ${tb}.

${held ? `${holder} holds it and is not lost: its session may still be at work. I asked for this takeover in Allomos, so you may use --take.` : `${holder} holds it, but has sent no heartbeat for over ${take.lostAfter} minutes and has no busy window running: it is lost.`}

1. ${claimStep(id, true, held, brief, language)}
2. Read it: alm show ${id} (its description and latest handoff note).
${save ? saveStep(3, id, holder, w!, save, language) : ""}${n}. Go on on its working branch${w ? `, ${w}` : " (the claim prints it)"}: open a worktree of your own for it under the current project's .worktrees/ directory (git worktree add .worktrees/<short-name> ${w ?? "<working branch>"}, without -b).
${n + 1}. Only what was pushed counts: go on from the commits on the working branch and the handoff note. ${save ? `Step 3 pushed what the former session's worktree had not; apart from step 3, do not change, commit or delete anything there.` : `The former session's worktree (the claim prints where) may hold changes it never committed, but that folder is of use only on its own computer: on the same computer, look at them if you need to, but do not change, commit or delete anything there; on another computer, go by the working branch and the handoff note.`} If unsure, ask me.
${held ? `${n + 2}. That session learns of the takeover only the next time it runs alm, so it may still push to the branch until then: get the latest changes before you commit, and if its commits collide with yours, tell me.\n${n + 3}` : `${n + 2}`}. Report progress with alm label; finish with alm done, or stop with alm release --note.`;
}
