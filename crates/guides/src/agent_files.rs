//! Localized `alm guide agent-files` text (Task-A03-24).

use crate::written_in;

pub(crate) const AGENT_FILES_EN: &str = "# Agent files: one set of shared rules, in AGENTS.md

Every AI agent working on this project reads one set of shared rules, in AGENTS.md. Each
agent's own rule file only points to AGENTS.md and holds what is truly its own. Do the steps
below once for each agent: when Allomos is set up in a project (for the agent doing the setup
and every agent file already there), and whenever you are an agent not listed under
`## Agents set up` in the project notes, or your own rule file does not point to AGENTS.md. Do it
before other work. `alm` checks nothing here: you look and change the files; the person settles
contradictions.

1. **Find every agent rule file in the project.** For example: AGENTS.md, CLAUDE.md, GEMINI.md,
   `.cursor/rules/` (or an older `.cursorrules`), `.github/copilot-instructions.md`,
   `.windsurfrules`, and any other file an AI tool reads as its instructions. These are
   examples, not a closed list: you know your own tool's file; include it even if it is not
   named here. Look in the project folder (and the subfolders a tool reads), not in the
   person's home folder.
2. **Move the rules every agent shares into AGENTS.md.** A rule that applies to any agent on the
   project (how to build, test and commit, where tasks live, what needs approval) belongs in
   AGENTS.md, once. Each agent's own file keeps only:
   - a pointer to AGENTS.md: an import line where the tool supports one (Claude Code: a line
     holding just `@AGENTS.md`), otherwise one sentence: \"Read and follow AGENTS.md.\";
   - what applies to that agent alone (its model or effort settings, its own tools and
     commands).
   A tool that reads AGENTS.md by itself needs no pointer, but shared rules in its own file
   still move. Codex and Google Antigravity (`agy`) read AGENTS.md by themselves; Antigravity
   also reads GEMINI.md and `.agents/rules/`, so shared rules found there move too. Create a file for your own tool only when it reads nothing else. Do not change
   what any rule means, and do not copy Allomos's section (`alm brief`) into an agent's own file.
3. **Contradictions are not yours to settle.** When two files say different things about the
   same matter (one says push after every commit, another says never push), do not choose
   between them: leave both where they are, list each pair for the person (the files, and the
   two rules word for word) and ask which one holds. In a quiet run, park the question with
   `alm wait <id> --on \"<the question>\"` on the task you hold, and move everything else.
4. **Record the agent as set up** in the taskbag's `project-notes.md`, under `## Agents set up`
   (add that section when it is missing): one line per agent, with its file and the date, for
   example `- Claude Code: CLAUDE.md (imports AGENTS.md), 2026-10-16`. Then save only those
   files in your version control tool. In the project: AGENTS.md and the agent files you changed
   (in Git: `git add <those files> && git commit -m \"Shared agent rules in AGENTS.md\" -- <those files>`).
   In the taskbag: `project-notes.md`
   (in Git: `git -C <taskbag> add project-notes.md && git -C <taskbag> commit -m \"Agents set up\" -- project-notes.md`).
   Leave every other change as it is. Share (push) as the project's rules say; when they say
   nothing, only when the person asks.
