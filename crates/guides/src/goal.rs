//! Localized `alm guide goal` text and goal/discuss prompts (Task-A03-25-01).

use crate::written_in;

/// The version of the goal prompt (`alm guide goal`, Task-A03-25-01). Raise it whenever the
/// prompt's wording changes; every text names it as `goal prompt v<n>`, and the goal task records
/// the version it was planned with.
///
/// 1: the four phases (clarify once, plan, build, finish), `/goal` with a condition judged from the
/// conversation alone, and continuing from `alm next` (Task-A03-25-01).
/// 2: every finished task, the goal task too, ends done and to check
/// (`--without-human-check`) in either run mode, not waiting (Task-A03-31).
/// 4: "Already started?" plans from a goal task that is still the goal's only task, written first
/// for discussion (Discuss first in Build a new app…, Task-A03-tundra474).
/// 5: the file-size check (`alm guide file-size`) is one of v0.1's first tasks
/// (Task-A03-dapper008).
pub const GOAL_PROMPT_VERSION: u32 = 5;

pub(crate) const GOAL_EN: &str = "# Goal run: build an app from a description (goal prompt v5)

For the agent: this is the goal prompt. A person has described an app they want (their words
come with this prompt). You plan it into areas, iterations and tasks, make the tasks ready
yourself, and build it iteration by iteration, recording every step with `alm`, so the person, or
another agent taking over, sees exactly where the work stands. Follow the four phases in order.
Write tasks in the task language (`alm task-language`); IDs, commands and code stay as they are.

**Goal-run mode.** Submitting the goal approved the plan in advance (approver, 2026-10-16): in
this run you add the areas and iterations and make your own tasks ready, without asking. Record
that approval once, on the goal task (phase 2). Everything else in the rules still holds
(`alm guide workflow`): anything with an outside effect (creating accounts or a remote repository,
API keys, payment, deployment, sending
anything) waits for the approver with `alm wait`, and you go on with other ready tasks. There is
no spend cap: the quota is the limit (`alm handoff-rules`: near 3% left, write your handoff and
stop; the same prompt continues later).

**Already started?** First run `alm list`. If a task whose title starts with `Goal:` is there, the
goal is already planned: do not plan it again. (One exception: when it is the only task of the
goal, written first so the person could discuss the goal, plan from its spec now: phase 2 from
step 2, with the spec as the description and the run mode it names.) Otherwise read its latest handoff (`alm show <id>`) and the
project notes, then continue from `alm next` (phase 3), or with phase 4 when every other task of
the goal is finished. If the words given now ask for something the goal task's spec does not hold,
add it as tasks in a new iteration and add it to the spec.

## 1. Clarify, only if needed

If the description leaves something essential open (what the app is for, who uses it, where it
must run), ask the person once, right now, all your questions together in one message, and wait
for the answer. If the request that started you named no run mode, ask in the same message: show
what `alm guide run-modes` prints. Ask nothing else, then or later: every other choice is yours (a
name, a stack, a layout, a detail with a sensible default). Make it and record it with
`alm ai-decided <id> \"<what and why>\"`, for the person to review later; it never blocks the run.

## 2. Plan

1. **The goal task.** `alm add area \"<the app's name>\"` for the app as a whole, then
   `alm add task --area <id> --title \"Goal: <the app, in one line>\" --branch <the branch you
   are on>`. Its description (`alm describe <id> --from <file.md>`) holds the spec: what the app
   does and for whom, and the acceptance criteria the finished app must meet, each one a thing a
   person can try. End it with this line: \"Goal run (goal prompt v5): the person approved this
   plan in advance by submitting the goal on <date>; the agent makes the areas, iterations and
   ready tasks. Outside effects still wait for the approver.\" The title's `Goal:` marks the goal
   task for every later session: keep it.
2. **Areas** from the app's parts (for example its screens, its data, its server):
   `alm add area \"<name>\"`.
3. **Iterations** as a roadmap of releases, each ending in a version the person can try:
   `alm add iteration \"<name>\" --release v0.1`, then v0.2 and so on; dates empty unless known.
   v0.1 is the smallest app that works end to end; each later release adds to it.
