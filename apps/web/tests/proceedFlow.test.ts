// Tests for Work on it… (Task-A03-galley051): when a row offers it, and the request Allomos types in.
// Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { canProceed, canTakeOver, edited, proceedRequest, stopped, takeOverRequest, withRunMode, writesBrief } from "../src/proceedFlow.ts";
import type { Task } from "../src/types.ts";

const TB = "../allomos-taskbag/.allomos/taskbag";

const task = (over: Partial<Task>): Task => ({
  id: "A01-41",
  title: "Search finds words in the handoff note",
  area: "A01",
  state: "ready",
  holder: null,
  waiting_on: null,
  next_dependency: null,
  iteration: null,
  handoff_note: null,
  without_human_check: null,
  ...over,
} as Task);

test("Work on it… shows for unheld tasks that are not finished", () => {
  for (const state of ["backlog", "ready", "waiting"] as const) assert.equal(canProceed(task({ state })), true, state);
  for (const state of ["done", "dropped"] as const) assert.equal(canProceed(task({ state })), false, state);
  assert.equal(canProceed(task({ holder: "claude/x" })), false);
  assert.equal(stopped(task({ state: "ready", blocked_by: ["A01-17"], open_blockers: ["A01-17"] })), true);
  assert.equal(stopped(task({ state: "ready", blocked_by: ["A01-17"], open_blockers: [] })), false, "its blockers finished");
  assert.equal(stopped(task({ state: "waiting" })), true);
  assert.equal(stopped(task({ state: "backlog" })), false);
});

test("a ready task's request, word for word", () => {
  assert.equal(
    proceedRequest(task({}), TB, "en", null),
    `Work on task A01-41 ("Search finds words in the handoff note") in this project's taskbag. Run every alm command with --taskbag "../allomos-taskbag/.allomos/taskbag".

1. Claim it before anything else (alm claim A01-41 --as <your session name> --branch <your branch> ...), and share the claim. Start the work only once the push of the claim has succeeded; a taskbag that has no remote, or that Git ignores or does not track, needs no push. If it cannot be pushed after a few tries, do not start: tell me. If the claim is refused, another session got it first: do not work it, tell me. Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on with the later steps.
2. Read it: alm show A01-41 (its description and latest handoff note).
3. Work it in a worktree of its own under the current project's .worktrees/<short-name>, cut from the base branch the claim prints.
4. Report progress with alm label; finish with alm done, or stop with alm release --note.`,
  );
});

test("a backlog task's request makes it ready first", () => {
  assert.equal(
    proceedRequest(task({ id: "A01-44", title: "A task row offers to proceed with an AI agent", state: "backlog" }), TB, "en", null),
    `Work on task A01-44 ("A task row offers to proceed with an AI agent") in this project's taskbag. Run every alm command with --taskbag "../allomos-taskbag/.allomos/taskbag".

1. It is in backlog. I chose Work on it in Allomos, which approves it: make it ready (alm ready A01-44).
2. Claim it before anything else (alm claim A01-44 --as <your session name> --branch <your branch> ...), and share the claim. Start the work only once the push of the claim has succeeded; a taskbag that has no remote, or that Git ignores or does not track, needs no push. If it cannot be pushed after a few tries, do not start: tell me. If the claim is refused, another session got it first: do not work it, tell me. Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on with the later steps.
3. Read it: alm show A01-44 (its description and latest handoff note).
4. Work it in a worktree of its own under the current project's .worktrees/<short-name>, cut from the base branch the claim prints.
5. Report progress with alm label; finish with alm done, or stop with alm release --note.`,
  );
});

