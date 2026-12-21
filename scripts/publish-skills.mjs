#!/usr/bin/env node
// Publish the prompt library (task A03-donkey561; renamed from "AI skills" in A03-cape056).
// The source is data/skills.json; this script checks its shape and writes it to
// site/prompts/index.json, served at https://www.allomos.com/prompts/index.json.
// The data format is unchanged: the "skills" field keeps its name.
// It does not know which skills those are. Extra fields are kept, so a later
// addition can ride along until a format version says otherwise.
// It only changes local files: going online is a push to main (Cloudflare Pages
// publishes site/), which needs the approver's approval each time. Run with no arguments:
//   node scripts/publish-skills.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/** Format versions this publisher writes. The desktop app reads version 1. */
export const FORMAT_VERSIONS = [1];
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LOCALES = ["en", "zh-CN", "ja"];
const TEXT_FIELDS = ["title", "summary", "prompt"];

/** Every problem in the list, as plain sentences; an empty array means it is fine. */
export function check(data) {
  const problems = [];
  const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const text = (v) => typeof v === "string" && v.trim() !== "";
  if (!isObject(data)) return ["the list must be a JSON object"];
  if (!FORMAT_VERSIONS.includes(data.version))
    problems.push(`"version" must be one of ${FORMAT_VERSIONS.join(" or ")}`);
  if (!(typeof data.updated === "string" && DATE.test(data.updated) &&
        !Number.isNaN(Date.parse(`${data.updated}T00:00:00Z`)) &&
        new Date(`${data.updated}T00:00:00Z`).toISOString().startsWith(data.updated))) {
    problems.push(`"updated" must be a date such as 2026-12-08`);
  }
  if (!Array.isArray(data.skills) || data.skills.length === 0) {
    problems.push(`"skills" must list at least one skill`);
    return problems;
  }
  const ids = new Set();
  data.skills.forEach((skill, i) => {
    const where = `skill ${i + 1}`;
    if (!isObject(skill)) { problems.push(`${where} must be an object`); return; }
    const name = typeof skill.id === "string" ? `skill "${skill.id}"` : where;
    if (!(typeof skill.id === "string" && ID.test(skill.id))) {
      problems.push(`${where}: "id" must be lower case words separated by - (such as axiomatic-design)`);
    } else if (ids.has(skill.id)) {
      problems.push(`${name} is listed twice`);
    } else ids.add(skill.id);
    for (const field of TEXT_FIELDS) {
      const value = skill[field];
      if (!isObject(value)) {
        problems.push(`${name}: "${field}" must be texts, one for each language`);
        continue;
      }
      for (const locale of LOCALES) {
        if (!text(value[locale])) problems.push(`${name}: "${field}" needs a non-empty "${locale}" text`);
      }
      for (const [locale, body] of Object.entries(value)) {
        if (!LOCALES.includes(locale) && !text(body)) {
          problems.push(`${name}: "${field}" "${locale}" must be a non-empty text`);
        }
      }
    }
  });
  return problems;
}

/** The published file's text: the checked data, unknown fields included, in one fixed layout. */
export function render(data) {
  return JSON.stringify(data, null, 2) + "\n";
}

/**
 * Check `source` and write it to `target`. Returns { changed, problems }; nothing is written
 * when there are problems or when the target already holds the same text.
 */
export function publish(source, target) {
  let data;
  try {
    data = JSON.parse(readFileSync(source, "utf8"));
  } catch (err) {
    return { changed: false, problems: [`cannot read ${source}: ${err.message}`] };
  }
  const problems = check(data);
  if (problems.length) return { changed: false, problems };
  const out = render(data);
  if (existsSync(target) && readFileSync(target, "utf8") === out) return { changed: false, problems };
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, out);
  return { changed: true, problems };
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const source = join(root, "data", "skills.json");
  const target = join(root, "site", "prompts", "index.json");
  const shown = (p) => relative(process.cwd(), p) || p;
  const { changed, problems } = publish(source, target);
  if (problems.length) {
    console.error(`${shown(source)} has ${problems.length} problem(s); nothing was written:`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  if (!changed) {
    console.log(`${shown(target)} is up to date with ${shown(source)}; nothing changed.`);
    return;
  }
  console.log(`Wrote ${shown(target)} from ${shown(source)}.`);
  console.log("Next, to publish it at https://www.allomos.com/prompts/index.json:");
  console.log("  1. Ask the approver to approve this deployment (every push to main publishes site/).");
  console.log(`  2. With approval: git add -- ${shown(source)} ${shown(target)}, commit, and push to main.`);
  console.log("  3. After Cloudflare Pages has published it, open the address and check the list.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