4. **Tasks** in them: `alm add task --area <id> --title \"<outcome>\" --branch <the branch you
   are on>` (as `alm guide tasks` says: one observable outcome each, about one session and one
   commit), then `alm plan <id> <iteration>`. The last task of each iteration, in the app's area,
   is that release's acceptance check: try the release against its part of the spec, and write
   the steps for the person to try it. One of v0.1's first tasks, before the app's own code grows:
   set up the file-size check in the project's own tests, as `alm guide file-size` says (files
   over the project's line limit may only get shorter); every later task runs it with the tests.
5. **Ready, then order.** `alm ready <id>` for every task, the goal task too. Then
   `alm block <id> --by <task-id>` for each task that needs another first: each acceptance check
   by the other tasks of its iteration, the first tasks of an iteration by the previous
   iteration's check, and the goal task by the last check.

## 3. Build

Iteration by iteration, one task at a time: `alm next`, then `alm claim <id> --as <your session
name> --branch <the branch you are on>` (save and share the claim; it prints the Git commands as the example), do the work and save it
it, `alm label <id> \"<label>\"` as each step is proven, and finish it the same way in either
run mode: once the work is finished and only the person's check by hand is left,
`alm done <id> --without-human-check \"Goal run\" --steps <file.md>`, the steps telling the
person how to try it (with a \"by human\" label, once the person has checked it: `alm done <id>`).

**Checking a release.** Prove each check with automated tests and command-line checks first: the
project's test suite, `curl` against the running server, a headless test runner. Use the browser
(clicking, or running scripts in the page) only when nothing else can prove the result, and never
run page scripts on a local network address such as `192.168.x.x`: the browser asks the person to
approve every script there, and the run would stall. When an acceptance check still needs the
browser, write that in the task's steps for the person, finish the task as above, and go on.

A ready task that is blocked is listed by `alm next` once its last blocker finishes; read its
blockers' AI decisions before you start it (to stop waiting for one: `alm unblock <id>`). A task
with an outside effect: `alm wait <id> --on \"<what the approver must do>\"`, then go on with the
next ready task. A task that needs another one first: add that task if it is missing, then
`alm block`. A task given up: `alm drop <id>`, with the reason in its note (`alm note`). Write your
handoff (`alm handoff`) after every task, and follow `alm handoff-rules`.

## 4. Finish

When the last iteration's acceptance check is done (the goal task is no longer blocked once its
last blocker finishes; if it is still blocked, `alm unblock` it), check the whole
app against the spec's acceptance criteria, and finish the goal task the same way, done and to
check by the person:
`alm done <id> --without-human-check \"Goal run: try the app\" --steps <file.md>`, the steps
telling the person how to try the whole app. If the goal turns out to be impossible, the
goal task waits on the person instead, with the reason. Then print `alm list --json` and stop.

## Keep going until it is finished

Where your tool has `/goal` (Claude Code, Codex), the goal is set with this condition, which can be
judged from the conversation alone:

    The latest `alm list --json` printed in this conversation shows every task of the goal done,
    dropped or waiting on the person (a task blocked only by waiting tasks counts as waiting).

The request that started you may have set it already; otherwise set it yourself where your tool
lets you. Without `/goal`, the same holds: keep going, task after task, until that condition is
true, and print `alm list --json` to show it. Stop earlier only at the quota gate, with your
handoff written; given this prompt again, you continue from `alm next`.
";

const GOAL_ZH_CN: &str = "# 目标运行：根据描述构建一个应用 (goal prompt v5)

给智能体：这是目标提示。有人描述了他们想要的应用（他们的原话随这段提示一起给出）。你把它规划成
领域、迭代和任务，自己把任务设为就绪，然后一个迭代接一个迭代地把它做出来，每一步都用 `alm`
记录，这样那个人，或者接手的另一个智能体，都能确切看到工作进行到了哪里。按顺序完成下面四个阶段。
任务用任务语言书写（`alm task-language`）；ID、命令和代码保持原样。

**目标运行模式。** 提交目标就是事先批准了计划（批准人，2026-10-16）：在这次运行中，你自己添加
领域和迭代，自己把任务设为就绪，不用询问。把这项批准在目标任务上记录一次（阶段 2）。规则里的
其他内容照旧（`alm guide workflow`）：任何对外有影响的事（创建账号或远程仓库、API 密钥、付款、部署、发送任何东西）
都用 `alm wait` 等批准人处理，你接着做其他就绪的任务。没有花费上限：额度就是限制
（`alm handoff-rules`：剩余接近 3% 时，写好交接并停下；之后用同一段提示继续）。

