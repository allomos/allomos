// Tests for the create-a-new-task instruction's opening line (Task-A03-galaxy002) and for the
// request its confirm button sends (Task-A03-puppy689). Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { newTaskId, newTaskRequest, prefill } from "../src/newTaskFlow.ts";
import { finishStep, proceedRequest, worktreeStep, withRunMode } from "../src/proceedFlow.ts";
import type { Task } from "../src/types.ts";

const TB = "../allomos-taskbag/.allomos/taskbag";

const existing = {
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
} as Task;

const LANGUAGES = ["en", "zh-CN", "ja"] as const;

test("the instruction's opening line is prefilled in each interface language", () => {
  assert.equal(prefill("zh-CN"), "我准备新建一个任务。指示如下：\n");
  assert.equal(prefill("en"), "I am about to create a new task. My instructions:\n");
  assert.equal(prefill("ja"), "新しいタスクを作ります。指示は次のとおり：\n");
});

test("the prefilled line is one line, and the space below it stays empty for the instructions", () => {
  for (const language of ["en", "zh-CN", "ja"] as const) {
    const lines = prefill(language).split("\n");
    assert.equal(lines.length, 2, `${language}: one line and empty space`);
    assert.ok(lines[0].length > 0, `${language}: the line has words`);
    assert.equal(lines[1], "", `${language}: the space below is empty`);
  }
});

test("each language's opening line differs from the others", () => {
  assert.notEqual(prefill("zh-CN"), prefill("en"));
  assert.notEqual(prefill("ja"), prefill("en"));
  assert.notEqual(prefill("zh-CN"), prefill("ja"));
});

// Task-A03-puppy689: the confirm button sends the request the Work on it… mechanism builds.

test("the new task's request carries the taskbag parameter and every step, in each language", () => {
  for (const language of LANGUAGES) {
    const text = newTaskRequest(prefill(language), TB, language);
    assert.match(text, new RegExp(`--taskbag "\\.\\./allomos-taskbag/\\.allomos/taskbag"`), language);
    assert.match(text, /alm guide tasks/, language);
    assert.match(text, /alm add task/, language);
    assert.match(text, /alm claim/, language);
    assert.match(text, /alm show/, language);
    assert.match(text, /\.worktrees\//, language);
    assert.match(text, /alm label/, language);
    assert.match(text, /alm done/, language);
    assert.match(text, /alm release --note/, language);
    assert.ok(text.includes(newTaskId(language)), language);
  }
});

test("the new task's request takes the steps from the same source as Work on it…", () => {
  for (const language of LANGUAGES) {
    const text = newTaskRequest(prefill(language), TB, language);
    const work = proceedRequest(existing, TB, language, null);
    assert.ok(text.includes(worktreeStep(language)), `${language}: the worktree step`);
    assert.ok(work.includes(worktreeStep(language)), `${language}: Work on it… has the same worktree step`);
    assert.ok(text.includes(finishStep(language)), `${language}: the progress and finish step`);
    assert.ok(work.includes(finishStep(language)), `${language}: Work on it… has the same finish step`);
    // The claim step is the same one too: its wording about the push and a refused claim.
    const claim = language === "en" ? "path alm claim prints" : language === "zh-CN" ? "alm claim 打印路径的任务说明文件" : "alm claim が表示するパスのタスク説明ファイル";
    assert.ok(text.includes(claim), `${language}: the claim step`);
    assert.ok(work.includes(claim), `${language}: Work on it… has the same claim step`);
  }
});

test("the person's instructions go into the request as they are, edited or not", () => {
  for (const language of LANGUAGES) {
    const kept = prefill(language);
    assert.ok(newTaskRequest(kept, TB, language).includes(kept), `${language}: the prefilled instruction`);
    const mine = `Make the new task dialog say what it does.\n\n- wording in every language\n- "quoted" text and a backtick`;
    const text = newTaskRequest(mine, TB, language);
    assert.ok(text.includes(mine), `${language}: the person's instructions are verbatim`);
    // Nothing else changes when the instructions change: the steps stay the same.
    const steps = (t: string) => t.slice(t.indexOf(`\n1. `));
    assert.equal(steps(text), steps(newTaskRequest(prefill(language), TB, language)), language);
  }
});

test("the new task's request creates the task before the claim, and reads the file the claim prints", () => {
  for (const language of LANGUAGES) {
    const text = newTaskRequest(prefill(language), TB, language);
    assert.ok(text.indexOf("alm add task") < text.indexOf("alm claim"), `${language}: create, then claim`);
    assert.ok(text.indexOf("alm claim") < text.indexOf(".worktrees/"), `${language}: claim before the worktree`);
    // There is no task yet, so no instruction file is named: the request reads the one the claim prints.
    assert.doesNotMatch(text, /--take/, language);
    assert.doesNotMatch(text, /alm ready/, language);
    assert.doesNotMatch(text, /A01-41/, language);
  }
});

test("quiet mode puts the run-mode paragraph after the opening line, whatever the instructions hold", () => {
  for (const language of LANGUAGES) {
    const plain = newTaskRequest(prefill(language), TB, language);
    const paragraph = `Run mode: quiet (${newTaskId(language)}). Never wait for the person.`;
    const withMode = withRunMode(plain, paragraph);
    const opening = plain.slice(0, plain.indexOf("\n\n"));
    assert.ok(withMode.startsWith(`${opening}\n\n${paragraph}\n\n`), language);
    assert.ok(withMode.endsWith(plain.slice(plain.indexOf("\n\n") + 2)), language);
    // An instruction with its own blank lines does not move the paragraph.
    const messy = newTaskRequest(`First line.\n\nSecond paragraph.`, TB, language);
    const mode = withRunMode(messy, paragraph);
    assert.equal(mode.slice(0, messy.indexOf("\n\n")), messy.slice(0, messy.indexOf("\n\n")), language);
    assert.ok(mode.includes("Second paragraph."), language);
  }
});

test("the placeholder for the new task's ID differs per language and stands for the ID", () => {
  assert.equal(newTaskId("en"), "<the new task's ID>");
  assert.equal(newTaskId("zh-CN"), "<新建任务的 ID>");
  assert.equal(newTaskId("ja"), "<新しいタスクの ID>");
  for (const language of LANGUAGES) assert.ok(newTaskId(language).startsWith("<"), language);
});