test("a blocked task's request asks the person", () => {
  assert.equal(
    proceedRequest(task({ id: "A01-45", title: "Sort by modified keeps the open task in view", state: "ready", blocked_by: ["A01-41"], open_blockers: ["A01-41"] }), TB, "en", null),
    `Look at task A01-45 ("Sort by modified keeps the open task in view") in this project's taskbag. Run every alm command with --taskbag "../allomos-taskbag/.allomos/taskbag".

It cannot start now: it is blocked by A01-41. Do not claim it and do not change it yet.

1. Read it: alm show A01-45 and alm show A01-41.
2. Tell me in plain words why it is stopped and what could be done about it (for example: work A01-41 first, or, if A01-45 should not wait for it after all, take it off its blockers with alm unblock).
3. Ask me what I want you to do with A01-45, and wait for my answer before you change anything.`,
  );
  const two = proceedRequest(task({ id: "A01-45", state: "ready", blocked_by: ["A01-41", "A01-42"], open_blockers: ["A01-41", "A01-42"] }), TB, "en", null);
  assert.match(two, /blocked by A01-41 and A01-42\./);
  assert.match(two, /Read it: alm show A01-45, alm show A01-41 and alm show A01-42\./);
  assert.match(two, /should not wait for them after all, take them off its blockers/);
});

test("a waiting task's request asks the person", () => {
  assert.equal(
    proceedRequest(
      task({ id: "A01-46", title: "The burndown shows a forecast finish date", state: "waiting", waiting_on: "The approver: which week the forecast starts from" }),
      TB,
      "en",
      null,
    ),
    `Look at task A01-46 ("The burndown shows a forecast finish date") in this project's taskbag. Run every alm command with --taskbag "../allomos-taskbag/.allomos/taskbag".

It cannot start now: it is waiting on: The approver: which week the forecast starts from. Do not claim it and do not change it yet.

1. Read it: alm show A01-46.
2. Tell me in plain words why it is stopped and what could be done about it (for example: answer the question it waits on, or ask the person it waits on).
3. Ask me what I want you to do with A01-46, and wait for my answer before you change anything.`,
  );
});

test("Chinese and Japanese requests keep the commands, steps and product name", () => {
  for (const language of ["zh-CN", "ja"] as const) {
    const ready = proceedRequest(task({}), TB, language, null);
    assert.match(ready, /--taskbag "\.\.\/allomos-taskbag\/\.allomos\/taskbag"/);
    assert.match(ready, /alm claim A01-41 --as/);
    assert.match(ready, /\n4\. /);
    const backlog = proceedRequest(task({ state: "backlog" }), TB, language, null);
    assert.match(backlog, /alm ready A01-41/);
    assert.match(backlog, language === "zh-CN" ? /「换肩」/ : /「肩代」/);
    assert.match(backlog, /\n5\. /);
    assert.match(proceedRequest(task({ state: "ready", blocked_by: ["A01-40"], open_blockers: ["A01-40"] }), TB, language, null), /alm show A01-40/);
    assert.match(proceedRequest(task({ state: "waiting", waiting_on: "Pick a week" }), TB, language, null), /Pick a week/);
  }
});

test("a request edited back to Allomos's counts as not edited", () => {
  assert.equal(edited("same", "same"), null);
  assert.equal(edited("mine", "same"), "mine");
});

// Take over… (Task-A01-voyage603): the request for a lost task.
const lostTask = () => task({ id: "A01-50", title: "One", state: "in_progress", holder: "claude/s1" });

test("a lost task's take-over request, word for word", () => {
  assert.equal(
    takeOverRequest(lostTask(), TB, "en", { lostAfter: 30, working: "claude/one" }, null),
    `Take over the lost task A01-50 ("One") in this project's taskbag. Run every alm command with --taskbag "../allomos-taskbag/.allomos/taskbag".

claude/s1 holds it, but has sent no heartbeat for over 30 minutes and has no busy window running: it is lost.

1. Claim it before anything else; that is the takeover (alm claim A01-50 --as <your session name> --branch <your branch> ...), and share the claim. Start the work only once the push of the claim has succeeded; a taskbag that has no remote, or that Git ignores or does not track, needs no push. If it cannot be pushed after a few tries, do not start: tell me. If the claim is refused, another session got it first: do not work it, tell me. Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on with the later steps.
2. Read it: alm show A01-50 (its description and latest handoff note).
3. Go on on its working branch, claude/one: open a worktree of your own for it under the current project's .worktrees/ directory (git worktree add .worktrees/<short-name> claude/one, without -b).
4. Only what was pushed counts: go on from the commits on the working branch and the handoff note. The former session's worktree (the claim prints where) may hold changes it never committed, but that folder is of use only on its own computer: on the same computer, look at them if you need to, but do not change, commit or delete anything there; on another computer, go by the working branch and the handoff note. If unsure, ask me.
5. Report progress with alm label; finish with alm done, or stop with alm release --note.`,
  );
});

