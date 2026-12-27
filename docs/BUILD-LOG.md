# Build log

Dated entries, newest first. Each one says why it was done, what failed or would have failed without it, and the mechanism. Control Center's build-signal ingest reads this file; keep names of people, prospects and secrets out of it.

## 2026-12-27: one more sentence in the copy of the protocol

Why: the daily report of 27 December was accepted, and said the copy was
behind. Control Center had added one reason to its list of why a person is not
emailed (`opted_out`), at the same version, 1.62.0.

Mechanism: the bundle is copied again, byte for byte. This engine emails
nobody, so nothing it sends or reads changed.

Limit: Control Center changes the text without changing the version, so only
the hash shows it. A copy that is behind never holds a run.

## 2026-12-26: the documents say what is true after a day of decisions

Why: a fresh reader found lines the day's decisions had overtaken. The one that
mattered was "Waiting on Krish" in `NOW.md`: `parseWaitingOnKrish` puts it in
the daily report, so the engine would have asked him again whether Gemini
counts, which he answered that day.

Mechanism: that line now asks only for the two repository variables he alone
sets. The state line's deadline, the protocol version, a pointer to a deleted
file and "even-week Sunday" are corrected. Off weeks are counted from 20
December 2026, not by the number of the week.

Limit: `NOW.md` was edited by hand this once, because closeout notes cannot
reach those lines. The stamp in `docs/NORTH_STAR.md` still says 12 November:
only Krish changes that file.

## 2026-12-26: the North Star's deadline is 31 January 2027

Ruling (Krish, 2026-12-26): "Move it to 31 January", the North Star's deadline, from 25 January. It replaces his "Yes to all" to 25 January earlier the same day.

Mechanism: two dates in `docs/NORTH_STAR.md`, on his yes to exactly that, and
the Objectives row of `docs/CONTROL-CENTER-BRIEF.md`. The Aim row already said
31 January. The target stays 50%. `docs/DEADLINE-CHOICE.md`, which held the
choice, is removed. The daily forecast (`src/protocol/forecast.ts`) counts the
research run on the deadline day and asks it for the whole 50%.

Limit: 31 January is itself a research Sunday, and GitHub often starts the run
hours late, so its reading may arrive only at the very end of the day. Control
Center's registry row went back to 31 January at 20:33 UTC that day.

## 2026-12-26: the final text of protocol 1.62.0

Why: Control Center changed the shared text after this engine copied it, and
kept the version number.

Mechanism: the five files in `docs/control-center/` are copied again, byte for
byte, from control-center commit a8b8e849. Nothing in the new text changes
what this engine sends or reads. Krish's decisions were checked too: Control
Center answers one read with every decision since the date asked, oldest
first, up to its own limit, and gives no page to ask for, so
`getDecisions` in `src/clients/growthEngine.ts` already reads all it serves.

Limit: past that limit the newest decisions would be the ones left out, and
the answer does not say so.

## 2026-12-26: his yes to the search check and to counting Gemini

Why: Krish answered the open choices.
Ruling (Krish, 2026-12-26): "Yes to all", to switching on the daily search check.
Ruling (Krish, 2026-12-26): "Yes to all", to counting Gemini's answers from 3 January.

Mechanism: the two repository variables stay his to set, and no default in
code stands in for them. The daily report no longer asks for his yes: it says
he gave it and what is left to set. The first research report that counts
Gemini says so beside the warning about 20 December (`GEMINI_NOTE`), and the
daily report repeats it. docs/STATE.md said the Gemini key was not set; the
run of 20 December had it and asked Gemini for all eight ventures.

Limit: a research job's second attempt asks no Gemini, so a venture that
needs one is read without it.

## 2026-12-26: protocol 1.62.0, and the forecast on the objective

Why: Control Center now takes a forecast beside an engine's number and a hold
that says how old a reading is, so Step 19's sum no longer lives in words alone.
Ruling (Krish, 2026-12-26): "All at once.", chosen from the planning session's options.

Mechanism: the bundle is Control Center's, byte for byte, at commit 0ce79d80.
Where the directive says `features.forecast`, the daily report's objective
carries the next research run's step, the newest reading and whether the
present route reaches it (`objectiveForecast`). The most the route can give is
a ceiling, so it proves a no and never a yes; in between the answer is
unknown. The share by venture stays in the ladder plan. Where it says
`features.reading_stale`, a reading past 15 days is a hold with its age.

Limit: when no research run at all is found in 15 days the reading is missing,
not old, so there is no age to give and no such hold.

## 2026-12-26: the words for one deadline, ready for Krish to choose

Why: the North Star says 25 January 2027 and the aim Control Center holds says
31 January 2027. A forecast needs one date.
Ruling (Krish, 2026-12-26): "All at once.", chosen from the planning session's options.

Mechanism: `docs/DEADLINE-CHOICE.md` says where each date is written, what each
choice changes and the exact edits in order. Neither date was changed, and
Step 22 stays open until he picks.

## 2026-12-26: the daily report names the switches that wait on Krish

Why: the Exa search check has been skipped every day since it was built
because one repository variable is unset, and whether Gemini counts has waited
on a ruling. Both were written only in this repository's documents.
Ruling (Krish, 2026-12-26): "All at once.", chosen from the planning session's options.