**已经开始过了？** 先运行 `alm list`。如果其中有标题以 `Goal:` 开头的任务，说明目标已经规划过：
不要重新规划。（只有一个例外：如果它是这个目标唯一的任务，是为了让这个人先讨论目标而先写下的，
那就现在从它的规格开始规划：从阶段 2 的第 2 步开始，以规格作为描述，并使用其中写明的运行模式。）
否则读它最新的交接（`alm show <id>`）和项目笔记，然后从 `alm next` 继续（阶段 3）；
如果目标的其他任务都已结束，就进入阶段 4。如果这次给出的话要求了目标任务的规格里没有的东西，
把它作为新迭代里的任务添加进来，并补进规格。

## 1. 澄清，仅在需要时

如果描述里有关键的东西没说清（应用是做什么的、谁来用、必须在哪里运行），现在就问那个人一次：把所有
问题放在一条消息里一起问，然后等回答。如果启动你的请求没有指定运行模式，就在同一条消息里问：给对方
看 `alm guide run-modes` 输出的内容。除此之外，现在和以后都不再问：其他每个选择都由你来做（名称、
技术栈、布局、有合理默认值的细节）。做出选择，并用 `alm ai-decided <id> \"<what and why>\"` 记录，
供那个人之后审阅；它从不阻挡运行。

## 2. 规划

1. **目标任务。** 先用 `alm add area \"<the app's name>\"` 为整个应用添加一个领域，再运行
   `alm add task --area <id> --title \"Goal: <the app, in one line>\" --branch <the branch you
   are on>`。它的描述（`alm describe <id> --from <file.md>`）写规格：应用做什么、为谁做，以及完成的
   应用必须满足的验收标准，每一条都是一个人能亲手试的事。最后加上这一行：
   “Goal run (goal prompt v5)：这个人在 <date> 提交目标，就是事先批准了这个计划；领域、迭代和
   就绪的任务由智能体来建。对外有影响的事仍然等批准人处理。”标题里的 `Goal:` 让之后的每个会话都能认出目标任务：保留它。
2. **领域**，按应用的组成部分划分（例如它的界面、数据、服务器）：`alm add area \"<name>\"`。
3. **迭代**，作为一份发布路线图，每个迭代结束时都有一个对方能试用的版本：
   `alm add iteration \"<name>\" --release v0.1`，然后 v0.2，依此类推；日期不知道就留空。v0.1 是
   能从头到尾跑通的最小应用；之后的每次发布在它上面增加功能。
4. **任务**，放进这些迭代：`alm add task --area <id> --title \"<outcome>\" --branch <the branch
   you are on>`（按 `alm guide tasks` 所说：每个任务一个可观察的结果，大约一个会话、一次提交），
   然后 `alm plan <id> <iteration>`。每个迭代的最后一个任务放在应用的领域里，是这次发布的验收检查：
   对照规格中属于它的部分试用这个版本，并写下让那个人试用的步骤。v0.1 最先做的任务之一（在应用自己的
   代码变多之前）：照 `alm guide file-size` 在项目自己的测试里搭好文件大小检查（超过项目行数上限的
   文件只准变小）；之后每个任务都随测试一起跑它。
5. **先就绪，再排顺序。** 对每个任务运行 `alm ready <id>`，目标任务也一样。然后对每个需要先等别的
   任务的任务运行 `alm block <id> --by <task-id>`：每个验收检查被它所在迭代的其他任务阻塞，每个迭代
   最先做的任务被上一个迭代的检查阻塞，目标任务被最后一个检查阻塞。

## 3. 构建

一个迭代接一个迭代，一次一个任务：`alm next`，然后 `alm claim <id> --as <your session name>
--branch <the branch you are on>`（保存并共享认领；它以 Git 命令为例），做完工作并保存（提交），每证明一步就
`alm label <id> \"<label>\"`，两种运行模式下都用同一种方式完成它：工作做完、只差那个人亲手检查时，
`alm done <id> --without-human-check \"Goal run\" --steps <file.md>`，步骤告诉那个人怎么试用
（达到最高标签、那个人检查过之后：`alm done <id>`）。