test("the take-over request without a recorded working branch, and in each language", () => {
  const en = takeOverRequest(lostTask(), TB, "en", { lostAfter: 45, working: null }, null);
  assert.match(en, /over 45 minutes/);
  assert.match(en, /its working branch \(the claim prints it\)/);
  assert.match(en, /git worktree add \.worktrees\/<short-name> <working branch>, without -b/);
  for (const language of ["zh-CN", "ja"] as const) {
    const r = takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: "claude/one" }, null);
    assert.match(r, /alm claim A01-50 --as/, language);
    assert.match(r, /git worktree add \.worktrees\/<[^>]+> claude\/one/, language);
    assert.match(r, /claude\/s1/, language);
    assert.match(r, /--taskbag "\.\.\/allomos-taskbag\/\.allomos\/taskbag"/, language);
    assert.doesNotMatch(r, /-b claude/, language);
  }
});

// Take over… on a holder that is not lost (Task-A01-rocket260): the person asks, so the request uses --take.
test("Take over… can be offered for a held task that is not finished, in any state", () => {
  for (const state of ["in_progress", "waiting"] as const) assert.equal(canTakeOver(task({ state, holder: "claude/s1" })), true, state);
  for (const state of ["done", "dropped"] as const) assert.equal(canTakeOver(task({ state, holder: "claude/s1" })), false, state);
  assert.equal(canTakeOver(task({ state: "in_progress", holder: null })), false);
});

test("taking over a holder that is not lost, word for word", () => {
  assert.equal(
    takeOverRequest(lostTask(), TB, "en", { lostAfter: null, working: "claude/one" }, null),
    `Take over task A01-50 ("One") in this project's taskbag. Run every alm command with --taskbag "../allomos-taskbag/.allomos/taskbag".

claude/s1 holds it and is not lost: its session may still be at work. I asked for this takeover in Allomos, so you may use --take.

1. Claim it before anything else, with --take; that is the takeover (alm claim A01-50 --take --as <your session name> --branch <your branch> ...), and share the claim. Start the work only once the push of the claim has succeeded; a taskbag that has no remote, or that Git ignores or does not track, needs no push. If it cannot be pushed after a few tries, do not start: tell me. If the claim is refused, another session got it first: do not work it, tell me. Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on with the later steps.
2. Read it: alm show A01-50 (its description and latest handoff note).
3. Go on on its working branch, claude/one: open a worktree of your own for it under the current project's .worktrees/ directory (git worktree add .worktrees/<short-name> claude/one, without -b).
4. Only what was pushed counts: go on from the commits on the working branch and the handoff note. The former session's worktree (the claim prints where) may hold changes it never committed, but that folder is of use only on its own computer: on the same computer, look at them if you need to, but do not change, commit or delete anything there; on another computer, go by the working branch and the handoff note. If unsure, ask me.
5. That session learns of the takeover only the next time it runs alm, so it may still push to the branch until then: get the latest changes before you commit, and if its commits collide with yours, tell me.
6. Report progress with alm label; finish with alm done, or stop with alm release --note.`,
  );
});

