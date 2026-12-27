---
repo: krishanraja/answers-engine
product: answers-engine (formerly AEO-Engine)
as_of: 2026-12-27
head: 42848da
lifecycle: building
production_url: none
state_doc: docs/STATE.md
history_log: docs/history/LOG.md
truth_files: [docs/packet.schema.json]
authority_order: [docs/packet.schema.json, docs/PACKET.md, docs/STATE.md, README.md, docs/BUILD-LOG.md]
steward: https://github.com/krishanraja/ai-harness/blob/main/docs/steward/RUNBOOK.md
never_publish: [any credential or secret name beyond the README table, any call participant name or email, any transcript text or theme paraphrase, any prospect company name or room target, any engine answer snapshot, any cost ledger figure]
---
# answers-engine: where it is right now

## What it is

answers-engine (formerly AEO-Engine) is the fortnightly answer-engine research machine for Krish Raja's ventures, the companies he wants to sell to, and the companies he wants to be like. A Node and TypeScript pipeline on GitHub Actions, it asks the AI assistants the questions those buyers ask, records who is cited and whether we are, reads the fortnight's calls for what buyers said, scores the demand behind each question, and POSTs one packet per subject to Control Center (`docs/packet.schema.json`), which turns the recommendations into content ideas. It holds no subject list of its own; Control Center's registry is the input.

## Who it is for and why it matters for Mindmake

The job is a first citation on more of the questions buyers ask. The packet answers, per venture, "which buyer question are we invisible on, and who is cited instead"; per prospect, "what would this company's leaders see if they asked an assistant about their own problem, and is Mindmake in it"; per aspiration, "which of their pages get cited, and why". For the room_face buyer (a senior leader at a PE or VC backed media, adtech, publishing or data business, quietly behind on what is coming) the machine is proof that one person can run demand research on AI agents with the evidence left in: every number in a digest is measured that run, every unknown stays unknown, and a failed engine call writes nothing rather than a guess. Angles a writer can use: the OS reads its own calls and refuses to name anyone in them; the demand score says out loud that there is no prompt-volume corpus and scores from proxies; the run has a price cap it counts against, not a bill it discovers.

## Where it is right now (as of 2026-12-27)

<!-- north-star-state {"week_of":"2026-12-21","week_target":25.5,"current":1.5,"current_as_of":"2026-12-20","current_source":"AEO-Engine's research as Control Center holds it (growth_geo_probes and growth_aeo_subjects): questions where a product of ours is the first citation, over the questions asked in the newest research fortnight; a question not asked stays unknown, never lost (Ruling, Krish, 2026-11-12), read by Control Center","urgency":4,"urgency_reason":"at 6% of this week's target"} --> **North Star number: U4, far behind.** Share of tracked buyer questions where Mindmake or one of its products is the first citation: 1.5%, against 25.5% this week, on the way to 50% by 31 January 2027. A bold swing every day; work that does not move the number waits.