Mechanism: the daily workflow passes the two variables to the report, which
says one line for each that is off: what it does, what it costs or changes,
and where he sets it (`switchLines`). A run that cannot read them says
nothing. His yes to the Exa check is from 8 December and approval does not
carry forward, so the line asks for it again. Neither switch was touched.

## 2026-12-26: check-ins on the ladder, and the kits that wait

Why: this engine checked in only on kit plans Krish had approved, and the
venture engines carry the kits now, so there was nothing to check in on. And
nothing said which kits had sat with a venture engine since the last run.
Ruling (Krish, 2026-12-26): "All at once.", chosen from the planning session's options.

Mechanism: once he approves the ladder plan or the recalibration, the daily
report proposes one check-in the morning after each research run and once a
week after it (`ladderCheckIn`). The words hold still inside a week, so it
waits as one ask. His No stops the plan. With no plan approved there is no
check-in, as AGENTS.md has it. A kit waits when it is among the five its
venture is served, its question was already unwon at a run fourteen days or
more ago, and no page is declared or noticed for it (`kitsWaiting`). The line
gives ids, never questions.

Limit: the wait is read from last run's diagnosis as Control Center serves it
back. If it does not, the report says the wait is not known.

## 2026-12-26: a forecast against the ladder

Why: the report gave the share and the target, and never the sum between
them: how many first citations each venture must win by which run, and whether
what is being worked can get there.
Ruling (Krish, 2026-12-26): "All at once.", chosen from the planning session's options.

Mechanism: `src/protocol/forecast.ts`, called by the daily report. The share
due at each research run lies on the straight line from this week's target
(the state line in `NOW.md`) to the target at the deadline. The needed count
is that share of the questions the last run asked, rounded up. Each venture's
counts are read back from the research report's own "Why ... are not won"
lines. The route's reach is a ceiling: every question won now or one step
away, held ventures' aside.

One ask, not two: while the ceiling reaches the target the ladder is proposed
as a standing plan; when it does not, the ask is a recalibration. A plan he
cannot meet is not worth his yes. Either is asked until he answers once.

Limits: it assumes the next runs ask as many questions as the last, and that
one page wins one question. It names no odds, because no page has been
measured after shipping yet. The first forecast rests on the 20 December run,
which had no ChatGPT answers.

## 2026-12-26: a page nobody declared is noticed

Why: a shipped page is asked about first only when its venture declares it
(`docs/VENTURE-CONTRACT.md`), and no venture has declared one yet. A page
could go live and wait unseen.
Ruling (Krish, 2026-12-26): "All at once.", chosen from the planning session's options.

Mechanism: stage 46 (`src/pipeline/46-noticed.ts`) compares each kit's
question with the pages the site audit read. A page counts when it stands at
the address the kit suggested, or when its title covers 60 percent of the
question's words and it says it was published since the last research run. A
page that was there before that run is never counted. The report says how many
per venture, and their questions join the off-week re-check's list after the
declared ones (`verifyCandidates`).

Limits: the audit reads a bounded number of pages a host, so a page can be
missed, and a page with another address and no date is not noticed. A title
is not proof that a page answers. That is why this only proposes: the re-ask
spends nothing until Krish approves the plan and then the run, at most 3 USD.
The plan's words changed to name noticed pages, so an approval of his on the
old words, if there is one, reads as stale and he is asked again.

## 2026-12-26: the share with and without what we are not chasing

Why: the number counts every question asked, including those of ventures
Krish holds and those the digest marks not worth chasing. Nobody could see
how much of the gap to the target sits in questions this engine is told not
to work on. Leaving them out would change what counts, which is his ruling to
make, so this only shows it.

Mechanism: `summariseSubject` counts a packet's `not_worth_chasing` questions
that were asked, and those cited first, by the same rule as the share
(`countCitedFirst`). `shareReadings` puts the four readings on one line, after
the objective. A hold or a mark this run cannot tell is "not known this run".
The digest marks at most six questions a subject, so the line shows what was
marked, not every question that might deserve it.

## 2026-12-26: the questions nearest a win are asked first

Why: the spend cap stopped the paid assistants about half way through each
venture's questions on 20 December. Within a group, questions went in the
order they were requested or by old demand, so a question one step from a
win could be the one left out while a long shot was asked.
Ruling (Krish, 2026-12-26): "All at once.", chosen from the planning session's options.

Mechanism: `nearness` in `src/pipeline/55-panel.ts` ranks a question by what
the last research run left of it: a win still held, contested, cited, a close
gap class, then the rest. `selectPanel` sorts each tier by it, stably, so
equals keep the old order. The tiers do not change: a venture's requests
still go first. `closeRank` moved there from the daily close check, which
reads the same rule.

What it costs, said plainly: a question not asked is not counted (Ruling,
Krish, 2026-11-12), so asking the near ones first and stopping early raises
the share with nothing won. The report of 3 January opens with that
(`ORDER_NOTE`) and points to the panel moves, which compare the same question
with itself. The run of 17 January is read against 3 January, both in the new
order.

## 2026-12-26: the spend ask stops where the code does