**检查一个版本。** 每项检查先用自动测试和命令行来证明：项目的测试套件、对运行中的服务器用 `curl`、
无界面的测试运行器。只有别的办法都证明不了时才用浏览器（点击，或在页面里运行脚本），并且不要在
`192.168.x.x` 这样的局域网地址上运行页面脚本：浏览器在那里每运行一段脚本都要那个人批准，运行会卡住。
如果某个验收检查仍然需要浏览器，就把这一点写进这个任务给那个人的步骤里，照上面的方式完成任务，接着往下做。

被阻塞的就绪任务，在最后一个前置任务结束（完成或放弃）后才出现在 `alm next` 里；开工前读它的前置任务的 AI 决定（不再等某个前置任务：`alm unblock <id>`）。对外有影响的任务：
`alm wait <id> --on \"<what the approver must do>\"`，然后接着做下一个就绪的任务。需要先做另一个任务
的任务：如果那个任务还没有，就添加它，然后 `alm block`。放弃的任务：`alm drop <id>`，把原因写进它的
备注（`alm note`）。每完成一个任务就写交接（`alm handoff`），并遵守 `alm handoff-rules`。

## 4. 收尾

最后一个迭代的验收检查完成后（最后一个前置任务结束后，目标任务就不再被阻塞；仍被阻塞就对它运行 `alm unblock`），对照规格的验收标准检查整个应用，然后用同一种
方式完成目标任务，标为已完成、待那个人检查：
`alm done <id> --without-human-check \"Goal run: try the app\" --steps <file.md>`，步骤告诉那个人怎么试用整个应用。如果发现目标做不到，目标
任务改为等待那个人，并写明原因。然后打印 `alm list --json`，停下。

## 一直做到完成

如果你的工具有 `/goal`（Claude Code、Codex），就用下面这个条件设定目标，它只看对话本身就能判断：

    The latest `alm list --json` printed in this conversation shows every task of the goal done,
    dropped or waiting on the person (a task blocked only by waiting tasks counts as waiting).

（意思是：这次对话里最新打印的 `alm list --json` 显示，目标的每个任务都已完成、已放弃或在等待那个人；
只被等待中的任务阻塞的任务算作等待。）启动你的请求可能已经设定了它；否则在你的工具允许时自己设定。
没有 `/goal` 时也一样：一个任务接一个任务地做下去，直到这个条件成立，并打印 `alm list --json` 来表明。
只有到了额度关口才提前停下，并写好交接；再次收到这段提示时，从 `alm next` 继续。
";

const GOAL_JA: &str = "# ゴール実行：説明からアプリを作る (goal prompt v5)

エージェントへ：これはゴールのプロンプトです。ある人が、欲しいアプリを説明しました（その人の言葉は
このプロンプトと一緒に渡されます）。あなたはそれをエリア、イテレーション、タスクに計画し、タスクを
自分で準備完了にし、イテレーションごとに作っていきます。一歩ごとに `alm` で記録するので、その人も、
引き継ぐ別のエージェントも、作業がどこまで進んだかを正確に見られます。下の四つの段階を順に進めます。
タスクはタスクの言語で書きます（`alm task-language`）。ID、コマンド、コードはそのままです。

**ゴール実行モード。** ゴールを出したことで、計画は前もって承認されています（承認者、2026-10-16）。
この実行では、エリアとイテレーションを自分で加え、自分のタスクを聞かずに準備完了にします。その承認は
ゴールのタスクに一度だけ記録します（段階 2）。ルールのほかの内容はそのままです（`alm guide workflow`）。外部への影響が
あること（アカウントやリモートリポジトリの作成、API キー、支払い、デプロイ、何かを送ること）は
`alm wait` で承認者を待ち、ほかの準備完了のタスクを進めます。費用の上限はありません。上限は利用枠です
（`alm handoff-rules`：残りが 3% 近くになったらハンドオフを書いて止まり、同じプロンプトであとで続けます）。

**もう始まっている？** まず `alm list` を実行します。タイトルが `Goal:` で始まるタスクがあれば、
ゴールはもう計画済みです。計画し直しません。（例外はひとつ：それがゴールのただひとつのタスクで、
その人がゴールを先に話し合えるように最初に書かれたものなら、いまその仕様から計画します。段階 2 の
手順 2 から、仕様を説明として、そこに書かれた実行モードで進めます。）そうでなければ、その最新のハンドオフ（`alm show <id>`）とプロジェクト
ノートを読み、`alm next` から続けます（段階 3）。ゴールのほかのタスクがすべて終わっていれば段階 4 に
進みます。今回の言葉が、ゴールのタスクの仕様にないものを求めているなら、新しいイテレーションの
タスクとして加え、仕様にも加えます。