test("taking over a holder that is not lost, in Chinese and Japanese, and a lost holder gets no --take", () => {
  for (const language of ["zh-CN", "ja"] as const) {
    const r = takeOverRequest(lostTask(), TB, language, { lostAfter: null, working: "claude/one" }, null);
    assert.match(r, /alm claim A01-50 --take --as/, language);
    assert.match(r, language === "zh-CN" ? /「换肩」/ : /「肩代」/, language);
    assert.match(r, /\n6\. /, language);
    assert.doesNotMatch(r, /null/, language);
  }
  for (const language of ["en", "zh-CN", "ja"] as const) {
    const r = takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: "claude/one" }, null);
    assert.doesNotMatch(r, /--take/, language);
    assert.doesNotMatch(r, /\n6\. /, language);
  }
});

// Saving what the former worktree has not pushed (Task-A01-flag101).
const former = {
  path: "/work/project/.claude/worktrees/one",
  files: [
    { kind: "modified" as const, path: "src/a.ts" },
    { kind: "untracked" as const, path: "notes.md" },
  ],
  commits: [{ hash: "abc1234", subject: "WIP A01-50: half" }],
};

test("a lost task's request with the former worktree's changes saved first, word for word", () => {
  assert.equal(
    takeOverRequest(lostTask(), TB, "en", { lostAfter: 30, working: "claude/one", save: former }, null),
    `Take over the lost task A01-50 ("One") in this project's taskbag. Run every alm command with --taskbag "../allomos-taskbag/.allomos/taskbag".

claude/s1 holds it, but has sent no heartbeat for over 30 minutes and has no busy window running: it is lost.

1. Claim it before anything else; that is the takeover (alm claim A01-50 --as <your session name> --branch <your branch> ...), and share the claim. Start the work only once the push of the claim has succeeded; a taskbag that has no remote, or that Git ignores or does not track, needs no push. If it cannot be pushed after a few tries, do not start: tell me. If the claim is refused, another session got it first: do not work it, tell me. Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on with the later steps.
2. Read it: alm show A01-50 (its description and latest handoff note).
3. I chose "Commit and push these changes for it first" in Allomos, so this once you may change the former holder's worktree: /work/project/.claude/worktrees/one. There, commit the files it has not committed (src/a.ts, notes.md) as one WIP commit (git -C "/work/project/.claude/worktrees/one" add -A, then git -C "/work/project/.claude/worktrees/one" commit -m "WIP: changes saved for claude/s1 before the takeover (A01-50)", with your attribution line), then push the working branch claude/one with the 1 commit it committed but did not push to origin (git -C "/work/project/.claude/worktrees/one" push origin claude/one), and make sure it is not "ahead" (git -C "/work/project/.claude/worktrees/one" status -sb). Apart from that, change or delete nothing there. If the changes you find differ from what I saw in Allomos, ask me first.
4. Go on on its working branch, claude/one: open a worktree of your own for it under the current project's .worktrees/ directory (git worktree add .worktrees/<short-name> claude/one, without -b).
5. Only what was pushed counts: go on from the commits on the working branch and the handoff note. Step 3 pushed what the former session's worktree had not; apart from step 3, do not change, commit or delete anything there. If unsure, ask me.
6. Report progress with alm label; finish with alm done, or stop with alm release --note.`,
  );
});

