// Tests for Code Review… (Task-A03-oar836): the default review prompt in each interface language.
// Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewPrompt } from "../src/reviewFlow.ts";
import { edited } from "../src/proceedFlow.ts";

const ID = "A03-oar836";

test("the zh-CN prompt is the approver's settled wording, with the task's ID filled in", () => {
  assert.equal(
    reviewPrompt(ID, "zh-CN"),
    `请评审任务 ${ID} 的工作。

任务的信息都在任务包里。先用 alm 查看这个任务的状态、分支记录和执行记录，然后评审这个任务的代码改动（任务已完成、工作分支已被删除时，按执行记录评审）。给出评审意见。`,
  );
});

test("every language's prompt names the task, tells the agent to use alm, and keeps two paragraphs", () => {
  for (const language of ["en", "zh-CN", "ja"] as const) {
    const prompt = reviewPrompt(ID, language);
    assert.ok(prompt.includes(ID), `${language}: the prompt names the task`);
    assert.ok(prompt.includes("alm"), `${language}: the agent is told to look with alm`);
    assert.ok(prompt.includes("\n\n"), `${language}: the prompt keeps its two paragraphs`);
    assert.ok(!prompt.includes("{"), `${language}: no unfilled placeholder`);
  }
});

test("the en and ja prompts ask for a review of the task's code changes, by the execution records when the branch is gone", () => {
  const en = reviewPrompt(ID, "en");
  assert.ok(en.includes("code changes"), en);
  assert.ok(/execution records|execution log/i.test(en), en);
  const ja = reviewPrompt(ID, "ja");
  assert.ok(ja.includes("コード変更"), ja);
  assert.ok(ja.includes("実行記録"), ja);
});

test("the prompts differ between the languages and carry no other task's ID", () => {
  const texts = (["en", "zh-CN", "ja"] as const).map((language) => reviewPrompt("A01-41", language));
  assert.equal(new Set(texts).size, 3, "each language has its own wording");
  assert.ok(texts.every((prompt) => !prompt.includes(ID)), "no task's ID leaks into another language's prompt");
});

test("an edited prompt is kept as the person's text; the same text is not an edit", () => {
  const original = reviewPrompt(ID, "en");
  assert.equal(edited(original, original), null);
  assert.equal(edited(`${original}\nExtra.`, original), `${original}\nExtra.`);
});