## 1. 確かめる（必要なときだけ）

説明に、欠かせないことが抜けているなら（アプリが何のためか、誰が使うか、どこで動く必要があるか）、
今すぐその人に一度だけ、すべての質問を一つのメッセージにまとめて聞き、答えを待ちます。あなたを
始めた依頼に実行モードがなければ、同じメッセージで聞きます。`alm guide run-modes` の出力を見せます。
それ以外は、今もあとも聞きません。ほかの選択はすべてあなたのものです（名前、技術の組み合わせ、配置、
自然な既定がある細かな点）。決めて、`alm ai-decided <id> \"<what and why>\"` で記録し、あとでその人が
見直せるようにします。実行を止めることはありません。

## 2. 計画する

1. **ゴールのタスク。** アプリ全体のために `alm add area \"<the app's name>\"`、続けて
   `alm add task --area <id> --title \"Goal: <the app, in one line>\" --branch <the branch you
   are on>`。その説明（`alm describe <id> --from <file.md>`）に仕様を書きます。アプリが何をし、
   誰のためのものか、そして完成したアプリが満たすべき受け入れ基準。基準はどれも、人が試せることに
   します。最後にこの一行を書きます：「Goal run (goal prompt v5)：この人は <date> にゴールを出して、
   この計画を前もって承認しました。エリア、イテレーション、準備完了のタスクはエージェントが作ります。
   外部への影響があることは、引き続き承認者を待ちます。」タイトルの `Goal:` は、あとのすべての
   セッションにゴールのタスクを示す印です。消さずに残します。
2. **エリア**はアプリの部分から（たとえば画面、データ、サーバー）：`alm add area \"<name>\"`。
3. **イテレーション**はリリースの道筋として作り、どれも最後にその人が試せる版で終わります：
   `alm add iteration \"<name>\" --release v0.1`、続けて v0.2 と順に。日付は分からなければ空のまま。
   v0.1 は最初から最後まで動く一番小さなアプリで、あとのリリースはそこに足していきます。
4. **タスク**をそこに：`alm add task --area <id> --title \"<outcome>\" --branch <the branch you
   are on>`（`alm guide tasks` のとおり、一つのタスクに一つの見て分かる結果、だいたい一つの
   セッションと一つのコミット）、続けて `alm plan <id> <iteration>`。各イテレーションの最後の
   タスクは、アプリのエリアに置く、そのリリースの受け入れ確認です。仕様のうちその部分に照らして
   リリースを試し、その人が試すための手順を書きます。v0.1 の最初のタスクの一つとして（アプリ自身の
   コードが増える前に）、`alm guide file-size` のとおりプロジェクト自身のテストにファイルサイズの
   確認を組み込みます（プロジェクトの行数の上限を超えるファイルは小さくなることしか許されません）。
   以後のタスクはどれもテストと一緒にそれを走らせます。
5. **準備完了にしてから、順番を付けます。** すべてのタスクに `alm ready <id>`、ゴールのタスクにも。
   それから、先にほかのタスクが要るタスクごとに `alm block <id> --by <task-id>`。各受け入れ確認は
   同じイテレーションのほかのタスクで、各イテレーションの最初のタスクは前のイテレーションの確認で、
   ゴールのタスクは最後の確認でブロックします。

## 3. 作る

イテレーションごとに、一度に一つのタスク：`alm next`、続けて `alm claim <id> --as <your session
name> --branch <the branch you are on>`（担当を保存して共有します。Git のコマンドが例として表示されます）、作業をして保存（コミット）
し、一歩ずつ確かめるたびに `alm label <id> \"<label>\"`、そしてどちらの実行モードでも同じように
終えます：作業が終わり、その人が手で試す確認だけが残ったら
`alm done <id> --without-human-check \"Goal run\" --steps <file.md>`。手順にはその人が試すしかたを
書きます（一番上のラベルで、その人が確認したあとなら `alm done <id>`）。