test("saving first: only commits to push, a forced takeover, each language, and nothing to save", () => {
  const pushOnly = takeOverRequest(lostTask(), TB, "en", { lostAfter: 30, working: "claude/one", save: { ...former, files: [] } }, null);
  assert.doesNotMatch(pushOnly, /add -A/);
  assert.match(pushOnly, /There, push the working branch claude\/one with the 1 commit/);
  const filesOnly = takeOverRequest(lostTask(), TB, "en", { lostAfter: 30, working: "claude/one", save: { ...former, commits: [] } }, null);
  assert.match(filesOnly, /then push the working branch claude\/one to origin/);
  for (const language of ["en", "zh-CN", "ja"] as const) {
    const forced = takeOverRequest(lostTask(), TB, language, { lostAfter: null, working: "claude/one", save: former }, null);
    assert.match(forced, /alm claim A01-50 --take --as/, language);
    assert.match(forced, /\n3\. [^\n]*\/work\/project\/\.claude\/worktrees\/one[^\n]*push origin claude\/one/, language);
    assert.match(forced, /\n7\. /, language);
    assert.match(forced, /src\/a\.ts/, language);
    // Nothing to save, no working branch, or not chosen: the request is as before.
    const plain = takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: "claude/one" }, null);
    assert.equal(takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: "claude/one", save: { ...former, files: [], commits: [] } }, null), plain, language);
    assert.equal(takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: "claude/one", save: null }, null), plain, language);
    assert.doesNotMatch(takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: null, save: former }, null), /worktrees\/one/, language);
  }
  const zh = takeOverRequest(lostTask(), TB, "zh-CN", { lostAfter: 30, working: "claude/one", save: former }, null);
  assert.match(zh, /「先替它提交并推送这些改动」/);
  assert.match(zh, /WIP: 接手前替 claude\/s1 保存的改动（A01-50）/);
  const ja = takeOverRequest(lostTask(), TB, "ja", { lostAfter: 30, working: "claude/one", save: former }, null);
  assert.match(ja, /「先にこれらの変更を代わりにコミットしてプッシュする」/);
});

test("a long file list names thirty files and says how many more", () => {
  const many = { ...former, files: Array.from({ length: 33 }, (_, i) => ({ kind: "modified" as const, path: `f${i}.ts` })) };
  const r = takeOverRequest(lostTask(), TB, "en", { lostAfter: 30, working: "claude/one", save: many }, null);
  assert.match(r, /f29\.ts and 3 more\)/);
  assert.doesNotMatch(r, /f30\.ts/);
});

// Task-A03-elixir571: quiet mode adds the monitor's own paragraph (from `proceed_run_mode`) after
// the request's opening line; normal and a stopped task change nothing.
test("quiet mode puts the run-mode paragraph after the opening line", () => {
  const paragraph = "Run mode: quiet (I chose it in Allomos). Never wait for the person.";
  for (const language of ["en", "zh-CN", "ja"] as const) {
    const ready = proceedRequest(task({}), TB, language, null);
    const withMode = withRunMode(ready, paragraph);
    assert.equal(withMode.slice(0, ready.indexOf("\n\n")), ready.slice(0, ready.indexOf("\n\n")), language);
    assert.ok(withMode.startsWith(`${ready.slice(0, ready.indexOf("\n\n"))}\n\n${paragraph}\n\n`), language);
    assert.ok(withMode.endsWith(ready.slice(ready.indexOf("\n\n") + 2)), language);
    // Normal (and a stopped task, whose request is not built here): the request as it is.
    assert.equal(withRunMode(ready, null), ready, language);
    assert.equal(withRunMode(ready, ""), ready, language);
    // A takeover request keeps its own steps.
    const over = withRunMode(takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: "claude/one" }, null), paragraph);
    assert.ok(over.includes("alm show A01-50") && over.split("\n\n")[1] === paragraph, language);
  }
  // A request without a blank line still gets the paragraph, appended.
  assert.equal(withRunMode("Do it.", paragraph), `Do it.\n\n${paragraph}`);
});

test("the claim comes before reading in every language", () => {
  for (const language of ["en", "zh-CN", "ja"] as const) {
    for (const state of ["ready", "backlog"] as const) {
      const text = proceedRequest(task({ state }), TB, language, null);
      assert.ok(text.indexOf("alm claim A01-41") < text.indexOf("alm show A01-41"), `${language} ${state}`);
      if (state === "backlog") assert.ok(text.indexOf("alm ready A01-41") < text.indexOf("alm claim A01-41"), language);
    }
    for (const lostAfter of [30, null]) {
      const text = takeOverRequest(lostTask(), TB, language, { lostAfter, working: "claude/one" }, null);
      assert.ok(text.indexOf("alm claim A01-50") < text.indexOf("alm show A01-50"), `${language} ${lostAfter}`);
    }
  }
});