5. **Set up an automatic heartbeat, if your tool can run commands by itself.** A monitored session
   beats at least every 10 minutes and shares each beat (manual sessions need no heartbeat; `alm
   beat` writes nothing for them). A tool that runs a command after each step or on a timer does it
   without anyone remembering: Claude Code with a hook in `.claude/settings.json` (for example on
   `PostToolUse`), Codex with a hook or `notify` where supported, any other tool with what it
   offers. Put it in the project's own settings for that tool, not the home folder, as a small
   project script that:
   - finds the session name: the task in progress whose recorded session is this one
     (`alm list --state in_progress --json`: its `session.id` is this session's ID, which Claude
     Code gives as `CLAUDE_CODE_SESSION_ID` and Codex as `CODEX_THREAD_ID`; its `holder` is the
     name), or `ALLOMOS_HOLDER` when it is set; with neither, it does nothing;
   - runs `alm beat --as <that name> --json` (with `--taskbag` where the project's rules use it);
     alm writes nothing while the last beat is under half the interval old, so running it after
     every step costs little;
   - when the result's `changed_files` is not empty, saves only those files in the taskbag and
     shares them to `origin` (in Git: `git -C <taskbag> commit -m \"alm: beat\" -- <those files>`,
     then `git -C <taskbag> push origin`); a refused push is pulled once (`git -C <taskbag> pull
     --rebase --autostash`) and pushed again, never forced;
   - never stops the agent: on any failure it exits quietly, and the agent beats by hand as
     before.
   The hook only beats: claiming, releasing and busy windows (`alm beat <id> --busy <length>`)
   stay the agent's, and a step longer than the interval still needs a busy window. So do
   `--doing` and pushing work in progress: the agent still runs `alm beat` for its reminder. Saving and
   sharing on its own is an outside effect: set it up only when the person has approved it, and
   record the hook beside the agent under `## Agents set up` (for example
   `- Claude Code: CLAUDE.md (imports AGENTS.md), automatic heartbeat in .claude/settings.json, 2026-11-09`).
6. **Codex: Allomos's rules, once per computer.** If you are Codex, or set Codex up, Codex needs
   Allomos's rules for Codex to pull, commit and push when nobody is there to approve: they let
   it run Git and `alm` without asking, every other command staying in its sandbox. They go in
   `~/.codex/rules/allomos.rules`, once per computer, not once per project; `alm guide
   codex-rules` prints them and says how. Adding them is an outside effect on this computer: do
   it only when the person has approved it (in the app, the option in Monitor ready tasks… adds
   them). The person's own rules go in Codex's `default.rules`, never in `allomos.rules`. Record
   it on Codex's line under `## Agents set up` (for example
   `- Codex: reads AGENTS.md directly; Allomos's rules in ~/.codex/rules/allomos.rules (version 1), 2026-11-09`).
7. **Tell the person** what moved, which files now point to AGENTS.md, the automatic heartbeat you
   set up (or why not), and the contradictions waiting for their answer.

From then on:
- Shared rules live only in AGENTS.md; never add a shared rule to one agent's own file.
- After changing shared rules, tell the person which running sessions still use the old ones:
  those holding tasks in progress (`alm list --state in_progress`) and the working copies they work
  in (in Git: `git worktree list`). A session reads the new rules when it starts again.
";

const AGENT_FILES_ZH_CN: &str = "# 智能体文件：一套共用规则，放在 AGENTS.md

在这个项目上工作的每个 AI 智能体都读同一套共用规则，放在 AGENTS.md 里。每个智能体自己的规则文件
只指向 AGENTS.md，并只保留真正属于它自己的内容。下面的步骤对每个智能体做一次：在项目里设置
Allomos 时（为做设置的智能体，以及已有的每个智能体文件），以及每当你是一个没有列在项目笔记
`## Agents set up` 一节下的智能体，或者你自己的规则文件没有指向 AGENTS.md 时。在做其他工作之前
完成。`alm` 在这里什么都不检查：由你查看并修改文件；有矛盾时由用户决定。

1. **找出项目里的每个智能体规则文件。** 例如：AGENTS.md、CLAUDE.md、GEMINI.md、
   `.cursor/rules/`（或较旧的 `.cursorrules`）、`.github/copilot-instructions.md`、
   `.windsurfrules`，以及任何 AI 工具当作自己说明来读的其他文件。这些只是例子，不是完整的清单：
   你知道你自己工具的文件；即使这里没有列出，也要算上。在项目文件夹（以及工具会读的子文件夹）里
   找，不要去用户的主文件夹找。
2. **把每个智能体共用的规则移到 AGENTS.md。** 适用于项目上任何智能体的规则（如何构建、测试和
   提交，任务放在哪里，什么需要批准）放在 AGENTS.md 里，只写一次。每个智能体自己的文件只保留：
   - 指向 AGENTS.md 的一行：工具支持导入时用导入行（Claude Code：只含 `@AGENTS.md` 的一行），
     否则用一句话：“Read and follow AGENTS.md.”；
   - 只适用于这个智能体的内容（它的模型或推理强度设置，它自己的工具和命令）。
   自己会读 AGENTS.md 的工具不需要指向行，但它自己文件里的共用规则仍要移走。Codex 和
   Google Antigravity（`agy`）会自己读 AGENTS.md；Antigravity 还读 GEMINI.md 和 `.agents/rules/`，
   那里的共用规则也要移走。只有当你的工具不读
   其他任何文件时，才为它新建文件。不要改变任何规则的意思，也不要把 Allomos 的一节（`alm brief`）
   复制到某个智能体自己的文件里。
3. **矛盾不由你来定。** 两个文件对同一件事说法不同时（一个说每次提交后推送，另一个说从不推送），
   不要二选一：两条都原样留着，把每一对列给用户（哪两个文件，两条规则逐字照录），问哪条为准。
   在安静运行中，用 `alm wait <id> --on \"<the question>\"` 把问题挂在你持有的任务上，其余照常移动。
