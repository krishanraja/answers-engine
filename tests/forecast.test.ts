/** The forecast (src/protocol/forecast.ts, GET-GOING Step 19). Synthetic readings and docs, no network. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { forecast, forecastLine, forecastProposal, gapRows, LADDER_CHECKIN_ID, LADDER_PLAN_ID, objectiveForecast, RECALIBRATION_ID, type Forecast, type ForecastInput } from '../src/protocol/forecast.js'
import { canonicalJson, reportDigest, sha256Hex } from '../src/lib/canonical.js'
import { buildDirectiveReport, buildResearchReport, WAITING_HEAD, waitingLines, type DecisionLite } from '../src/protocol/reports.js'
import type { RunSummary, SubjectSummary } from '../src/protocol/measure.js'
import { parseLadder, type RepoState } from '../src/protocol/state.js'
import type { KitsWaiting } from '../src/schema/kit.js'
import { parseFeatures, validateReport, type DirectiveFeatures, type EngineReport } from '../src/schema/report.js'
import { ROOT } from './helpers.js'
import { schemaErrors } from './schema-check.js'

const SCHEMA = JSON.parse(readFileSync(join(ROOT, 'docs/control-center/engine-report.schema.json'), 'utf8')) as Record<string, unknown>
const RUN_AT = new Date('2026-12-20T10:00:00Z')
const DAILY_AT = new Date('2026-12-27T05:12:00Z')
const NEXT = new Date('2027-01-03T04:00:00Z')

const repo = (over: Partial<RepoState> = {}): RepoState => ({
  northStar: { metric: 'Share of synthetic questions', target: '50', unit: '%', deadline: '2027-01-25' },
  urgency: null, ladder: { week_of: '2026-12-21', week_target: 25.5 }, aim: null, autonomy: null, firstUnticked: null, waitingOnKrish: [], ...over,
})
type G = [won: number, cited: number, retrieved: number, notRetrieved: number, noPage: number, unknown?: number]
const subject = (slug: string, g: G, over: Partial<SubjectSummary> = {}): SubjectSummary => ({
  slug, kind: 'venture', product_slug: slug, ok: true, questions: 25, probed_questions: g[0] + g[1] + g[2] + g[3] + g[4], cited_first: g[0], probes: 60, probes_failed: 0, probes_skipped_cap: 0,
  gap_classes: { won: g[0], cited_not_first: g[1], retrieved_not_cited: g[2], not_retrieved: g[3], no_page: g[4], unknown: g[5] ?? 0 }, kits: 3, held: false, ...over,
})
const research = (subjects: SubjectSummary[]): EngineReport => buildResearchReport({
  runId: 'aeo:2026-12-20:research', mode: 'synthetic', observedAt: RUN_AT, revision: 'abc', capturedAt: RUN_AT, scope: 'all', expected: subjects.map(s => s.slug),
  summaries: [{ v: 1, subject_arg: 'all', week_start: '2026-12-14', generated_at: RUN_AT.toISOString(), engines: ['perplexity'], cap_usd: 23, spent_usd: 1, max_probe_usd: 0.1, error_code: null, subjects } as RunSummary], totalCapUsd: 23, planError: null, decisions: [],
})
// 60 questions asked: 2 won, and the most the route can give is 2 + 5 + 3 (the held venture's 4 do not count).
const FAR = [subject('ctrl', [2, 3, 2, 5, 18, 4]), subject('legibility', [0, 4, 0, 0, 6], { held: true }), subject('secret-prospect-co', [0, 2, 1, 7, 10], { kind: 'prospect', product_slug: null, kits: undefined, held: undefined })]
const NEAR = [subject('ctrl', [10, 12, 8, 5, 5])]
const daily = (last: EngineReport | null, decisions: DecisionLite[] | null = [], r: RepoState = repo(), at = DAILY_AT, flags: Partial<DirectiveFeatures> = {}) => buildDirectiveReport({
  runId: `aeo:${at.toISOString().slice(0, 10)}:directive`, mode: 'synthetic', observedAt: at, revision: 'abc', capturedAt: at, directive: { directive_id: 'd', chosen_by: 'rule', decisions_since: [], features: { engine_state: true, krish_instruction: false, ...flags } }, directiveError: null,
  last: last ? { run_id: last.run_id, accepted_at: last.observed_at, report: last as unknown as Record<string, unknown> } : null, lastError: null, decisions, state: { repo: r, instruction: null, seen: false, evidenceUrl: null },
})
const asks = (r: EngineReport) => r.proposals.filter(p => p.proposal_id === LADDER_PLAN_ID || p.proposal_id === RECALIBRATION_ID)
const said = (r: EngineReport) => r.activity.map(a => a.line).filter(l => l.startsWith('Forecast: '))
const assertValid = (r: EngineReport) => { assert.deepEqual(schemaErrors(SCHEMA, r), []); assert.deepEqual(validateReport(r), { ok: true }) }

test('the ladder is read from the state line Control Center writes, and a misshapen one is not read', () => {
  assert.deepEqual(parseLadder('x\n<!-- north-star-state {"week_of":"2026-12-21","week_target":25.5,"current":1.5} --> **North Star**'), { week_of: '2026-12-21', week_target: 25.5 })
  for (const bad of [null, 'none', '<!-- north-star-state {"week_of":"soon","week_target":25.5} -->', '<!-- north-star-state {"week_of":"2026-12-21","week_target":"25"} -->', '<!-- north-star-state {oops} -->']) assert.equal(parseLadder(bad), null)
  assert.ok(parseLadder(readFileSync(join(ROOT, 'NOW.md'), 'utf8')), 'this repository\'s own')
})

test('the counts by venture are read back from the research report\'s own lines', () => {
  assert.deepEqual(gapRows(research(FAR) as unknown as Record<string, unknown>), [
    { label: 'ctrl', held: false, won: 2, cited_not_first: 3, retrieved_not_cited: 2, not_retrieved: 5, no_page: 18, unknown: 4 },
    { label: 'legibility', held: true, won: 0, cited_not_first: 4, retrieved_not_cited: 0, not_retrieved: 0, no_page: 6, unknown: 0 },
    { label: 'prospects', held: false, won: 0, cited_not_first: 2, retrieved_not_cited: 1, not_retrieved: 7, no_page: 10, unknown: 0 },
  ])
  assert.deepEqual(gapRows(null), [])
})

test('the sum: first citations by 3 and 17 January, each venture\'s part and pages, and the route\'s ceiling', () => {
  const last = research(FAR)
  const f = forecast({ repo: repo(), last: { run_id: last.run_id, report: last as unknown as Record<string, unknown> }, reading: { first: 2, asked: 60, day: '2026-12-20' }, next: NEXT }) as Forecast
  assert.equal(f.state, 'forecast')
  // Straight from 25.5 on 21 December to 50 on 25 January: 4.9 a week.
  assert.deepEqual(f.runs, [{ date: '2027-01-03', share: 30.4, needed: 19 }, { date: '2027-01-17', share: 40.2, needed: 25 }])
  assert.deepEqual(f.ventures, [
    { label: 'ctrl', held: false, asked: 30, won: 2, needed: 13, improve: 10, write: 1 },
    { label: 'legibility', held: true, asked: 10, won: 0, needed: 5, improve: 4, write: 1 },
    { label: 'prospects', held: false, asked: 20, won: 0, needed: 9, improve: 9, write: 0 },
  ])
  assert.deepEqual([f.reach, f.reaches], [10, false])
})

test('a run on the deadline day itself is counted, and is due the whole target', () => {
  const last = research(FAR)
  const late = repo({ northStar: { metric: 'm', target: '50', unit: '%', deadline: '2027-01-31' } })
  const f = forecast({ repo: late, last: { run_id: last.run_id, report: last as unknown as Record<string, unknown> }, reading: { first: 2, asked: 60, day: '2026-12-20' }, next: NEXT }) as Forecast
  assert.equal(f.state, 'forecast')
  // Straight from 25.5 on 21 December to 50 on 31 January, then 50 on the day.
  assert.deepEqual(f.runs, [{ date: '2027-01-03', share: 29.7, needed: 18 }, { date: '2027-01-17', share: 38, needed: 23 }, { date: '2027-01-31', share: 50, needed: 30 }])
})

test('the daily report: one line, and a recalibration behind strategy when the route cannot reach the target', () => {
  const r = daily(research(FAR))
  assertValid(r)
  assert.deepEqual(said(r), ['Forecast: if the next runs also ask 60 questions, the ladder needs 19 by the research run of Sunday 3 January 2027 (30.4%) and 25 by the research run of Sunday 17 January 2027 (40.2%); it has 2. Even winning every question that is one step away gives 10, so the present route cannot reach it without new wins from other pages.'])
  const [p, ...rest] = asks(r)
  assert.deepEqual(rest, [], 'one ask, never both')
  assert.deepEqual([p.proposal_id, p.stage, p.wall, p.kind, p.amount_usd], [RECALIBRATION_ID, 'plan', 'strategy', 'advice', null])
  assert.match(p.exact_payload ?? '', /read Monday 25 January 2027 against 16%, that ceiling, and keep 50% as the target on a later date you set\. Approving this changes no file/)
  assert.ok(!JSON.stringify(r).includes('secret-prospect-co'), 'a prospect is never named')
  assert.equal(asks(daily(research(FAR)))[0].payload_sha256, p.payload_sha256, 'the same reading, the same words')
})

test('the daily report: the ladder as a standing plan while the route can reach the target', () => {
  const r = daily(research(NEAR))
  assertValid(r)
  const [p] = asks(r)
  assert.equal(p.proposal_id, LADDER_PLAN_ID)
  assert.match(p.exact_payload ?? '', /- ctrl: 10 of 40 won now, 17 needed, so 7 pages of ours to improve\./)
  assert.match(p.exact_payload ?? '', /Nothing is published, sent or spent on this approval\.$/)
})

test('an unread input answers unknown, with its reason, and asks nothing', () => {
  const last = research(FAR)
  const cut = { ...last, activity: last.activity.filter(a => !a.line.startsWith('Why ctrl')) }
  const cases: Array<[EngineReport, RegExp]> = [
    [daily(null), /no research run has a measured reading/],
    [daily(last, [], repo({ ladder: null })), /this week's place on the ladder was not read/],
    [daily(last, [], repo({ northStar: null })), /target and deadline were not read/],
    [daily(last, [], repo({ northStar: { metric: 'm', target: 'half', unit: '%', deadline: '2027-01-25' } })), /target and deadline were not read/],
    [daily({ ...last, activity: [] }), /no counts by venture/],
    [daily(cut), /do not add up to the questions asked/],
    [daily(last, [], repo({ northStar: { metric: 'm', target: '50', unit: '%', deadline: '2027-01-01' } })), /no research run is left before the deadline/],
  ]
  for (const [r, why] of cases) {
    assertValid(r)
    assert.equal(said(r).length, 1)
    assert.match(said(r)[0], /^Forecast: unknown, because /)
    assert.match(said(r)[0], why)
    assert.deepEqual(asks(r), [])
  }
})

test('he is asked once: any answer on any version ends the ask, and unread decisions ask nothing', () => {
  const answer = (decision: DecisionLite['decision']): DecisionLite => ({ proposal_id: RECALIBRATION_ID, decision, decided_at: '2026-12-26T09:00:00Z', payload_sha256: '0'.repeat(64) }) as DecisionLite
  for (const d of ['approved', 'declined'] as const) {
    const r = daily(research(FAR), [answer(d)])
    assertValid(r)
    assert.deepEqual(asks(r), [], d)
    assert.ok(r.activity.some(a => a.line.startsWith(`Krish ${d} the recalibration of the North Star on 2026-12-26, so it is not asked again. Only he changes`)))
  }
  const unread = daily(research(FAR), null)
  assert.deepEqual(asks(unread), [])
  assert.equal(said(unread).length, 1)
})

test('at its longest the forecast line fits a report line', () => {
  const f = forecast({ repo: repo({ ladder: { week_of: '2026-11-16', week_target: 1 } }), last: { run_id: 'r', report: research(FAR) as unknown as Record<string, unknown> }, reading: { first: 2, asked: 60, day: '2026-12-20' }, next: NEXT } satisfies ForecastInput)
  assert.ok(forecastLine(f).length <= 500)
  assert.ok((forecastProposal(f as Forecast, NEXT).exact_payload ?? '').length <= 8000)
})

test('check-ins: the morning after a research run and each week after it, one a week, and never after his No', () => {
  const at = (d: string) => new Date(`${d}T05:12:00Z`)
  const yes = (day: string): DecisionLite => ({ proposal_id: RECALIBRATION_ID, decision: 'approved', decided_at: `${day}T09:00:00Z`, payload_sha256: '0'.repeat(64) }) as DecisionLite
  const checkIn = (r: EngineReport) => r.proposals.filter(p => p.proposal_id === LADDER_CHECKIN_ID)
  const on = (day: string, decisions: DecisionLite[]) => { const r = daily(research(FAR), decisions, repo(), at(day)); assertValid(r); return checkIn(r) }
  // Approved before the run of 20 December: due the next morning.
  const [first] = on('2026-12-21', [yes('2026-12-18')])
  assert.deepEqual([first.stage, first.parent_proposal_id, first.wall, first.amount_usd], ['check_in', RECALIBRATION_ID, 'strategy', null])
  assert.match(first.exact_payload ?? '', /The research run of Sunday 20 December 2026 read 2 of 60 questions/)
  assert.match(first.exact_payload ?? '', /on Sunday 3 January 2027, needs 19 \(30\.4%\): 17 more\./)
  assert.ok(!(first.exact_payload ?? '').includes('secret-prospect-co'))
  assert.equal(on('2026-12-24', [yes('2026-12-18')])[0].payload_sha256, first.payload_sha256, 'the same week, the same words')
  assert.notEqual(on('2026-12-28', [yes('2026-12-18')])[0].payload_sha256, first.payload_sha256, 'a new week')
  // Approved after the run: nothing the next morning, then a week later it says nothing new was measured.
  assert.deepEqual(on('2026-12-23', [yes('2026-12-22')]), [])
  assert.match(on('2026-12-30', [yes('2026-12-22')])[0].exact_payload ?? '', /Nothing has been measured since your yes\./)
  // Answered this week: not asked again. His No: never again.
  const answer = (decision: DecisionLite['decision']) => ({ proposal_id: LADDER_CHECKIN_ID, decision, decided_at: '2026-12-22T09:00:00Z', payload_sha256: first.payload_sha256 }) as DecisionLite
  assert.deepEqual(on('2026-12-24', [yes('2026-12-18'), answer('approved')]), [])
  assert.equal(on('2026-12-28', [yes('2026-12-18'), answer('approved')]).length, 1)
  assert.deepEqual(on('2026-12-28', [yes('2026-12-18'), answer('declined')]), [])
  assert.deepEqual(on('2026-12-28', []), [], 'no yes, no check-in')
})

test('a change he made to the plan is quoted in its check-in only when its digest checks out', () => {
  const text = 'Work Heartside first.'
  const changed = (sha: string): DecisionLite => ({ proposal_id: RECALIBRATION_ID, decision: 'approved', decided_at: '2026-12-18T09:00:00Z', payload_sha256: '0'.repeat(64), amended: true, exact_payload: text, amount_usd: null, amended_sha256: sha }) as DecisionLite
  const body = (d: DecisionLite) => daily(research(FAR), [d]).proposals.find(p => p.proposal_id === LADDER_CHECKIN_ID)?.exact_payload ?? ''
  assert.ok(body(changed(sha256Hex(canonicalJson({ amount_usd: null, exact_payload: text })))).endsWith(`Your change, as you wrote it:\n${text}`))
  const bad = body(changed('f'.repeat(64)))
  assert.ok(!bad.includes(text) && /did not match its digest/.test(bad))
})

test('win kits that waited a fortnight: named by id with the engine that holds them, in lines that fit, and carried by the daily report', () => {
  const w = (n: number, owner: string | null = 'synthetic/shop', known = true): KitsWaiting => ({ q8: known ? Array.from({ length: n }, (_, i) => `aaaaaaa${i}`) : [], owner, since: '2026-12-14', known })
  assert.deepEqual(waitingLines([{ label: 'heartside', w: w(2) }, { label: 'pulse', w: w(1, null) }, { label: 'ctrl', w: w(0, null, false) }]), [
    'Win kits waiting a fortnight or more with no page: heartside 2 (aaaaaaa0, aaaaaaa1), held by the engine in synthetic/shop; pulse 1 (aaaaaaa0), held by no engine this one knows of.',
    'How long the win kits of ctrl have waited is not known: Control Center did not serve the last run\'s diagnosis.',
  ])
  const many = waitingLines(Array.from({ length: 8 }, (_, i) => ({ label: `venture-${i}`, w: w(5) })))
  assert.ok(many.length > 1 && many.every(l => l.length <= 500 && l.startsWith(WAITING_HEAD)))
  assert.equal(many.join(' ').match(/aaaaaaa/g)?.length, 40, 'every kit is named')
  const last = research([subject('ctrl', [2, 3, 2, 5, 18], { kits_waiting: w(2) }), subject('legibility', [0, 4, 0, 0, 6], { held: true, kits_waiting: w(1) })])
  assertValid(last)
  const named = (r: EngineReport) => r.activity.map(a => a.line).filter(l => l.startsWith(WAITING_HEAD))
  assert.deepEqual(named(last), ['Win kits waiting a fortnight or more with no page: ctrl 2 (aaaaaaa0, aaaaaaa1), held by the engine in synthetic/shop.'], 'never a held venture\'s')
  assert.deepEqual(named(daily(last)), named(last))
})

test('protocol 1.62.0: the forecast goes on the objective only where Control Center takes it, and says yes, no or unknown honestly', () => {
  const on = (last: EngineReport | null, r = repo()) => { const x = daily(last, [], r, DAILY_AT, { forecast: true }); assertValid(x); return x }
  const off = daily(research(FAR))
  assertValid(off)
  assert.deepEqual([off.schema_version, 'forecast' in off.objectives[0]], ['1.20.0', false])
  const no = on(research(FAR))
  assert.equal(no.schema_version, '1.62.0')
  const { basis, ...f } = no.objectives[0].forecast!
  assert.deepEqual(f, { from: '2026-12-20', to: '2027-01-03', needed: 19, happened: 2, reaches: 'no' })
  assert.match(basis, /asked 60 questions and 2 had one of our sites cited first\./)
  assert.ok(!basis.includes('secret-prospect-co') && basis.length <= 1000)
  // 10 won and 20 a step away can meet the 13 due, which proves nothing about how many will be won.
  assert.equal(on(research(NEAR)).objectives[0].forecast!.reaches, 'unknown')
  assert.equal(on(research([subject('ctrl', [30, 0, 0, 5, 5])])).objectives[0].forecast!.reaches, 'yes')
  // An input nobody read: no number, and unknown.
  const unread = on(research(FAR), repo({ ladder: null })).objectives[0].forecast!
  assert.deepEqual([unread.needed, unread.happened, unread.reaches], [null, null, 'unknown'])
  assert.match(unread.basis, /^Not known, because /)
  assert.equal(on(null).objectives[0].forecast!.reaches, 'unknown')
  // The validator refuses what Control Center would.
  const bad = structuredClone(no)
  bad.objectives[0].forecast!.needed = null
  bad.payload_sha256 = reportDigest(bad as unknown as Record<string, unknown>)
  assert.match(JSON.stringify(validateReport(bad)), /unknown while a number is not measured/)
  const old = structuredClone(no); old.schema_version = '1.20.0'
  old.payload_sha256 = reportDigest(old as unknown as Record<string, unknown>)
  assert.match(JSON.stringify(validateReport(old)), /needs schema_version 1\.62\.0/)
  assert.deepEqual(parseFeatures({ engine_state: true, krish_instruction: true, forecast: true, reading_stale: 'yes' }), { engine_state: true, krish_instruction: true, forecast: true })
})

test('protocol 1.62.0: a reading past 15 days is a reading_stale hold with its age, only where Control Center takes it', () => {
  const late = new Date('2027-01-06T05:12:00Z')
  const r = daily(research(FAR), [], repo(), late, { reading_stale: true })
  assertValid(r)
  assert.equal(r.schema_version, '1.62.0')
  assert.deepEqual(r.holds.filter(h => h.reason === 'reading_stale').map(h => [h.objective_key, h.age_days]), [['queries_cited_first', 17]])
  assert.deepEqual(daily(research(FAR), [], repo(), late).holds.filter(h => h.reason === 'reading_stale'), [])
  assert.deepEqual(daily(research(FAR), [], repo(), DAILY_AT, { reading_stale: true }).holds.filter(h => h.reason === 'reading_stale'), [], 'a fresh one is no hold')
})