test("work starts once the claim is pushed, in every language", () => {
  const says = { en: ["push of the claim has succeeded", "has no remote"], "zh-CN": ["认领推送成功后才开工", "没连远程"], ja: ["プッシュが成功してから", "リモートがない"] };
  for (const language of ["en", "zh-CN", "ja"] as const) {
    const texts = [
      proceedRequest(task({}), TB, language, null),
      proceedRequest(task({ state: "backlog" }), TB, language, null),
      takeOverRequest(lostTask(), TB, language, { lostAfter: 30, working: "claude/one" }, null),
    ];
    for (const text of texts) for (const words of says[language]) assert.ok(text.includes(words), `${language}: ${words}`);
  }
});

// Task-A03-iron206: when the app wrote the task's instruction file before the claim, the request
// names its path directly instead of the file alm claim prints; a blocked or waiting task's
// request is the same either way (no file is written for it).
const BRIEF = "../allomos-taskbag/.allomos/taskbag/.tmp-briefs/A01-41.json";

test("the request names the instruction file's path directly, in every language", () => {
  for (const language of ["en", "zh-CN", "ja"] as const) {
    const ready = proceedRequest(task({}), TB, language, BRIEF);
    assert.ok(ready.includes(BRIEF), language);
    assert.doesNotMatch(ready, /alm claim A01-41/, language);
    const backlog = proceedRequest(task({ state: "backlog" }), TB, language, BRIEF);
    assert.ok(backlog.includes(BRIEF), language);
    assert.ok(backlog.indexOf("alm ready A01-41") < backlog.indexOf(BRIEF), language);
  }
  const en = proceedRequest(task({}), TB, "en", BRIEF);
  assert.match(en, /first read the task instructions file at \.\.\/allomos-taskbag\/\.allomos\/taskbag\/\.tmp-briefs\/A01-41\.json and follow it/);
  assert.doesNotMatch(en, /path alm claim prints/);
  const zh = proceedRequest(task({}), TB, "zh-CN", BRIEF);
  assert.match(zh, /先读任务说明文件 \.\.\/allomos-taskbag\/\.allomos\/taskbag\/\.tmp-briefs\/A01-41\.json，照它执行/);
  const ja = proceedRequest(task({}), TB, "ja", BRIEF);
  assert.match(ja, /まずタスク説明ファイル \.\.\/allomos-taskbag\/\.allomos\/taskbag\/\.tmp-briefs\/A01-41\.json を読み、それに従ってください/);
});

test("a take-over request with the file's path keeps --take for a holder that is not lost", () => {
  const held = takeOverRequest(lostTask(), TB, "en", { lostAfter: null, working: "claude/one" }, BRIEF);
  assert.ok(held.includes(BRIEF));
  assert.match(held, /--take/);
  const lost = takeOverRequest(lostTask(), TB, "en", { lostAfter: 30, working: "claude/one" }, BRIEF);
  assert.ok(lost.includes(BRIEF));
  assert.doesNotMatch(lost, /--take/);
});

test("a blocked or waiting task's request is the same with or without the file's path", () => {
  const blocked = task({ id: "A01-45", state: "ready", blocked_by: ["A01-40"], open_blockers: ["A01-40"] });
  for (const language of ["en", "zh-CN", "ja"] as const) {
    assert.equal(proceedRequest(blocked, TB, language, BRIEF), proceedRequest(blocked, TB, language, null), language);
    const waiting = task({ state: "waiting", waiting_on: "Pick a week" });
    assert.equal(proceedRequest(waiting, TB, language, BRIEF), proceedRequest(waiting, TB, language, null), language);
  }
  // Task-A03-iron206: a blocked or waiting task writes no instruction file — the dialog writes
  // one only for a task that can start now.
  assert.equal(writesBrief(stopped(blocked)), false, "blocked");
  assert.equal(writesBrief(stopped(task({ state: "waiting", waiting_on: "Pick a week" }))), false, "waiting");
  assert.equal(writesBrief(stopped(task({}))), true, "ready");
  assert.equal(writesBrief(stopped(task({ state: "backlog" }))), true, "backlog");
});
