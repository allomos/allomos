// The task list's groups (Task-A07-sloth465): what each tab lists, in which order.

import assert from "node:assert/strict";
import test from "node:test";
import { listGroups, type GroupBy } from "../src/taskGroupsFlow.ts";

const task = (id: string, area: string, iteration: string | null = null) => ({ id, title: id, area, iteration, state: "ready" });
const box = {
  project: {},
  areas: [
    { id: "A01", name: "Core" },
    { id: "A02", name: "App" },
  ],
  iterations: [
    { id: "I-knit", name: "Knit", order: 1, state: "closed" },
    { id: "I-water", name: "Water", order: 2, state: "planned" },
  ],
  tasks: [task("A01-1", "A01", "I-knit"), task("A02-1", "A02", "I-water"), task("A02-2", "A02")],
};
const groups = (groupBy: GroupBy, over: object = {}) =>
  listGroups({
    box: { ...box, ...over } as never,
    groupBy,
    activeIteration: "I-water",
    inOrder: (tasks) => tasks,
    t: ((key: string) => key) as never,
  });
const ids = (list: ReturnType<typeof groups>) => list.map((g) => [g.key, g.tasks.map((x) => x.id)]);

test("by area: each area in turn, an empty one too, and no group for unknown areas when there are none", () => {
  assert.deepEqual(ids(groups("area")), [
    ["a-A01", ["A01-1"]],
    ["a-A02", ["A02-1", "A02-2"]],
  ]);
  assert.deepEqual(ids(groups("area", { tasks: [] })), [
    ["a-A01", []],
    ["a-A02", []],
  ]);
});

test("by area: tasks of an area that does not exist come last, with no New task and no Edit", () => {
  const last = groups("area", { tasks: [...box.tasks, task("X-1", "gone")] }).at(-1)!;
  assert.equal(last.key, "lost");
  assert.deepEqual(last.tasks.map((x) => x.id), ["X-1"]);
  assert.equal(last.newTask, undefined);
  assert.equal(last.edit, undefined);
});

test("by iteration: numbered in plan order, the active and closed ones marked, Unplanned last", () => {
  const list = groups("iteration");
  assert.deepEqual(ids(list), [
    ["i-I-knit", ["A01-1"]],
    ["i-I-water", ["A02-1"]],
    ["unplanned", ["A02-2"]],
  ]);
  assert.deepEqual(list.map((g) => g.place), [1, 2, undefined]);
  assert.deepEqual(list.map((g) => g.iterationState), ["closed", "active", undefined]);
});

test("by iteration: a task whose iteration does not exist is Unplanned", () => {
  const list = groups("iteration", { tasks: [task("A01-9", "A01", "I-gone")] });
  assert.deepEqual(list.at(-1)!.tasks.map((x) => x.id), ["A01-9"]);
});

test("each group's tasks are sorted with that group's own key", () => {
  const keys: string[] = [];
  listGroups({
    box: box as never,
    groupBy: "area",
    activeIteration: null,
    inOrder: (tasks, key) => (keys.push(key), tasks),
    t: ((key: string) => key) as never,
  });
  assert.deepEqual(keys, ["a-A01", "a-A02", "lost"]);
});