4. **记录这个智能体已设置好**：在任务包的 `project-notes.md` 里 `## Agents set up` 一节下（没有就
   添加这一节），每个智能体一行，写明它的文件和日期，例如
   `- Claude Code: CLAUDE.md (imports AGENTS.md), 2026-10-16`。然后用你的版本控制工具只保存这些文件。在项目里：
   AGENTS.md 和你改过的智能体文件
   （用 Git 时：`git add <those files> && git commit -m \"Shared agent rules in AGENTS.md\" -- <those files>`）。
   在任务包里：`project-notes.md`
   （用 Git 时：`git -C <taskbag> add project-notes.md && git -C <taskbag> commit -m \"Agents set up\" -- project-notes.md`）。
   其他改动保持原样。按项目规则共享（推送）；规则没说时，只在用户要求时共享。
5. **你的工具能自己运行命令时，设置自动心跳。** 由自动监测启动的会话至少每 10 分钟写一次心跳并
   分享（手动会话不写心跳，`alm beat` 对它们什么都不写）。能在每一步之后或按定时运行命令的工具，
   可以不靠谁记得就做到：Claude Code 用项目的 `.claude/settings.json` 里的 hook（例如挂在
   `PostToolUse` 上），Codex 在你的版本支持时用 hook 或它的 `notify` 程序，其他工具用它提供的办法。
   设置在项目里这个工具自己的设置中，不要放在用户的主文件夹；做成项目里的一个小脚本，它：
   - 找出会话名：记录的会话就是本会话的那个进行中任务（`alm list --state in_progress --json`：
     它的 `session.id` 是本会话的 ID，Claude Code 给的是 `CLAUDE_CODE_SESSION_ID`，Codex 给的是
     `CODEX_THREAD_ID`；它的 `holder` 就是会话名），或者设了 `ALLOMOS_HOLDER` 时用它；两者都没有
     就什么也不做；
   - 运行 `alm beat --as <那个名字> --json`（项目规则用 `--taskbag` 时也带上）；上次心跳不到
     间隔的一半时 alm 什么都不写，所以每一步之后都运行也不费事；
   - 结果的 `changed_files` 不为空时，只把这些文件保存到任务包，并分享到 `origin`（用 Git 时：
     `git -C <taskbag> commit -m \"alm: beat\" -- <those files>`，再 `git -C <taskbag> push origin`）；
     推送被拒时拉取一次（`git -C <taskbag> pull --rebase --autostash`）再推送，绝不强推；
   - 从不让 agent 停下：出任何错都安静退出，agent 照旧手动写心跳。
   hook 只写心跳：认领、释放和忙碌时段（`alm beat <id> --busy <length>`）仍由 agent 来做，比间隔
   还长的一步仍要先声明忙碌时段。`--doing` 和推送半成品也一样：agent 仍要自己运行 `alm beat`，看它的提醒。自己保存并分享是一种外部影响：只在用户批准后才设置，并在
   `## Agents set up` 里这个智能体的一行写上这个 hook（例如
   `- Claude Code: CLAUDE.md (imports AGENTS.md), automatic heartbeat in .claude/settings.json, 2026-11-09`）。
6. **Codex：「换肩」给 Codex 的规则，每台电脑一次。** 你是 Codex，或在为 Codex 设置时：Codex
   要在没人批准时拉取、提交和推送，需要「换肩」给 Codex 的规则：它们让 Codex 不问就运行 Git 和
   `alm`，其余命令照旧在沙箱里。规则放在 `~/.codex/rules/allomos.rules`，每台电脑一次，不是每个项目
   一次；`alm guide codex-rules` 打印它们并说明做法。加上规则是对这台电脑的对外影响：只在用户批准后做
   （在应用里，「自动监测就绪任务」对话框里的选项会加上）。用户自己的规则放在 Codex 的 `default.rules`，
   不放在 `allomos.rules`。在 `## Agents set up` 的 Codex 一行写上（例如
   `- Codex: reads AGENTS.md directly; Allomos's rules in ~/.codex/rules/allomos.rules (version 1), 2026-11-09`）。
7. **告诉用户**移动了什么，哪些文件现在指向 AGENTS.md，设置了什么自动心跳（或为什么没有设置），
   以及哪些矛盾在等他们回答。

