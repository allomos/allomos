// Tests for the create-a-new-task instruction's opening line (Task-A03-galaxy002). Run: npm --prefix apps/web test

import { test } from "node:test";
import assert from "node:assert/strict";
import { prefill } from "../src/newTaskFlow.ts";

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