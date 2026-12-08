// Tests for scripts/publish-skills.mjs (task A03-donkey561). Run:
//   node --test scripts/tests/publish-skills.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { check, publish } from "../publish-skills.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const text = (body) => ({ en: body, "zh-CN": body, ja: body });
const good = () => ({
  version: 1,
  updated: "2026-12-08",
  skills: [
    { id: "axiomatic-design", title: text("Design"), summary: text("A line"), prompt: text("Read only.") },
  ],
});
const has = (problems, words) => assert.ok(problems.some((p) => p.includes(words)), `expected "${words}" in ${JSON.stringify(problems)}`);

test("the repository's own list passes the check", () => {
  const data = JSON.parse(readFileSync(join(repo, "data", "skills.json"), "utf8"));
  assert.deepEqual(check(data), []);
});

test("a good list has no problems, and an extra field is kept", () => {
  const d = good();
  d.note = "later";
  d.skills[0].package = "skills/axiomatic-design";
  d.skills[0].title.fr = "Conception";
  assert.deepEqual(check(d), []);
});

test("a wrong version, a bad date, a repeated id and a missing language are refused", () => {
  const d = good();
  d.version = 2;
  d.updated = "2026-02-30";
  d.skills.push({ ...d.skills[0] });
  delete d.skills[0].prompt.ja;
  const p = check(d);
  has(p, '"version" must be one of 1');
  has(p, '"updated" must be a date');
  has(p, "listed twice");
  has(p, '"ja"');
});

test("publish writes the file and leaves it when nothing changed", () => {
  const dir = mkdtempSync(join(tmpdir(), "skills-"));
  const source = join(dir, "skills.json");
  const target = join(dir, "out", "index.json");
  const data = good();
  data.extra = { kept: true };
  writeFileSync(source, JSON.stringify(data));
  const first = publish(source, target);
  assert.deepEqual(first.problems, []);
  assert.equal(first.changed, true);
  const written = JSON.parse(readFileSync(target, "utf8"));
  assert.deepEqual(written.extra, { kept: true });
  const second = publish(source, target);
  assert.equal(second.changed, false);
  writeFileSync(source, "{");
  const broken = publish(source, join(dir, "missing.json"));
  assert.equal(broken.changed, false);
  assert.equal(existsSync(join(dir, "missing.json")), false);
  rmSync(dir, { recursive: true });
});