Why: a run whose cap stopped questions asked Krish for whatever amount would
have asked them all, always above the cap in force. `runCapUsd` holds a
research run to 23 USD whatever the variable says, and 23 is the default, so
at the default every such ask named an amount the code would refuse. His yes
would have changed nothing, and nothing would have told him so.

Mechanism, in `src/protocol/reports.ts`: below the ceiling the ask is cut to
23 and says when that asks more questions but not all; at the ceiling there is
no ask. The `spend_cap_reached` hold stays and says what stands in the way
(`capAtCeiling`): the 30 USD he allows a fortnight, less fourteen daily checks
at 0.50, which only his ruling and then a code change can move. The daily
report withdraws a stored ask above 23 instead of carrying it. No ceiling
moved.

## 2026-12-26: the contract a venture's engine follows to ship a kit

Why: no win kit has ever been shipped as a page and asked again, so nobody
knows whether a kit works. The protocol has had the two messages that close
that gap since 1.26.0 (`targets` before shipping, `shipped` after), but no
page told a venture's engine when to send which, and three sessions are about
to build it. Ruling (Krish, 2026-12-26): "Attach and build there.", chosen
from the planning session's options.

What would fail without it: `POST answers` replaces an open request unless
told to append, so a declaration sent on its own terms would throw away the
questions waiting there; and a declaration that names its question in other
words matches nothing here.

Mechanism: `docs/VENTURE-CONTRACT.md`. `tests/venture-contract.test.ts` holds
every quoted line to the protocol copy, sends both example messages through
this engine's own reader (`parseAnswerRequests`, `requestShipped`,
`selectPanel`), and proves a declared question is asked first and sampled
three times.

## 2026-12-15: the close check on by default, and the target is the ladder

Why: Ruling (Krish, 2026-12-15): "do all the rest", approving the open
AI-answers decisions. Two of them were this engine's. The daily close-question
check is switched on, and the target for `queries_cited_first` is the North
Star's own weekly ladder (linear to 50 percent by 2027-01-25), read live by
Control Center.

- `.github/workflows/aeo-close-daily.yml` now runs unless the repository
  variable `AEO_CLOSE_CHECK` is `off`, so it is on with no variable set.
  Without this, the check stayed idle until a variable he never had to set.
  `check:config` and `tests/close.test.ts` assert the new gate; the money wall
  is unchanged (0.50 USD a day, the research run held to 23, 30 a fortnight).
- `docs/GET-GOING.md` Step 3 is ticked with no code change: the engine keeps no
  target of its own, and Control Center's directive already takes the target
  from `docs/NORTH_STAR.md`, so no fixed number is written here.

## 2026-12-15: Markdown copies, AI crawler counts, daily close checks, off-site routes and Grok

Why: Ruling (Krish, 2026-12-15): "Markdown copies and llms.txt carrying the
same words as the live page, AI crawler visit counts, daily checks on close
buyer questions inside the fortnight's 30 USD, off-site citation routes
prepared up to the send, and Grok: build them all and merge to main." The
North Star is at 0 percent (U4); each part either tells a venture what stands
between a page and a first citation, or reads a win sooner.

What would have failed without it: the site audit could not see whether a
page's Markdown copy existed or said what the page says, so a copy written
for bots alone (cloaking) would have gone unnoticed; a question one sample
from a win waited a fortnight to be read again; a kit named a third-party
host but not the page or the route; and Grok, once its key is set, would
have been asked through chat completions with `search_parameters`, which
xAI has retired.

Mechanism:

- The site reader (`src/pipeline/15-site.ts`, `markdownCopies`) reads
  `/llms.txt` once a host and up to five answer-like pages' Markdown mirrors
  (`<link rel="alternate" type="text/markdown">`, same host only), robots.txt
  first, with the generic Accept, after the pages, inside the 40 requests a
  host (check:config sums them). A copy is `ok` only when each side holds at
  least 80 percent of the other's distinct words (`sameWords`,
  `src/lib/html.ts`). Page reads still ask for HTML only (Ruling, Krish,
  2026-11-15). Kits gain the page gates `page_markdown_alternate`,
  `page_markdown_same_words` and `page_in_llms_txt`, and the host fix
  `llms_txt_present` (a free-string site fix; the packet's host gate list is
  closed and unchanged).
- The daily close check (`src/pipeline/close.ts`, `--mode close`,
  `.github/workflows/aeo-close-daily.yml`): at most ten contested, cited or
  close questions, one sample, the Claude Code lane, Perplexity, then ChatGPT
  only on as many questions as 0.50 USD leaves (`closeQuotas`), reported as a
  verify run. `DAILY_CLOSE_MAX_USD` is 0.50 and the research run's hard ceiling
  is now `RESEARCH_HARD_MAX_USD` = 30 - 14 x 0.50 = 23, so research and
  fourteen daily checks never pass the fortnight's 30 (check:config and
  `tests/run-cap.test.ts`). Gated on the repository variable
  `AEO_CLOSE_CHECK`, in the aeo-weekly concurrency group.
