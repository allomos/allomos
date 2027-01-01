# Allomos — agent working guide

Shared rules for every AI agent working for the approver, **will.w.hui**.

- **Docs:** read [docs/workflow/CODING_RULES.md](docs/workflow/CODING_RULES.md) before changing code; see [docs/README.md](docs/README.md) for product plans, requirements and decisions (a decision with status *Open* or *Proposed* is not an approval).
- **`alm` tells; the agent checks:** never add a check to `alm` without the approver's approval; refusing invalid input is not such a check ([CODING_RULES § How `alm` behaves](docs/workflow/CODING_RULES.md#how-alm-behaves)).
- **Dependencies:** do not upgrade dependencies incidentally; pin versions deliberately in the card that introduces them.

This project's taskbag is not inside this folder: it is at `../allomos-taskbag/.allomos/taskbag`. Run every `alm` command with
`--taskbag "../allomos-taskbag/.allomos/taskbag"` (or set `ALLOMOS_TASKBAG` to that path).

Where this project is kept online (the project notes' `## Repositories`). Working from a copy
without the taskbag beside it, in the cloud for example, clone what is missing from here:
- Code: https://github.com/allomos/allomos (public)
- Taskbag: https://github.com/allomos/allomos-taskbag (private; clone it to `../allomos-taskbag` beside the code)