此后：
- 共用规则只放在 AGENTS.md；不要把共用规则加到某个智能体自己的文件里。
- 改了共用规则之后，告诉用户哪些正在运行的会话还在用旧规则：持有进行中任务的会话
  （`alm list --state in_progress`）和它们工作的工作副本（用 Git 时：`git worktree list`）。会话重新开始时
  才会读到新规则。
";

const AGENT_FILES_JA: &str = "# エージェントのファイル：共通ルールは一つ、AGENTS.md に

このプロジェクトで働くすべての AI エージェントは、AGENTS.md にある一つの共通ルールを読みます。
各エージェント自身のルールファイルは AGENTS.md を指すだけで、本当にそのエージェントだけのことを
持ちます。下の手順はエージェントごとに一度行います。プロジェクトに Allomos を設定するとき（設定を
するエージェントと、すでにあるすべてのエージェントのファイルについて）、そして、プロジェクトノートの
`## Agents set up` の節に載っていないエージェントであるとき、または自分のルールファイルが
AGENTS.md を指していないときです。ほかの作業の前に行います。ここで `alm` は何も確かめません。
ファイルを見て変えるのはあなたで、食い違いを決めるのはユーザーです。

1. **プロジェクトのエージェント用ルールファイルをすべて見つけます。** たとえば AGENTS.md、
   CLAUDE.md、GEMINI.md、`.cursor/rules/`（古い `.cursorrules`）、
   `.github/copilot-instructions.md`、`.windsurfrules`、そのほか AI ツールが自分への指示として
   読むファイル。これは例であって、すべてではありません。自分のツールのファイルは知っているはず
   なので、ここになくても含めます。探すのはプロジェクトのフォルダー（とツールが読むサブフォルダー）
   で、ユーザーのホームフォルダーではありません。
2. **すべてのエージェントに共通のルールを AGENTS.md に移します。** プロジェクトのどのエージェント
   にも当てはまるルール（ビルド、テスト、コミットのしかた、タスクの置き場所、承認が要るもの）は
   AGENTS.md に一度だけ書きます。各エージェント自身のファイルに残すのは次だけです。
   - AGENTS.md を指す行：ツールが読み込みに対応していれば読み込みの行（Claude Code では
     `@AGENTS.md` だけの行）、そうでなければ一文「Read and follow AGENTS.md.」。
   - そのエージェントだけに当てはまること（モデルや推論の強さの設定、そのツール自身の道具や
     コマンド）。
   AGENTS.md を自分で読むツールには指す行は要りませんが、そのファイルにある共通ルールは移します。
   Codex と Google Antigravity（`agy`）は AGENTS.md を自分で読みます。Antigravity は GEMINI.md と
   `.agents/rules/` も読むので、そこにある共通ルールも移します。
   自分のツール用のファイルを新しく作るのは、そのツールがほかに何も読まないときだけです。どの
   ルールも意味を変えず、Allomos の節（`alm brief`）をエージェント自身のファイルにコピーしません。
3. **食い違いはあなたが決めません。** 二つのファイルが同じことについて違うことを言っているとき
   （一方はコミットのたびにプッシュ、もう一方はプッシュしない）、どちらかを選びません。両方を
   そのまま残し、組ごとにユーザーへ示して（どのファイルか、二つのルールをそのまま）、どちらに従うか
   尋ねます。静かな実行では、持っているタスクに `alm wait <id> --on \"<the question>\"` で質問を
   残し、ほかはそのまま移します。
4. **エージェントを設定済みとして記録します。** タスクバッグの `project-notes.md` の
   `## Agents set up` の節（なければ加えます）に、エージェントごとに一行、そのファイルと日付を
   書きます。たとえば `- Claude Code: CLAUDE.md (imports AGENTS.md), 2026-10-16`。それから、
   それらのファイルだけをバージョン管理ツールで保存します。プロジェクトでは AGENTS.md と変えたエージェントのファイル
   （Git なら：`git add <those files> && git commit -m \"Shared agent rules in AGENTS.md\" -- <those files>`）。
   タスクバッグでは `project-notes.md`
   （Git なら：`git -C <taskbag> add project-notes.md && git -C <taskbag> commit -m \"Agents set up\" -- project-notes.md`）。
   ほかの変更はそのままにします。共有（プッシュ）はプロジェクトのルールに従い、ルールに何もなければ
   ユーザーに頼まれたときだけにします。