- Off-site routes (`src/schema/kit.ts`, `offSiteRoute`): per off-site host,
  the page cited highest, a route by a fixed table and a deterministic why,
  in the kit's text now and in the packet behind the new feature
  `off_site_routes` (`docs/packet.schema.json`, `$defs` kit, `off_site` items:
  optional `url`, `route`, `why`). No contact is found, nothing drafted.
- AI crawler counts: `subject.search_signals.ai_crawlers` (optional, read
  loosely) gives a kit's evidence the fetches of its target page per bot
  family, or `never_fetched_by_ai` when the page had none while other pages on
  its host had some (`src/pipeline/63-outcomes.ts`). Missing is unknown.
  `TRAINING_BOTS` in `src/lib/robots.ts` is informational.
- Grok (`src/clients/xai.ts`) moved to the xAI Responses API. Read from xAI's
  official documentation on 2026-12-15 (docs.x.ai now redirects to
  docs.grok.com): the web search guide gives `POST https://api.x.ai/v1/responses`
  with `{"model": "grok-4.7", "input": ..., "tools": [{"type": "web_search"}]}`;
  the citations guide shows `output` message items whose `output_text` parts
  carry `url_citation` annotations (url, start_index, end_index, title) and a
  top-level `citations` list of every source; the Responses API reference
  shows `usage.num_sources_used`, `usage.num_server_side_tools_used` and
  `server_side_tool_usage_details.web_search_calls`; the models page names
  `grok-4.7` the flagship; the pricing page lists `grok-4.7` at 2 USD a
  million input tokens and 6 a million output (under 200k prompt tokens) and
  web search at 5 USD a thousand calls. `MODELS.xai` is `grok-4.7`, the price
  estimate 0.08 a probe, and the meter counts the web search calls. Grok
  stays in `ENGINES_ALL`: asked and counted once `XAI_API_KEY` is set.

## 2026-11-15: a page is read as HTML only

Why: Ruling (Krish, 2026-11-15): page reads ask for HTML only, and a page
answered only as Markdown or plain text stays unread. The reader's one Accept
header listed `text/plain` and `text/markdown` at q=0.8, and sites that
negotiate on it answered with those forms. The extractor (`src/lib/html.ts`)
reads HTML, so it found no H1 or H2, or the wrong ones, and other word counts:
3 of 13 neutral public pages in the comparison below answered so.

Failure it prevents: a page cited first described wrongly in its features and
in a kit's evidence (no H2s, not answer-first, not server rendered) when the
page itself has them, and a mention check reading Markdown links as none. Live
after the change (2026-11-15), the three pages came back as HTML: two matched a
browser render's H1 and H2 counts exactly and their words within five; the
third is the 1.1 MB page the 512 KB cap still cuts (a known limit, unchanged).

Mechanism: `GetOptions.html` in `src/clients/site.ts`: a page read sends
`PAGE_ACCEPT` (`text/html,application/xhtml+xml;q=0.9`) and takes only
`isHtmlType` (`src/clients/http.ts`); any other 2xx answer is refused unread
and counted. Every page read sets it: the home page and audited pages in
`src/pipeline/15-site.ts`, and `getPolitely` in `src/pipeline/45-pages.ts`,
which the pages-cited-first read and the mention check share. robots.txt and
sitemaps keep the wider header. `check:config` holds `PAGE_ACCEPT` to HTML
only. `tests/page-accept.test.ts` runs a server that negotiates as those sites
did, reproduces the misread under the wide header, and proves each page read
asks for HTML; reverting the call sites or the type check fails it.

## 2026-11-15: Camoufox weighed as a browser adapter for the site reader, and refused

Why: the question was whether Camoufox (the public project jo-inc/camoufox-browser,
an anti-detection browser server on a Firefox fork that spoofs its fingerprint)
would improve the evidence this engine collects from web pages, as a replaceable
adapter behind the site reader's `Transport` seam (`src/clients/site.ts`), never
as a new method.

What was measured (2026-11-15, one run, counts only): twenty neutral public
pages of the kinds the engine reads (reference, vendor, listicle, news, review,
directory, two web apps), none a venture's or a prospect's. Arm A was the
engine's own reader and extractor, unchanged. Arm B was a real-browser render
(headless Chromium 153 from the pre-installed Playwright, the engine's honest
User-Agent, images, fonts, media and known analytics and ad hosts blocked) read
through the same extractor, and it ran only where arm A was allowed by
robots.txt and served 2xx. Camoufox itself could not be run: its launchers
download the browser from GitHub releases, which the session's network did not
serve. On a page that lets an honest reader in, a render is all it can add over
this reader; what it adds beyond a plain browser is passing bot checks.

- 5 of 20 pages answered the honest reader 403 (a review site, two directories,
  a listicle, a news site), 1 closed itself with an unreadable robots.txt and 1
  was unread. The browser arm did not run on them, by rule. These are the pages
  Camoufox exists to reach, and reaching them means passing a check the site
  puts in front of automated readers.