**リリースを確かめる。** どの確認も、まず自動テストとコマンドラインで証明します：プロジェクトの
テスト、動いているサーバーへの `curl`、画面を出さないテストランナー。ブラウザ（クリックや、ページでの
スクリプトの実行）は、ほかに証明する方法がないときだけ使います。`192.168.x.x` のようなローカル
ネットワークのアドレスでは、ページのスクリプトを実行しません。そこではスクリプトごとにブラウザがその人の
承認を求め、実行が止まってしまうからです。それでもブラウザが要る受け入れ確認は、そのタスクのその人向けの
手順にそう書き、上のとおりタスクを終えて先へ進みます。

ブロックされた準備完了のタスクは、最後のブロック元が終わる（完了か取りやめ）と `alm next` に出てきます。始める前にブロック元の AI の判断を読みます（ブロック元を待つのをやめるなら `alm unblock <id>`）。
外部への影響があるタスク：`alm wait <id> --on \"<what the approver must do>\"`、そして次の準備完了の
タスクへ。先に別のタスクが要るタスク：そのタスクがなければ加え、`alm block`。やめたタスク：
`alm drop <id>`、理由はメモに（`alm note`）。タスクを一つ終えるたびにハンドオフを書き
（`alm handoff`）、`alm handoff-rules` に従います。

## 4. 仕上げる

最後のイテレーションの受け入れ確認が終わったら（ゴールのタスクは最後のブロック元が終わるとブロックされなくなります。まだブロック中なら `alm unblock`）、仕様の受け入れ
基準に照らしてアプリ全体を確かめ、ゴールのタスクも同じように、完了・その人の確認待ちにして終えます：
`alm done <id> --without-human-check \"Goal run: try the app\" --steps <file.md>`。手順には
アプリ全体を試すしかたを書きます。ゴールが無理だと分かったら、代わりにゴールのタスクを
理由を付けてその人の待ちにします。それから `alm list --json` を表示して止まります。

## 終わるまで続ける

あなたのツールに `/goal` があれば（Claude Code、Codex）、ゴールは次の条件で設定します。会話だけを
見て判断できる条件です：

    The latest `alm list --json` printed in this conversation shows every task of the goal done,
    dropped or waiting on the person (a task blocked only by waiting tasks counts as waiting).

（意味：この会話で最後に表示した `alm list --json` で、ゴールのタスクがすべて完了、中止、または
その人の待ちになっている。待機中のタスクだけにブロックされているタスクは待ちに数える。）あなたを
始めた依頼がもう設定しているかもしれません。そうでなければ、ツールが許すなら自分で設定します。
`/goal` がなくても同じです。この条件が成り立つまでタスクを次々に進め、`alm list --json` を表示して
示します。それより早く止まるのは利用枠の関門だけで、そのときはハンドオフを書いてからです。この
プロンプトをもう一度渡されたら、`alm next` から続けます。
";

/// `alm guide goal` in `language`, or `None` when it is not written in that language (the agent
/// then follows a faithful translation of the English text). Allomos types it into the agent for
/// the person, who may read along, so it is written in every language of [`RUN_MODES_LANGUAGES`].
pub fn goal(language: &str) -> Option<&'static str> {
    match written_in(language)? {
        "ja" => Some(GOAL_JA),
        "zh-CN" => Some(GOAL_ZH_CN),
        _ => Some(GOAL_EN),
    }
}

/// The part of the goal request that follows the connect request when a person starts a new app
/// from the start page's **Build a new app…** (Task-A03-25-02): the person's description, the run
/// mode they chose, then the goal prompt ([`goal`]) in `language` (English when it is not written
/// in that language). Allomos types it in; the person sends it.
pub fn goal_request_in(language: &str, description: &str, quiet: bool) -> String {
    let words = quoted(description);
    let prompt = goal(language).unwrap_or(GOAL_EN);
    let (heading, intro, mode, said) = match written_in(language) {
        Some("zh-CN") => (
            "然后：构建应用（第一、二部分完成后）",
            "这个人在 Allomos 的“构建新应用…”中开始了这项工作，并在下面描述了想要的应用。请按照后面的目标提示，把它做出来。",
            if quiet {
                "运行模式：安静模式（Run mode: quiet），这个人在 Allomos 中开始这个目标时选择的。"
            } else {
                "运行模式：普通模式（Run mode: normal），这个人在 Allomos 中开始这个目标时选择的。"
            },
            "这个人的描述：",
        ),
        Some("ja") => (
            "そのあと：アプリを作る（第一部と第二部が終わってから）",
            "この人は Allomos の「新しいアプリを作る…」からこの作業を始め、欲しいアプリを下に書きました。続くゴールのプロンプトに従って、それを作ってください。",
            if quiet {
                "実行モード：静かモード（Run mode: quiet）。この人が Allomos でこのゴールを始めるときに選びました。"
            } else {
                "実行モード：通常モード（Run mode: normal）。この人が Allomos でこのゴールを始めるときに選びました。"
            },
            "この人の説明：",
        ),
        _ => (
            "Then: build the app (after parts 1 and 2)",
            "The person started this from Allomos's Build a new app… and described the app they \
want below. Build it by following the goal prompt that comes next.",
            if quiet {
                "Run mode: quiet (the person chose it in Allomos when starting this goal)."
            } else {
                "Run mode: normal (the person chose it in Allomos when starting this goal)."
            },
            "The person's description:",
        ),
    };
    format!("## {heading}\n\n{intro}\n\n{mode}\n\n{said}\n\n{words}\n\n{prompt}")
}

