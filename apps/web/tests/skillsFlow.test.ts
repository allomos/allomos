import { test } from "node:test";
import assert from "node:assert/strict";
import { textFor } from "../src/skillsFlow.ts";

test("the interface language is used when the skill has it", () => {
  assert.equal(textFor({ en: "English", "zh-CN": "中文", ja: "日本語" }, "zh-CN"), "中文");
});

test("a missing language falls back to English, then to any text", () => {
  assert.equal(textFor({ en: "English", ja: "日本語" }, "zh-CN"), "English");
  assert.equal(textFor({ ja: "日本語" }, "zh-CN"), "日本語");
  assert.equal(textFor({}, "en"), "");
  assert.equal(textFor(undefined, "en"), "");
});