- 13 pages were read both ways. On 8 the reads agreed (the same H1 and H2
  counts, words within 20 percent). On 3 the difference was this reader's own:
  each answered its Accept header, which lists text/markdown and text/plain,
  with Markdown or plain text, which the HTML extractor misreads; asked for
  HTML only, 2 matched the browser, and the third was a 1.1 MB page that the
  512 KB cap cut, which read uncapped matched too. On 2 the difference was
  script rendering (a newsletter's home page, 40 words as served and 466
  rendered; a web app, 1 and 82), and the client-rendered heuristic flagged
  both; it flagged 1 more (an app of 67 words both ways) that was not
  script-filled.
- 2 of the 13 carried outbound links only after rendering, the case the mention
  check's known limit names (`docs/STATE.md`, "Known limits").
- The browser's price per page, median: 2.8 seconds against 0.9, 64 requests
  against 1, 27 image, font or tracker requests blocked, 2 third-party hosts
  contacted; 341 MB of browser memory at peak.
- A synthetic check on a local server: a page served whole read the same both
  ways (329 words, a link mention); a script-filled shell read 0 words and no
  mention as served and 329 words and a link mention rendered; a 403 challenge
  page was not rendered.

Decision: no browser adapter. The engine measures the page as served, which is
what an assistant's own fetcher reads; a render changes that measurement rather
than improving it, and where a page is script-filled the as-served read already
says so. Camoufox's own value, passing bot checks, is out of bounds. Its server
also sends crash telemetry by default to its maker's relay, which files public
issues naming the sites that failed (other hosts hashed with a fixed, published
key, so a list of hosts can be matched back), and it would add a browser of
about 300 MB downloaded from GitHub releases and a native SQLite build to every
run, with cookie import, residential proxies and search-engine macros this
engine must never use.

Failure it prevents: an anti-detection browser package entering `package.json`
unnoticed. The browser guard in `check:config` named neither Camoufox nor its
wrappers: `camoufox-js`, `camoufox`, `camofox-browser`,
`@askjo/camofox-browser`, `camoufox-mcp-server` and `stealth-cli` each passed
it (tested); it now refuses them by name and by pattern (`camou?fox`,
`stealth`).

Found on the way and not fixed here (`docs/STATE.md`, "Known limits"): the
Markdown answer to the reader's Accept header, and the 512 KB cap on a large
page.

Mechanism: `scripts/check-config.mts` (`BROWSER_PACKAGES` and its pattern).
The comparison harness is not in this repository, because it runs a browser.

## 2026-11-12: the one AI-answers specialist every venture's engine calls (protocol 1.22.0)

Why: Ruling (Krish, 2026-11-12): "AEO-Engine becomes the one specialist that
every venture's growth engine calls for its AI-answer work. Each venture's tile
shows its own AI-answer standing, the separate 'mind/make, AI answers' tile
goes, and Control Centre's own AI-answer checks and Heartside's separate
Answers job fold into AEO." Control Center showed this engine as a second
Mindmake engine ("mind/make, AI answers"), Control Centre ran a Monday probe
of its own, and Heartside drafted answers from a job of its own: three systems
for one job.

Failure it prevents: a venture asks the assistants its own way, its numbers
never meet this engine's, and Krish reads two tiles for one product.

Mechanism: the directive's `answer_requests` (each venture engine's open
request, its product's buyer questions) is read loosely
(`parseAnswerRequests`, `src/schema/report.ts`) by the research job
(`readAnswerRequests`, `src/index.ts`); a venture subject asks its own
product's questions word for word, first, as seeds (`requestsFor`,
`src/pipeline/run.ts`; `proposeQueries`'s `requested`); a request is served
when every one of its questions was probed (`servedBy`), its id rides the
sealed summary (`SubjectSummary.served`), and the research report carries
`answers_served` at 1.22.0 only when the directive serves requests
(`buildResearchReport`). The packet takes `heartside`, `legibility` and
`publication` (`PRODUCT_SLUGS`, `docs/packet.schema.json`). The North Star's
denominator is recorded in `docs/NORTH_STAR.md` by the same ruling: the
questions asked that fortnight; a question not asked stays unknown. Tested in
`tests/answers.test.ts`.

## 2026-11-12: an instruction is told when the research will reach it, and the calls cover the fortnight

Why: Control Center carries an instruction for 7 days, and the research runs
fortnightly. The daily run never starts paid research (the cost wall), so its
`blocked` ack said "needs a paid research run: press Run now". No page in
Control Center draws that press any more, and no Run now dispatch has reached
this repository since 2026-09-08. An instruction given in an off week would
sit blocked, pointing at a button that is not there, and lapse before the next
scheduled run.

Failure it prevents: Krish instructs the engine, reads "press Run now", finds
nothing to press, and the instruction expires unanswered.

Mechanism: `needsResearch` and `researchTail` in `src/protocol/reports.ts`.
The line says whether the next scheduled run comes more than 12 hours before
the instruction lapses (`SCHEDULE_LATE_MS`, because GitHub has started every
scheduled research run between 08:50 and 10:56 UTC for a 04:00 schedule), or
gives the date it lapses and the press that works, Run workflow on AEO weekly
in GitHub Actions (`START_BY_HAND`). A failed research run's `blocked` line
says the same. The line is one plain line within Control Center's 280
characters, dates in words; when a combination would run long, a short form is
sent. `upcomingRun` in `src/protocol/measure.ts` fixes a smaller fault found on
the way: on a research Sunday the 05:10 wake comes after the 04:00 slot but
hours before GitHub starts the run, and the report named the run a fortnight
on as the next one. Until today's run has reported, today's is the one to
come. The cost wall's priority line and the daily run's activity line no
longer name Run now either. `tests/instruction.test.ts` holds each case.

