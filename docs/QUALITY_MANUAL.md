# Quality manual

**What this repository makes.** One packet a fortnight for each venture: the questions its buyers ask AI assistants, who is cited first, why it is not us, and what to write or fix. It also makes a daily check of the closest questions and a daily report. All of it goes to Control Center.

**What 11 out of 10 means.** The fixes win questions. Freeze 20 lost questions, ship the kits for 10 picked at random, leave 10 alone, and ask every assistant all 20 again three times, at two weeks and at six. The kits pass if at least 4 of their 10 move to a first citation and they beat the untouched 10 by at least 3. Krish marks each kit send, amend or decline before it ships, and at least 8 of 10 go unchanged. These numbers are a proposal.

**Where it stands, 24 December 2026.** Far from that. The share of questions where we are cited first is 1.5%, against 25.5% planned for this week ([NOW.md](../NOW.md)). Research was stored on 20 December for the first time since 8 November, with ChatGPT silent. No shipped fix has ever been checked by a verify run, so nobody knows whether a kit works.

## How to use this

1. Pick one part below. Read its entry, then the document it links to.
2. Follow [The loop](#the-loop). Change one thing.
3. Prove it with the named check, then with the named judge on the next real run.
4. Write the reading into **Last result** with its date. If something got through, add a row to the misses table.

This repository is public. Examples here come from the invented fixtures in `tests/fixtures`; real questions, kits, answers and spend stay in Control Center ([NEVER-PUBLISH.md](NEVER-PUBLISH.md)).

`npm test` runs every test in `tests/` on every pull request, and a pull request merges itself only when that is green.

## The parts

### Asking the assistants

- **Bar.** Every assistant asked gives answers, and every answer comes from a web search. An answer that failed is unknown, never a loss. Spend stays inside 30 USD a fortnight, 23 of it research (Krish, 14 November and 15 December).
- **Good.** 20 December: eight ventures asked, with Perplexity, Claude and, for the first time on schedule, Grok answering ([the run](https://github.com/krishanraja/answers-engine/actions/runs/50609762205)).
- **Bad.** The same run: every ChatGPT ask came back 404 because the provider had retired the model, and the run stayed green. Before that, about 87% of ChatGPT answers since September carried no citation, because the search was never forced (commit 99bf7de, 13 November).
- **Check.** Blocks the merge: `npm test` runs `tests/protocol.test.ts` (an assistant that answers nothing fails the run), `tests/clients.test.ts` (search is required) and `tests/run-cap.test.ts` (the cap). They use faked answers, so they cannot see a provider change something. The live run then fails by itself.
- **Judge.** The run's report in Control Center, which counts answers and failures for each assistant.
- **Last result.** 20 December, the last research run: Perplexity, Claude and Grok answered, ChatGPT did not. 22 to 25 December, the daily check: ChatGPT's replacement model answered its one question on each of the four days, with a search each time ([25 December](https://github.com/krishanraja/answers-engine/actions/runs/51835909397)). It has not been asked a full run's questions yet.
- **Raise it.** Read the run of 3 January 2027 for ChatGPT's answers and failures. Then add each model's published retirement date beside its id in `src/config/run.ts`, and a line in the daily report (`src/protocol/reports.ts`) from 30 days before it. Do not make that a test: a date would turn unrelated pull requests red.
- **Stop when.** Two research runs in a row have every counted assistant answering.

### The first-citation reading

- **Bar.** The share counts only questions asked that fortnight; a question not asked stays unknown (Krish, 12 November, [NORTH_STAR.md](NORTH_STAR.md)). A question picked for repeat asks is won on 2 of 3 answers from one assistant, a rule this repository set.
- **Good.** `tests/panel.test.ts`, "one first citation in three samples is not a win, two are".
- **Bad.** Until 13 November the first citation recorded for Claude was the first search result it saw, whether or not its answer cited it (commit 99bf7de).
- **Check.** Blocks the merge: `npm test` runs `tests/panel.test.ts`, `tests/40-probe.test.ts` and `tests/protocol.test.ts`. They prove the counting rule. They do not prove that the assistants' own pages show the same first source.
- **Judge.** Control Center, which computes the share from the stored answers with its own code.
- **Last result.** 1.5% on 20 December, without ChatGPT ([NOW.md](../NOW.md)). The reading of 3 January cannot be compared with it: ChatGPT answers again, and the questions nearest a win are asked first, so a run the cap stops can show a higher share with nothing won. Compare the panel moves instead, question by question. From that run the report also shows the share without the held ventures and without the questions marked not worth chasing, for information only.
- **Raise it.** Prove the reading before acting on it: open 20 stored answers in each assistant by hand and record how often the first source agrees. Then add the disagreements to `tests/clients.test.ts` with invented hosts.
- **Stop when.** The first source agrees in 18 of 20, a proposed line.

### The questions asked

- **Bar.** Questions a buyer would type, up to 25 a venture, or up to 30 when a venture requests its own. A venture's requests go first, word for word. A question the model writes may not name our own product, since we would win it without earning it.
- **Good.** "What is a personal AI writing style?" in `tests/fixtures/expected/packet.ctrl.json`: a buyer's problem in a buyer's words.
- **Bad.** "Is Heartside a good gift shop?", an invented example in `tests/30-propose.test.ts`. Until 24 December the model was told not to write such a question and nothing stopped it.
- **Check.** Blocks the merge: `npm test` runs `tests/30-propose.test.ts` (names, duplicates, length) and `tests/answers.test.ts` (requests first and whole). Products whose names are common words are not caught (`config/subjects.json`). Nothing scores whether a question is worth winning.
- **Judge.** Krish, or the venture's own engine when it sends the request.
- **Last result.** Never measured.
- **Raise it.** Have Krish mark 20 stored questions keep or drop, once, in Control Center. Then put the reasons he drops into the prompt in `src/pipeline/30-propose.ts`, with an invented example of each.
- **Stop when.** He keeps 16 of 20, a proposed line.

### Why a question is not won

- **Bar.** One of six causes per question, listed in [PACKET.md](PACKET.md) under "Why a question is not won". What nobody looked at is `unknown`.
- **Good.** The first recommendation in `tests/fixtures/expected/packet.ctrl.json`: retrieved and not cited, with our page named and the page cited first described.
- **Bad.** Until 24 December, a run that could not read our site called every question it could not place "no page of ours answers it" and advised writing one. We might already have had the page.
- **Check.** Blocks the merge: `npm test` runs `tests/diagnosis.test.ts` (each cause, and an unread site), `tests/answers.test.ts` (a whole run with the site not reached, and with every page refused) and `tests/site.test.ts`. A site read only in part still counts a page it missed as no page: at most 25 pages a host are read. They do not say whether the right page was matched: that rests on shared words in a title, at a line of 0.35.
- **Judge.** The person who opens the page named and the page cited first. None is assigned.
- **Last result.** Never measured against a person's reading.
- **Raise it.** Take 20 questions from the run of 3 January, name the cause by hand without seeing the engine's, and compare. Then move the matching line in `src/config/run.ts` (`PAGE_MATCH_MIN`) only if the wrong ones share a pattern.
- **Stop when.** 17 of 20 agree, a proposed line.

### Recommendations

- **Bar.** Up to five a venture, each saying why we can win it, and none for a question a large platform owns. Every number comes from that run.
- **Good.** The first two recommendations in `tests/fixtures/expected/packet.ctrl.json`: each names something the sites cited today cannot have.
- **Bad.** 8 September: the first output was read and rejected for "a very vanilla understanding of what is on offer": it recommended whatever we were absent from ([BUILD-LOG.md](BUILD-LOG.md), "absence is not opportunity"; commit a17a5f3).
- **Check.** Blocks the merge: `npm test` runs `tests/60-digest.test.ts`. It proves that a question marked not worth chasing is never also recommended, and that a missing reason is left empty. It does not check the numbers inside the model's sentences or whether the reason is any good.
- **Judge.** Krish, on his list in Control Center.
- **Last result.** Stored for eight ventures on 20 December. No accept or decline is recorded here.
- **Raise it.** Refuse a title, angle or reason that holds a number missing from its evidence, the way `src/pipeline/65-voice.ts` already does for rewording, and fall back to the plain version. Then record each decline's reason beside the winnability rules in `src/pipeline/60-digest.ts`.
- **Stop when.** Krish accepts 8 of 10 unchanged, a proposed line.

### Win kits

- **Bar.** One question, one page to write or fix, the pages it must beat and the repository that ships it. The next run counts it as won when it is cited first on 2 of 3 answers from one assistant (`VERIFY_SUCCESS` in `src/pipeline/62-kits.ts`). Krish holds Legibility and Full Time, so they get none.
- **Good.** No kit has won yet. The nearest thing: up to 13 November, the only citation of ours in two fortnights went to a mindmake.co answer page written for exactly that question ([the brief of 13 November](briefs/2026-11-13-aeo-specialist.md)).
- **Bad.** Until 21 December kits for ctrl.mindmake.co and krishraja.com were addressed to a repository that does not ship those sites (commit addae2c).
- **Check.** Blocks the merge: `npm test` runs `tests/diagnosis.test.ts` (what a kit holds and who gets none), `tests/kits.test.ts`, `tests/host-repos.test.ts` (who ships it) and `tests/venture-contract.test.ts` (how a shipped page is declared). They cannot say whether the page would win.
- **Judge.** The assistants, asked again after the page ships. The venture's own growth engine proposes the kit and Krish decides.
- **Last result.** No kit has been measured after shipping. Since 26 December the research run also notices a page no venture declared; none has been noticed live yet. The daily report also says how many first citations each research run still needs, by venture, and says unknown when an input was not read (`tests/forecast.test.ts`; not yet seen in a live report). From 3 January the report names each kit that has waited a fortnight and the engine that holds it. Verify runs, which re-ask a shipped question, have never gone live.
- **Raise it.** Ship one kit through a venture's engine, which follows [VENTURE-CONTRACT.md](VENTURE-CONTRACT.md) to name the page before it ships and declare it after. Then propose the verify run Krish must approve (at most 3 USD each; [README](../README.md), "The verify lane"). Then run the test at the top of this page.
- **Stop when.** A cause fails three kits in a row: stop making kits for it until the method changes.

### Cited pages, brand checks and outcomes

- **Bar.** Unknown is never written as zero. A mention counts only when the page links to us or prints the name as a whole word. At most 3 brand checks a venture.
- **Good.** `tests/outcomes.test.ts`, "missing is unknown, never zero".
- **Bad.** None recorded: nobody has checked one of these readings against its source.
- **Check.** Blocks the merge: `npm test` runs `tests/cited-pages.test.ts`, `tests/brand.test.ts`, `tests/outcomes.test.ts` and `tests/off-site-routes.test.ts`. A mention that a script writes into a page is missed.
- **Judge.** A person opening the page. None is assigned.
- **Last result.** Never measured. Which ventures have brand checks set is read live in Control Center.
- **Raise it.** Open 10 pages marked as not mentioning us and record any that do. Then write the first brand check for each venture that has none, in Control Center.
- **Stop when.** 10 of 10 agree.

### The daily close check

- **Bar.** Up to ten questions nearest to a first citation, asked every day for at most 0.50 USD (Krish, 15 December). A day that asks nothing because research is older than 28 days fails.
- **Good.** 21 December: its first question asked and stored ([the run](https://github.com/krishanraja/answers-engine/actions/runs/50906506746)).
- **Bad.** 16 to 19 December: green every day while asking nothing (commit a3def20).
- **Check.** Blocks the merge: `npm test` runs `tests/close.test.ts`, which runs a whole day offline, stale research included.
- **Judge.** The next research run, which asks the same questions again.
- **Last result.** 22 to 25 December: one question a day, and Claude, Perplexity and ChatGPT each answered it every day. On 21 December ChatGPT returned 404. Later days are read live in the runs of `.github/workflows/aeo-close-daily.yml`.
- **Raise it.** Compare the daily answers with the research of 3 January and note how often they agree.
- **Stop when.** It finds no change that the fortnightly run would have missed, in eight weeks. Then turn it off and save up to 7 USD a fortnight.

### The report to Control Center

- **Bar.** One report a run, valid against the copied schema, read back by its digest. An assistant that answered nothing makes it `degraded`.
- **Good.** Every daily run read from 10 to 21 December succeeded ([STATE.md](STATE.md)).
- **Bad.** 23 October: a second wake on one day was refused as `report_conflict`. Until 26 December a run already at its 23 USD ceiling could ask Krish for a higher cap that the code would have ignored.
- **Check.** Blocks the merge: `npm test` runs `tests/protocol.test.ts`, `tests/autonomy.test.ts`, `tests/bundle.test.ts` and `tests/packet.test.ts` against a local stand-in. Run by hand: `npm run rehearse` asks production whether it accepts the packet's shape and writes no packet.
- **Judge.** Control Center's own validator.
- **Last result.** 20 December: eight packets accepted and the report delivered `ready`. The runs of 22 November and 6 December asked their questions and stored nothing.
- **Raise it.** Run the AEO rehearsal workflow before each research Sunday. It is free, and it checks the packet's shape only. Then copy the protocol again when a report says the copy is behind.
- **Stop when.** Four research runs in a row store every packet.

### Brave index check

- **Bar.** Whether Brave ranks each kit's page for its question, at most 10 a day and 0.05 USD (Krish, 14 November).
- **Good.** 20 December: every request answered.
- **Bad.** Every request sent before 8 December was malformed and Control Center refused it, while the runs stayed green (commit adea271).
- **Check.** Blocks the merge: `npm test` runs `tests/index-check.test.ts`: the cap and the shape of a request. A live day on which every request is refused still does not fail the run.
- **Judge.** Control Center's stored answers.
- **Last result.** 20 December, above. What the answers said is read live in Control Center.
- **Raise it.** Put a hold in the report when every request fails. Then set the rankings beside the questions Claude did not retrieve.
- **Stop when.** Two runs show it predicts nothing.

## The loop

Use "What Get going does" in [GET-GOING.md](GET-GOING.md): one step, one pull request, ticked in the same pull request. Before you commit, run `npm test`, `npm run typecheck`, `npm run check:config` and `node scripts/check-quality-manual.mjs`. If a packet changes on purpose, change the expected packets in `tests/fixtures/expected` by hand and say why in the commit. Close with a note in `now-notes/`. The next research runs are 3 and 17 January 2027; read the result there.

## Focus on

- One verify run on one shipped page. Built on 13 November (commit 8c849f3) and never live.
- The first full research run with ChatGPT answering, 3 January 2027, before anybody compares two readings of the share.
- The run of 3 January: eight packets stored, every counted assistant answering, no `site_unread` in the logs.
- Where nobody has judged the work: questions, causes and recommendations have rules and no marked examples.

## Avoid

- Trusting a green run. Twice the research asked its questions and stored nothing (22 November, 6 December).
- Reading absence as opportunity (commit a17a5f3), or an unread page as a missing one.
- A retry with its own budget. On 14 November the second try started a fresh cap (commit 5b5c0b0).
- Merging while any check is red. #97 did on 22 December (commit 332d995).
- Bringing back the removed call transcript service, or a browser for the site reader (commits 0c33506 and b70a8e1).

## Misses that became checks

| Date | What got through | The check now |
|---|---|---|
| 8 September | Questions owned by large platforms were recommended | `tests/60-digest.test.ts` |
| 13 November | Most ChatGPT answers made no search | `tests/clients.test.ts` |
| 14 November | A retry spent a second cap | `tests/run-cap.test.ts` |
| 19 December | The daily check was green while asking nothing | `tests/close.test.ts` |
| 21 December | An assistant answered nothing and the run was green | `tests/protocol.test.ts` |
| 22 December | A pull request merged with a red check | `tests/auto-merge-guard.test.ts` |
| 24 December | An unread site was reported as a missing page | `tests/diagnosis.test.ts`, `tests/answers.test.ts` |
| 24 December | A proposed question could name our own product | `tests/30-propose.test.ts` |
| 8 December | Every index check was refused and the run was green | no check yet: the request's shape is tested, the live refusal is not reported |

## Open

- Whether a kit wins a question. Needs a shipped page, then Krish's yes to a verify run of at most 3 USD.
- Gemini's answers count in the share from the first research run that can read `AEO_GEMINI_COUNTS` as `true`; on 28 December 2026 it was still empty (Ruling, Krish, 2026-12-26: "Yes to all", to counting Gemini from 3 January). It is already asked, so counting it costs nothing more. That first reading cannot be compared with 20 December 2026.
- Prospects and companies to be like. The code reads them too ([README](../README.md)); the run of 20 December asked ventures only.
- Themes from sales calls. No call source is connected, so every packet says `transcripts_unavailable`.
- Rewording in Krish's voice is built and has never run live. He had approved no voice rule when last read, on 8 November.
- The daily Exa check is built and shut by one repository variable (README, "Repository variables"). It would cost at most 0.05 USD a day.