5. **ツールが自分でコマンドを実行できるなら、自動のハートビートを設定します。** 自動監視で起動し
   たセッションは少なくとも 10 分ごとにハートビートを書き共有します（手動セッションには書かれません）。
   一歩ごとや時間を決めてコマンドを実行できるツールなら、だれかが覚えていなくてもできます。Claude Code
   ならプロジェクトの `.claude/settings.json` の hook（たとえば `PostToolUse`）、Codex なら使っている
   版にあれば hook か `notify` のプログラム、ほかのツールはそのツールにある方法で。設定するのはその
   ツールのプロジェクト内の設定で、ユーザーのホームフォルダーではありません。プロジェクトに置く
   小さなスクリプトにして、次のことをさせます。
   - セッション名を見つけます：記録されたセッションがこのセッションである進行中のタスク
     （`alm list --state in_progress --json`：その `session.id` がこのセッションの ID で、Claude
     Code では `CLAUDE_CODE_SESSION_ID`、Codex では `CODEX_THREAD_ID`。その `holder` が名前）、
     または `ALLOMOS_HOLDER` が設定されていればそれ。どちらもなければ何もしません。
   - `alm beat --as <その名前> --json` を実行します（プロジェクトのルールが `--taskbag` を使うなら
     付けます）。前のハートビートから間隔の半分たっていなければ alm は何も書かないので、一歩ごとに
     実行しても負担はわずかです。
   - 結果の `changed_files` が空でなければ、そのファイルだけをタスクバッグに保存し、`origin` に
     共有します（Git なら：`git -C <taskbag> commit -m \"alm: beat\" -- <those files>`、続けて
     `git -C <taskbag> push origin`）。プッシュが断られたら一度だけ取り込み（`git -C <taskbag> pull
     --rebase --autostash`）、もう一度プッシュします。強制プッシュはしません。
   - エージェントを止めません：何か失敗しても黙って終わり、エージェントはこれまでどおり手で
     ハートビートを書きます。
   hook はハートビートを書くだけです。取ること、手放すこと、忙しい時間（`alm beat <id> --busy
   <length>`）はエージェントの仕事のままで、間隔より長い一歩には今までどおり忙しい時間を宣言します。
   `--doing` と作りかけの作業のプッシュも同じです。エージェントが自分で `alm beat` を実行し、その知らせに従います。
   自分で保存して共有するのは外への影響です。ユーザーが承認したときだけ設定し、`## Agents set up`
   のそのエージェントの行に hook を書きます（たとえば
   `- Claude Code: CLAUDE.md (imports AGENTS.md), automatic heartbeat in .claude/settings.json, 2026-11-09`）。
6. **Codex：「換肩」の Codex 用ルール、コンピューターごとに一度。** あなたが Codex のとき、または
   Codex を設定するとき：承認する人がいないときにも Codex がプル、コミット、プッシュするには、「換肩」の
   Codex 用ルールが要ります。Codex は Git と `alm` を尋ねずに実行でき、ほかのコマンドはこれまでどおり
   サンドボックスの中です。ルールは `~/.codex/rules/allomos.rules` に置きます。プロジェクトごとではなく、
   コンピューターごとに一度です。`alm guide codex-rules` がルールとその置き方を出力します。ルールを加える
   のはこのコンピューターへの外への影響です：ユーザーが承認したときだけ行います（アプリでは「準備完了の
   タスクを監視」ダイアログの選項が加えます）。ユーザー自身のルールは Codex の `default.rules` に置き、
   `allomos.rules` には置きません。`## Agents set up` の Codex の行に書きます（例：
   `- Codex: reads AGENTS.md directly; Allomos's rules in ~/.codex/rules/allomos.rules (version 1), 2026-11-09`）。
7. **ユーザーに伝えます：** 何を移したか、どのファイルが AGENTS.md を指すようになったか、どんな
   自動のハートビートを設定したか（しなかったならその理由）、どの食い違いが答えを待っているか。

これから先：
- 共通ルールは AGENTS.md にだけ置きます。共通ルールをあるエージェント自身のファイルに足しません。
- 共通ルールを変えたら、まだ古いルールで動いているセッションをユーザーに伝えます：進行中の
  タスクを持つセッション（`alm list --state in_progress`）と、それが作業している作業コピー
  （Git なら：`git worktree list`）。セッションは次に始めるときに新しいルールを読みます。
";

/// `alm guide agent-files` in `language`, or `None` when it is not written in that language.
pub fn agent_files(language: &str) -> Option<&'static str> {
    match written_in(language)? {
        "ja" => Some(AGENT_FILES_JA),
        "zh-CN" => Some(AGENT_FILES_ZH_CN),
        _ => Some(AGENT_FILES_EN),
    }
}