The calls window moves from seven days to fourteen (`TRANSCRIPT_WINDOW_DAYS`
in `src/config/run.ts`). Why: since the run went fortnightly on 2026-10-15,
a seven-day window never read the calls of the week between two runs, and
nothing said so. Fourteen days reads every call once on the schedule; a run
started by hand in between reads some calls twice, which is a smaller fault
than never reading them.

The 2026-11-08 run's job logs settle what `src/config/run.ts` asked to verify:
`gpt-5` on the Responses API with web search, and `claude-sonnet-5` with web
search, both answered for every subject; the probes that failed had timed out.

## 2026-11-11: Krish's instruction and the engine's state (protocol 1.20.0)

Ruling (Krish, 2026-11-11): every growth engine's priorities, obsessions,
next steps and outstanding items feed live across Control Centre, and Krish
instructs each engine with his next best action, which starts it. Control
Center serves it as protocol 1.20.0: `krish_instruction` and `features` in
the directive, and `priorities`, `obsessions`, `next_steps` and
`instruction_acks` in the report.

Three decisions worth keeping:

- **His words stop at the client.** This repository and its Actions logs are
  public. `parseInstruction` keeps the id, the time and what it superseded,
  and drops the words, so no log line, report or request downstream can carry
  them. No run here reads them anyway: the daily run makes no model call, and
  the research run probes Control Center's subject list.
- **The cost wall holds against an instruction too.** The daily run acks it
  `received`, then `blocked` with "needs a paid research run: press Run now".
  A research run with it open acks `started`, or `blocked` when the research
  failed, and never `done`: the run did not read his words, so whether it
  answered him is his to say with Clear.
- **The state is read, never written.** Priorities, obsessions and next steps
  come from `docs/NORTH_STAR.md`, `NOW.md`, `AGENTS.md` and
  `docs/GET-GOING.md` at the run's commit. A line Control Center's guard would
  refuse is dropped, never cut, and dates in them are written out in words,
  because "2026-11-22 04:00" is ten digits in one run, which its guard reads as
  a phone number and which would refuse the whole report.

Each daily wake's `run_id` now ends in the workflow run and attempt: an
instruction can wake the engine twice in one day, and the second report would
otherwise be refused as `report_conflict`, as the extra dispatch on 2026-10-23
was.

## 2026-10-19 (last): the growth engine protocol, with the cost wall in the workflow

Krish asked every growth engine to adopt Control Center's protocol (ADR-038
there) so Growth > Engines can show them side by side. The packet ingest stays
exactly as it was; the protocol rides beside it.

Two paths, one owner each:

- **The daily wake-up** is its own workflow, `cc-growth-directive.yml`. A
  full research run is paid work, and a daily trigger that could reach it
  would be a daily invoice. So the wall is structural rather than a
  branch in a script: the workflow holds no paid API key and never calls the
  research CLI, and `check:config` fails the build if either ever appears.
  What it can do for free it does: a started attempt, the directive, a report
  saying when the last research run reported and when the next is, and the
  objective read back from that research run's own protocol report.
- **The research run** reports once, at the end. Its subjects run as a
  matrix, so their counts have to cross jobs, and the only carrier is an
  artifact, which on a public repository anyone signed in can download. Packet
  stats are on the never-publish list, so each job seals its counts with
  AES-256-GCM under a key derived from `AEO_ENGINE_SECRET` and bound to the
  workflow run, and names the artifact by job index, not subject.

Three decisions worth keeping:

- **`queries_cited_first` is "at least one assistant's first citation is
  ours".** Ventures count on their own domains, prospects on Mindmake's and
  Krish's; aspirations are other companies and never count. A single-subject
  run, or a full run where a counted subject failed, reports `null` with a
  reason: a partial count would read as a fall.
- **A 409 is read back, never retried.** One full run a day has one `run_id`
  (`aeo:<date>:research`), which is how the daily report finds it, so a second
  full run that day conflicts and its attempt fails with `report_conflict`.
- **A spend ask only when the cap bit.** When probes were skipped for the cap,
  the report proposes a whole-dollar cap that would have asked every pair at
  the price table's dearest probe, behind the spend wall. The engine never
  raises the cap; only the repository variable does.

Proven against an in-process stand-in (`tests/standin.ts`): the worked
example's digest, the schema file itself, replay, readback, a 409, a 401, no
redirect, and the token absent from every log line. Nothing live yet.

## 2026-09-08: one job per subject, because a subject is independent

Asking one question's three assistants together bought back most of an hour,
and it was still not enough. The next live run finished its first product in
twenty-six minutes and had four to go. Five products in one job is a little
over two hours of hosted web search on a job that GitHub was killing at
fifty-five minutes, so every run would have landed one product and lost the
other four. The measurement matters more than the arithmetic: a hosted web
search takes about a second and a half, and nothing done inside one job
changes that.