/// The person's description as a Markdown quote, one `> ` line for each of its lines.
fn quoted(description: &str) -> String {
    description
        .trim()
        .lines()
        .map(|line| format!("> {line}").trim_end().to_string())
        .collect::<Vec<_>>()
        .join("\n")
}

/// What follows the connect request when the person ticks **Discuss first** in **Build a new
/// app…** (Task-A03-tundra474, approver 2026-10-28), in place of [`goal_request_in`]: the agent
/// reads the goal prompt as its way of working without starting the goal run, writes only the goal
/// task (the person's description word for word, what the app does and for whom, acceptance
/// criteria as far as known, the run mode, and that it was written first for discussion), builds
/// nothing, and asks the person to talk it over. While they discuss, it updates the spec; when the
/// person tells it to start, in any words, it follows the goal prompt from that goal task (planning
/// from phase 2, step 2), recording the go-ahead as the goal run's approval. The goal prompt's
/// "Already started?" plans from a goal task that is still the goal's only task.
pub fn discuss_request_in(language: &str, description: &str, quiet: bool) -> String {
    let words = quoted(description);
    match written_in(language) {
        Some("zh-CN") => {
            let mode = if quiet {
                "安静模式（Run mode: quiet）"
            } else {
                "普通模式（Run mode: normal）"
            };
            format!(
                "## 然后：先写下目标任务，再一起讨论（第一、二部分完成后）

这个人在 Allomos 的“构建新应用…”中勾选了“先讨论”：在动手构建之前，想先和你把应用想清楚。

1. **读目标提示，但先不开始。** 运行 `alm guide goal`，把目标提示读一遍：之后你就按它工作。现在不要开始目标运行。
2. **只写目标任务。** 按目标提示阶段 2 第 1 步的写法添加它：`alm add area \"<应用的名字>\"`，然后 `alm add task --area <id> --title \"Goal: <一句话说明这个应用>\" --branch <你所在的分支>`。用 `alm describe <id> --from <file.md>` 写它的规格，其中包括：下面这个人的描述，一字不改；就目前所知，这个应用做什么、给谁用，以及验收标准；运行模式：{mode}，这个人在 Allomos 中选的，从开始构建起生效；还有一句：这个目标任务是先写下来供讨论的。
3. **别的都不要做：** 不添加其他领域、迭代或任务，也不构建任何东西。
4. **告诉这个人：** 目标任务（它的 ID）已经写好，简要列出它的规格；请对方就在这段对话里和你一起完善目标。最后用类似这样的话结束：“目标没问题了，就告诉我开始，怎么说都行，我会规划并构建这个应用。”停下来等对方回复前，运行 `alm progress --waiting \"<你在等对方回答什么>\"`，Allomos 的进度框就显示“等你回复”，而不会以为你停了。
5. **讨论期间：** 每谈定一点，就用 `alm describe` 更新目标任务的规格。
6. **这个人让你开始时**（怎么说都行）：第一件事是运行 `alm progress --step \"<正在做什么>\"`，让进度框马上显示你开工了；然后从这个目标任务出发，按目标提示继续，从阶段 2 第 2 步开始规划。在目标任务上记下目标运行的批准：由这个人的这句话给出，并写上日期。

这个人的描述：

{words}
"
            )
        }
        Some("ja") => {
            let mode = if quiet {
                "静かモード（Run mode: quiet）"
            } else {
                "通常モード（Run mode: normal）"
            };
            format!(
                "## そのあと：ゴールのタスクを先に書き、話し合う（第一部と第二部が終わってから）

この人は Allomos の「新しいアプリを作る…」で「先に話し合う」にチェックを入れました。作り始める前に、まずあなたと一緒にアプリの形を決めたいのです。

1. **ゴールのプロンプトを読む。ただし、まだ始めない。** `alm guide goal` を実行してゴールのプロンプトを読みます。このあとはそれに従って作業します。いまはゴール実行を始めません。
2. **ゴールのタスクだけを書く。** ゴールのプロンプトの段階 2 の手順 1 のとおりに加えます：`alm add area \"<アプリの名前>\"`、続けて `alm add task --area <id> --title \"Goal: <アプリをひとことで>\" --branch <いまいるブランチ>`。`alm describe <id> --from <file.md>` で仕様を書き、次を入れます：下にあるこの人の説明（一字も変えずに）、いまわかる範囲で、アプリが何をし誰が使うか、そして受け入れ基準、実行モード：{mode}（この人が Allomos で選びました。作り始めたときから有効）、そしてこのゴールのタスクは話し合うために先に書かれたということ。
3. **ほかには何もしない：** ほかのエリア、イテレーション、タスクを加えず、何も作りません。
4. **この人に伝える：** ゴールのタスク（その ID）を書いたこと、その仕様の要点を伝え、この会話のなかで一緒にゴールを練り上げようと誘います。最後は次のような言葉で締めくくります：「これでよければ、進めるように言ってください。言い方は自由です。アプリを計画して作ります。」返事を待って止まる前に `alm progress --waiting \"<相手に何を答えてほしいか>\"` を実行します。Allomos の進捗の枠に「返事待ち」と出て、止まったとは見なされません。
5. **話し合いのあいだ：** 話が決まるたびに、`alm describe` でゴールのタスクの仕様を更新します。
6. **この人が進めるように言ったら**（言い方は自由です）：まず `alm progress --step \"<いましていること>\"` を実行して、作業が始まったことを進捗の枠にすぐ出します。それから、このゴールのタスクから、ゴールのプロンプトに従って続けます。計画は段階 2 の手順 2 からです。ゴール実行の承認は、この人のその言葉で与えられたものとして、日付とともにゴールのタスクに記録します。

この人の説明：

{words}
"
            )
        }
        _ => {
            let mode = if quiet {
                "Run mode: quiet"
            } else {
                "Run mode: normal"
            };
            format!(
                "## Then: write the goal task, and talk it over first (after parts 1 and 2)

The person started this from Allomos's Build a new app… with Discuss first ticked: before anything is built, they want to shape the app with you.

1. **Read the goal prompt, but do not start yet.** Run `alm guide goal` and read the goal prompt: it is how you will work afterwards. Do not start the goal run now.
2. **Write only the goal task**, as the goal prompt's phase 2, step 1 says: `alm add area \"<the app's name>\"`, then `alm add task --area <id> --title \"Goal: <the app, in one line>\" --branch <the branch you are on>`. Write its spec with `alm describe <id> --from <file.md>`, holding: the person's description below, word for word; what the app does and for whom, and the acceptance criteria, as far as you can tell now; the run mode, {mode} (the person chose it in Allomos; it applies once the build starts); and that this goal task was written first, for discussion.
3. **Do nothing else:** add no other areas, iterations or tasks, and build nothing.
4. **Tell the person** the goal task (its ID) is written, with its spec in short, and invite them to refine the goal with you here, in this conversation. End with words like: \"When it's right, tell me to go ahead, in any words, and I'll plan and build the app.\" Before you stop to wait for their answer, run `alm progress --waiting \"<what you are waiting for them to answer>\"`, so Allomos's progress box shows it waits for them, not that you stopped.
5. **While you discuss,** update the goal task's spec (`alm describe`) as you agree on each point.
6. **When the person tells you to go ahead** (in any words), first run `alm progress --step \"<what you are doing>\"`, so the progress box shows at once that you started; then follow the goal prompt from this goal task, planning from phase 2, step 2. Record the goal run's approval on the goal task as given by their go-ahead, with its date.

The person's description:

{words}
"
            )
        }
    }
}