- Krish has set the two repository variables. Gemini's answers count from the research run of 3 January 2027, and the daily Exa search check is switched on. The first daily report's log to show both is due on 28 December. (2026-12-27)
- Control Center accepted the first daily report on protocol 1.62.0, on 27 December. Our copy of the protocol was one sentence behind and is copied again. (2026-12-27)
- The documents agree with the day's decisions: the deadline is 31 January 2027 everywhere, the protocol copy is 1.62.0, and the engine no longer asks Krish whether Gemini counts, only to set the two repository variables he said yes to. (2026-12-26)
- Krish moved the North Star's deadline from 25 to 31 January 2027. The target stays 50 percent. The North Star file and this repository's brief say so, and `docs/DEADLINE-CHOICE.md` is gone because he has chosen. (2026-12-26)
- The copy of Control Center's protocol 1.62.0 is its final text, byte for byte. Nothing this engine sends or reads changed. (2026-12-26)
- Krish said yes to the daily Exa search check and to counting Gemini's answers from the research run of 3 January 2027. Each starts when he sets its repository variable. The first reading with Gemini cannot be compared with 20 December, and its report says so. (2026-12-26)
- The protocol copy is 1.62.0. The daily report's objective carries the forecast, and a reading past 15 days is a hold that says its age, each only where Control Center says it takes one. (2026-12-26)
- Steps 14 to 21 of `docs/GET-GOING.md` are built. The next paid research run is Sunday 3 January 2027. (2026-12-26)
- The daily report now names the two switches that wait on Krish, the Exa search check and whether Gemini's answers count in the share, with what each does and where to set it. Neither was changed. (2026-12-26)
- Once Krish approves the ladder plan or the recalibration, the daily report asks him "On track?" the morning after each research run and once a week. The research report also names each win kit that has waited a fortnight with no page, and which venture's engine holds it. (2026-12-26)
- The daily report now says how many first citations the North Star needs by each research run left up to and including 31 January 2027, and what each venture must do. When even the questions one step from a win would not be enough, it asks Krish to recalibrate. It never changes the North Star itself. (2026-12-26)
- The research run now notices a page of ours that answers a win kit's question even when no venture declared it, and puts the question forward for the off-week re-check. Nothing is asked again until Krish approves the plan and then the run. (2026-12-26)
- From 3 January 2027 the research report shows the share of questions where we are cited first in four ways on one line: as counted now, without the ventures Krish holds, without the questions marked not worth chasing, and without both. The number that counts is unchanged. (2026-12-26)
- The next paid research run, on 3 January 2027, asks each venture's questions nearest a win first, so the spending cap leaves out the long shots. That can raise the share with nothing won, so the report of that day opens by saying it cannot be compared with 20 December. (2026-12-26)
- The engine no longer asks Krish to raise the research spending cap to an amount its own code refuses. At the 23 USD ceiling it makes no such ask and says what would have to change instead. No ceiling moved. (2026-12-26)
- `docs/VENTURE-CONTRACT.md` tells a venture's growth engine how to ship a win kit: name the page before it ships, declare it the day it is live. Its quotations are held to the protocol copy by a test. No venture has shipped a kit yet. (2026-12-26)
- ChatGPT answers again. The daily checks of 22, 23, 24 and 25 December each asked it one question and got an answer, with no `openai_404`. It has not yet been asked a full research run's questions. The next build steps (14 to 24) are written in `docs/GET-GOING.md`. (2026-12-26)
- ChatGPT is asked on a current model again (`MODELS.openai`, `src/config/run.ts`), not yet proven live. An ask a provider refuses unbilled gives its estimate back to the cap, so one dead assistant no longer stops the others, and an assistant that answers nothing degrades the report, is held as `assistant_silent` and fails the run. Research runs on 3 and 17 January 2027 and not on 10 January. (2026-12-21)
- **Research landed again on Sunday 20 December** ([run](https://github.com/krishanraja/answers-engine/actions/runs/50609762205)): eight ventures asked, eight packets accepted by Control Center, one report delivered `ready`, the first research stored since 8 November. The 1.5% above comes from it. **ChatGPT is not in that reading:** every ChatGPT ask came back 404 because OpenAI had retired the model, and the failed asks used up part of the run's cap, so every assistant but Claude stopped about half way through each venture's questions. The code is fixed (the line above); the share gets a ChatGPT answer again from the research of 3 January 2027 at the earliest.
- **Answering:** Perplexity, Claude (on the subscription) and, since 20 December, Grok. Gemini was asked on 20 December and not counted; Krish set `AEO_GEMINI_COUNTS` on 27 December, so its answers count from the research of 3 January 2027.
- **Daily close check: working since 21 December.** It asked its first question that day ([run](https://github.com/krishanraja/answers-engine/actions/runs/50906506746)), stored the result and stayed inside its cap. Perplexity and Claude answered; ChatGPT came back 404 here too, before the model was replaced that night, so the next daily check is the first to ask the new one.
- **Win kits belong to the ventures' own growth engines** (`aeo_kits_delivered` is on), so this engine proposes none. Verify runs are built and have never gone live: they need a shipped question or an approved plan, then Krish's yes to the spend. Held: Legibility and Full Time get no kit until Krish releases them (`config/subjects.json`).
- **The daily directive** has succeeded every day read, 10 to 21 December. The protocol copy is Control Center's 1.62.0 bundle (copied 26 December). Any 1.x still works; each run says when Control Center serves a newer one (`protocol_copy`), and a session clears that by copying the bundle again byte for byte (`tests/bundle.test.ts`).
- **The Exa check is switched on, not yet seen running.** Every scheduled run to 26 December was skipped because the variable `AEO_EXA_CHECK` was not `on`. Krish set it on 27 December 2026.

## What changed recently

- 2026-12-25 The North Star file now names the goal of Krish's that this repository serves, says in one line what the repository is for, and both lines were then rewritten as plain sentences that make sense to someone who has never seen the project. The North Star, its number, target and date are unchanged.
- 2026-12-24 `docs/QUALITY_MANUAL.md` says how good each part is, what checks it and how to raise it, and CI checks that every file and command it names is real. Two faults are closed in code, tested offline and first live on 3 January 2027: a site nobody could read is `unknown`, where it used to be reported as a missing page to write; and a question the model writes may not name our own product.
- 2026-12-23 The nightly docs steward is pinned to ai-harness #424, so its work lands even when main moves while it writes. Before, such a night went to a fallback branch. (2026-12-23)
- 2026-12-22 A pull request merges itself only when no check on its head commit has failed or is still running. #97 merged on 22 December while its closeout check was red, because only the run named CI was counted. A pull request labelled keep now waits for Krish. (2026-12-22)
- 2026-12-22 The protocol copy is Control Center's 1.61.0 bundle, and this page no longer lists the three faults that #96 fixed (the retired ChatGPT model, the old copy, the double Sunday at new year). (2026-12-22)
- 2026-12-21 The fortnight is counted from a fixed Sunday in the workflow and the code, held equal by a test, because a 53 week year made two odd weeks in a row. The spend ask carries its run page and counts. Fixes for ctrl.mindmake.co and krishraja.com are addressed to the repositories those sites ship from now. The protocol copy is Control Center's 1.60.0 bundle.
- 2026-12-21 The documents were checked against the run logs, and three things they said no longer hold: the 20 December research was not lost, Grok's key is set, and the Exa check is not on. The logs also showed what no document did: a green run in which ChatGPT answered nothing.
- 2026-12-19 Branch claude/false-green-sweep: the daily close check exits 1 when no venture holds research or the newest is older than 28 days (AEO close daily ran green asking nothing on 2026-12-16 to 2026-12-19); closeout-fold.yml no longer copies the hook's hash (CI on #63 failed every push since 2026-12-12).
- 2026-12-15 Krish's "do all the rest" approved both open decisions here, so the close check no longer waits on a variable and the objective's target is the ladder, with no fixed number kept in this repository.
- 2026-12-15 Built and tested offline (Ruling, Krish, 2026-12-15): the site reader checks each answer page's Markdown copy says the same words as the page and whether `/llms.txt` lists it; a daily close-question check (at most ten questions, 0.50 USD, gated on `AEO_CLOSE_CHECK`), with the research run held to 23 so the fortnight stays inside 30; off-site routes per lost question (packet feature `off_site_routes`); AI crawler counts in kit evidence (`never_fetched_by_ai`); Grok on the xAI Responses API (`grok-4.7`). Nothing has run live.
- 2026-12-08 The Brave index check and the Exa check now send a null `subject_ref`. Control Center's desk refuses `product:<slug>` for the whole batch, so every index check so far was refused. The Exa check also reads a search's results from `evidence`, the field Control Center sends. 410 tests pass. Krish said yes to the Exa check that day.
- 2026-12-08 Built and tested offline on branch `claude/kind-pasteur-lr07rf`. A daily check asks Control Center's research desk (`search`, Exa) whether each page a venture shipped or targets comes back for its buyer question, and logs counts only. It does not run yet: it needs Krish to set `AEO_EXA_CHECK` to `on`, and Control Center to offer `search` to `aeo-engine` (today it offers `index_check` only). Never counted in the North Star share. From the strategist's memo of that day.

## What is next and what is waiting on Krish

- Next (2026-12-27): Step 23 of `docs/GET-GOING.md`, the check of 20 stored answers by hand, then read the research run of Sunday 3 January 2027.
- Nothing waits on Krish before the research run of Sunday 3 January 2027: he set `AEO_GEMINI_COUNTS` and `AEO_EXA_CHECK` on 27 December 2026.
- Closed: the hold on Control Center migration 20261204320000 (2026-12-19). The run of 20 December stored all eight packets with the status the old table refused.
- North Star check (2026-12-27): holds.

## Read next

1. `docs/packet.schema.json`: the contract. Everything the engine produces validates against it.
2. `docs/PACKET.md`: the contract in plain English, field by field, and the week timing.
3. `docs/STATE.md`: what is live, what is built but not proven, what is waiting.
4. `README.md`: how it runs, the stages, the secrets by name.
5. `docs/BUILD-LOG.md`: the why, the failure and the mechanism behind each change.
6. `docs/NEVER-PUBLISH.md`: what a writer may not take from this repo.
7. `docs/NORTH_STAR.md`: the aim Krish set; only he changes it.
8. `docs/GET-GOING.md`: the build checklist that "Get going" works through, one unticked step at a time.
9. `docs/CONTROL-CENTER-BRIEF.md` and `docs/control-center/ENGINE-PROTOCOL.md`: the growth engine protocol this engine reports through, as Control Center briefed it (with how this repository answers 1.20.0) and a copy of its spec. The spec lives in [Control Center](https://github.com/krishanraja/control-center/blob/main/docs/app/growth/ENGINE-PROTOCOL.md); the copy is 1.62.0, taken on 26 December 2026.

## Do not trust

- `docs/control-center/`: Control Center's protocol bundle (`docs/app/growth/protocol-bundle/`), copied byte for byte: ENGINE-PROTOCOL.md, both schemas, the worked example and `bundle.json` (version 1.62.0, each file's sha256, one `bundle_sha256`). Never edited here: a new version is a fresh copy, which `tests/bundle.test.ts` checks, and each run reports `protocol_copy` against the bundle capabilities serve (`src/protocol/bundle.ts`).
- `docs/NORTH_STAR.md`: its stamp (2026-11-12) is older than the latest code changes. The text is Krish's and stands; only he changes the file, stamp included.
- `AGENTS.md`, the Krish canon block: belongs to the harness; its start marker names its release.
- The name `AEO-Engine`: the repository became `answers-engine` on 2026-11-24. The old name stays in `docs/NORTH_STAR.md`, `docs/HARNESS_CONTEXT.md`, the schema's `$id`, code and dated records, and redirects.
- `docs/BUILD-LOG.md`: no entries between 2026-09-08 and 2026-10-19 or between 2026-10-19 and 2026-11-11, so the usage meter, the Claude probe timeout, the fortnightly schedule and the voice pass are recorded in `docs/STATE.md`, `docs/history/LOG.md` and "What changed recently" instead. Its 2026-09-08 line that every client carries a 120 second timeout no longer holds for the Claude probe path (four minutes, `docs/STATE.md`).