The unit of work here is a subject, and subjects do not touch each other. A
subject reads its own context, proposes its own questions, probes them, scores
them, writes its own digest and POSTs its own packet. Nothing is shared but
the spend ceiling. That is a matrix, not a loop, and running it as a loop was
the mistake.

So the workflow is now two jobs. `plan` makes one cheap call to
`/api/aeo/context?subject=all`, which is the only place the subject list
lives, and emits the slugs as a matrix and a per-subject share of
`AEO_MAX_USD_PER_RUN`. The ceiling stays a ceiling for the whole run: five
subjects each get a fifth, and a single-subject manual run gets the lot.
`research` fans out over those slugs, three at a time, with `fail-fast: false`
so a subject that fails fails alone and the rest of the week still lands.

Three details worth keeping:

- **The timeout is ninety minutes, not fifty-five.** One subject measured at
  twenty-six, and an attempt plus a five-minute wait plus a retry is about
  fifty-seven. The old hour would have killed the retry rather than the work,
  which is the failure mode the retry exists to prevent.
- **The two attempts are one step with a loop.** GitHub Actions rejects YAML
  anchors, so two steps would mean naming eight secrets twice, and a secret
  named in two places is a secret that will one day be named in one. The loop
  ends in `exit 1`, which is what sends the failure email.
- **The dispatch payload never reaches a shell.** The subject and command id
  arrive through the environment and are checked against a slug and a number
  before anything is done with them. A repository dispatch is data, and data
  interpolated into a script is a way in.

Retrying a subject that already POSTed is safe: Control Center returns
`deduped` for a repeated `run_id` and replaces the week for a new one.

## 2026-09-08 (later still): absence is not opportunity

The first output was read and rejected. The verdict was that the
recommendations showed a very vanilla understanding of what is on offer, and
that there is no competing with the huge businesses that are going to own some
of those topics.

That was a design fault, not a tuning problem. The machine recommended
whatever it was absent from, and absence is not opportunity. A question we are
missing from because a social network, a video platform, a national business
title or a big consultancy owns the answer is a wall, not a gap: that answer
was won by format and reach rather than by an argument, and one piece will not
displace it. Every week the old rule was in force it would have spent a week
of writing on a category term a jobs board or a consultancy already holds.

So a recommendation now has to pass a winnability judgement before it is made.
`GET /api/aeo/context` carries `krish.canon`, the business canon that says the
positioning, what is sold, exactly who the buyer is and what the business
refuses to say. `digestSystem()` appends a WINNABILITY section carrying the
opening 7000 characters of it (the part with the positioning and the buyer)
and three questions to ask of every query: who owns this answer now, read from
the cited hosts; what does he have that those hosts structurally cannot have,
taken from the canon; and can the person asking move a decision on their own.
The answer to the second is written into `why_you_can_win` on each
recommendation. "He knows a lot about this" is not an answer, and a query with
no answer is not a recommendation.

What fails goes into `not_worth_chasing` at packet top level, up to six
entries, each naming the hosts that own the answer and one plain sentence with
no hedging. On a bad week this is the more useful half of the packet: being
told to skip a question costs nothing, and chasing one that a platform owns
costs a week.

Two failures the design had to answer. A null `why_you_can_win` is now the
signal that the digest could not justify itself, so it is carried rather than
used to silently drop the row: a hidden failure would read as a quiet week
instead of a bug, and the count is logged as `digest_unjustified`. And the
deterministic fallback must not fake the judgement it cannot make. It can
answer the first question from the cited hosts alone, so it moves out any
query where more than half of them are large general platforms (a short,
deliberately obvious list of social networks, video platforms, national
business titles, encyclopaedias and the big consultancies) and says in
`why_not` that nothing beyond who is cited was judged. It cannot answer the
other two, so it writes `why_you_can_win: null` on everything that survives
and lets the reader see it next to `digest_writer: fallback`. A majority of
hosts rather than a single hit, because one social link beside two specialists
is still an answer a specialist won and a specialist can take.

Both fields are additive: `schema_version` stays 1 and a packet written before
the gate still validates without them. The validator checks that every
`not_worth_chasing` entry names a query the packet actually carries, that it
names it once, and that it is not also a recommendation, because a question
cannot be both the thing to make and the thing to skip.

## 2026-09-08 (later): the first live run did not fit in the hour

Found in production, not in a test. The first real dry run asked five
products, twenty questions each, three assistants, one call after another,
and was still going at fifty minutes against a job that is killed at
fifty-five. Nothing shipped.

The arithmetic was always there to be done: three hundred hosted web
searches at several seconds each is forty minutes before a single model call.
The offline suite never caught it because a fixture answers instantly.

Fixed by asking one question's assistants together, since they have nothing
to say to each other. Roughly a third of the wall time. The questions stay
sequential on purpose: the spend cap is checked and charged before a question
is asked, and keeping that decision on one thread is what makes the cap exact
rather than approximate. Engine order in the packet is preserved, so a packet
does not change shape with the weather, and a failed call still writes
nothing and is still counted.

Every client already carries a 120 second timeout, so a hung assistant cannot
hold the group open.

## 2026-09-08: the digest writes in a voice that was already on file

