// Links from elsewhere to one of this project's iterations or tasks, brought into view in the task
// list. Moved out of App.tsx (Task-A07-sloth465).

import { useEffect, useState } from "react";
import { JUMP_EVENT, JUMP_KEY, jumpIsFor, takeJump, type IterationJump } from "./iterationJumpFlow";
import type { GroupBy } from "./taskGroupsFlow";
import { TASK_JUMP_EVENT, TASK_JUMP_KEY, taskJumpIsFor, takeTaskJump, type TaskJump } from "./taskJumpFlow";
import type { Loaded } from "./types";

/** A link from the Monitors list to one of this project's iterations (Task-A03-meteor649): the plan
 * view opens with that iteration's group unfolded and brought into view. The request comes from
 * the same window (an event) or from another one (the storage event), or is kept until this
 * project's window opens. `onShow` chooses the plan view and unfolds the group. */
export function useIterationJump({
  root,
  box,
  groupBy,
  onShow,
}: {
  root: string;
  box: Loaded["taskbag"];
  groupBy: GroupBy;
  onShow: (id: string) => void;
}) {
  const [jumpTo, setJumpTo] = useState<IterationJump | null>(null);
  const [reveal, setReveal] = useState<string | null>(null);
  useEffect(() => {
    const take = () => {
      const jump = takeJump(root);
      if (jump) setJumpTo(jump);
    };
    const onEvent = (e: Event) => {
      const jump = (e as CustomEvent<IterationJump>).detail;
      if (jumpIsFor(jump, root)) {
        takeJump(root); // cleared here too, in case the storage did not keep it
        setJumpTo(jump);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === JUMP_KEY) take();
    };
    take();
    window.addEventListener(JUMP_EVENT, onEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(JUMP_EVENT, onEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, [root]);
  useEffect(() => {
    if (!jumpTo || !box) return; // wait until the taskbag is read
    if (box.iterations.some((i) => i.id === jumpTo.id)) {
      onShow(jumpTo.id);
      setReveal(jumpTo.id);
    }
    setJumpTo(null);
  }, [jumpTo, box, groupBy]);
  useEffect(() => {
    if (!reveal) return;
    document.getElementById(`group-i-${reveal}`)?.scrollIntoView({ block: "start" });
    setReveal(null);
  }, [reveal, groupBy]);
}

/** A link to one of this project's tasks: it opens in the task pane (`onShow`). */
export function useTaskJump({ root, box, onShow }: { root: string; box: Loaded["taskbag"]; onShow: (id: string) => void }) {
  useEffect(() => {
    const take = () => {
      if (!box) return;
      const jump = takeTaskJump(root);
      if (jump && box.tasks.some((task) => task.id === jump.id)) onShow(jump.id);
    };
    const onEvent = (event: Event) => {
      const jump = (event as CustomEvent<TaskJump>).detail;
      if (!taskJumpIsFor(jump, root)) return;
      takeTaskJump(root);
      if (box?.tasks.some((task) => task.id === jump.id)) onShow(jump.id);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === TASK_JUMP_KEY) take();
    };
    take();
    window.addEventListener(TASK_JUMP_EVENT, onEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(TASK_JUMP_EVENT, onEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, [root, box?.tasks]);
}