Krish asked whether the machine could learn who he is inspired by and what he
wants to sound like, and said he would rather drop it once than repeat it.

He already had, twice, on the Content side of Control Center. The krish-voice
body lives in `system_config.content_voice_block` and grounds every content
call; `content_creators` holds the ten writers he rates, each with the move he
rates them for, five of which the Tuesday scrape reads every week.

So `GET /api/aeo/context` now carries both, and `digestSystem()` in
`src/pipeline/60-digest.ts` builds the prompt from them: the opening of the
voice block (6000 characters, the part that carries register and the kill
list, because a digest writes titles and angles rather than finished pieces),
then the moves without the names.

Two rules that matter. The voice is appended after the two evidence rules and
is told in the prompt that it governs register only, so a style instruction
can never loosen "every number must appear in the evidence". And the people
are never named to the model: it borrows the move, not the byline, because a
recommendation that reads as somebody else's is worse than a plain one.

Both fields are optional. An older Control Center, or a failed read, gives a
plain digest rather than one written in a voice the machine invented.

## 2026-09-08

### The contract before the code

Why: the packet is the only thing Control Center trusts from this repo, and a pipeline built first and fitted to a schema later leaks its internals into the contract. The schema (`docs/packet.schema.json`) was written first and is identical on both sides.

Failure it prevents: a packet that passes here and fails there. Control Center's ingest enforces rules the JSON schema cannot say (a venture names its product slug, a Monday week, empty themes unless ok, unique query ids, a recommendation must point at a packet query, kind-specific playbook and hook). `src/schema/packet.ts` carries the same rules, so a 400 from ingest means a bug in the validator, not a surprise.

Mechanism: a hand-written validator with no dependencies (`validatePacket`), a walk over every string for the three content rules (no em dash, no email, no @handle), and a test that proves each refusal fires.

### Offline twins for every client

Why: a weekly run with four paid engines cannot be tested by running it. Every client (Control Center, Fireflies, the four engines, the model writer) has an interface and an offline implementation that reads a fixture keyed by a short hash of the request. The pipeline never knows which it has.

Failure it prevents: a green test suite that never exercised the pipeline, and a first live run that discovers the scoring is wrong at the price of a full Sunday's calls.

Mechanism: `src/clients/offline.ts`; a missing fixture throws `MissingFixture` naming the path. `tests/cli.test.ts` runs the real CLI offline and compares the venture packet to `tests/fixtures/expected/packet.ctrl.json` on every field but `run_id` and `generated_at`. Query ids are minted from a hash of the subject and the normalised query in offline mode (random uuids live) so the comparison holds.

### Prospects are read from their own side

Why: a prospect is a company Krish wants to sell to. Probing "how do I hire an AI advisor" would measure nothing that company's leaders ever ask. The proposal prompt says a prospect query is what that company's senior leaders would ask an assistant about their own strategic problem, never about Mindmake, and the read is whether Mindmake or Krish appears in the answer they would see (`krish_hits_domains` is Mindmake's domains for a prospect, the subject's own for the other kinds).

Failure it prevents: a packet that flatters the venture and says nothing usable in an approach.

### The digest model writes prose, the table supplies the numbers

Why: the growth council's rule ("every number you write must appear in the evidence") is the right rule, and the cheapest way to enforce it is structural. The model returns titles, angles, evidence lines, whys and a hook; the pipeline attaches the demand, the engines and the query ids from the score table, drops any recommendation whose id is not in the recommend set, and fills any it skipped from the deterministic writer.

Failure it prevents: a recommendation for a question that was never probed; a demand number rounded for effect.

Mechanism: `src/pipeline/60-digest.ts`; on any model failure the same fields come from the score table and `digest_writer` says `fallback`. The offline prospect fixture has no digest fixture on purpose, so the CLI test proves the fallback path every run.

### Fireflies down is not a quiet week

Why: a missing key or a failed call that reads as "no calls" would silently drop the transcript proxy from every score and look like a normal week. `themes_status` has a value for it and the calls count is zero, zero.

Mechanism: every Fireflies failure surfaces as `FirefliesUnavailable`; `gatherTranscripts` maps it to the status; nothing else in the run stops.

### Names never reach a model

Why: transcripts carry participant names and emails, and the packet is read on the Growth tab with the anon key. Speakers are renumbered (Speaker 1, Speaker 2) before the classifier or the theme writer sees a line, every output string is scrubbed of emails, handles and the subject's never-say terms, and a transcript is referred to only by an eight-character hash.

### The cap is counted, not discovered

Why: a map that grows to two hundred questions must not become a two-hundred-call bill. Every paid call is charged against an estimate before it is made; when the next call would cross the cap the run keeps going but asks nothing more, and counts every skipped query and engine pair in `probes_skipped_cap`.

Mechanism: `src/lib/cost.ts`; the price table in `src/config/run.ts` is an estimate to tune from the first live ledger, which the dry run prints.

### Theme overlap needs three shared words

Failure found: with two shared words, "ai" and one other word matched nearly every query to some theme in a corpus where every question mentions AI, so transcript evidence attached to questions no call had raised. Three shared non-stop words keeps the true matches in the fixture and drops the rest. It is still a proxy, and the labels say so.
