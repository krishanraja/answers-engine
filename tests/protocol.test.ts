import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { GrowthEngineHttp, ProtocolError, protocolBase } from '../src/clients/growthEngine.js'
import { canonicalJson, reportDigest } from '../src/lib/canonical.js'
import { seal, unseal } from '../src/lib/seal.js'
import { deliver, finishResearch, runDirective, startResearch } from '../src/protocol/loop.js'
import { main as protocolMain } from '../src/protocol/cli.js'
import type { ProbeDetail } from '../src/lib/probeDetail.js'
import { RESEARCH_HARD_MAX_USD, runCapUsd } from '../src/config/run.js'
import { buildRunSummary, countCitedFirst, countDetails, firstCitationIsOurs, inResearchWeek, FORTNIGHT_FROM, nextScheduledRun, silentEngines, summariseSubject, type RunSummary } from '../src/protocol/measure.js'
import type { SubjectSummary } from '../src/protocol/measure.js'
import { buildDirectiveReport, buildResearchReport, GEMINI_NOTE, METHOD_NOTE, METHOD_NOTE_BEFORE_WEEK, ORDER_NOTE, runFailure, shareReadings, SPEND_PROPOSAL_ID, switchesFrom, switchLines, spendPayloadSha, type DecisionLite, type ResearchInput } from '../src/protocol/reports.js'
import type { AeoPacket } from '../src/schema/packet.js'
import { validateReport, type EngineReport } from '../src/schema/report.js'
import { ROOT, readJson } from './helpers.js'
import { schemaErrors } from './schema-check.js'
import { captureStderr, StandIn } from './standin.js'

const TOKEN = 'gen1_synthetic-token-never-to-be-logged-0123456789abcdef'
const SCHEMA = JSON.parse(readFileSync(join(ROOT, 'docs/control-center/engine-report.schema.json'), 'utf8')) as Record<string, unknown>
const EXAMPLE = JSON.parse(readFileSync(join(ROOT, 'docs/control-center/engine-report.example.json'), 'utf8')) as Record<string, unknown>
const NOW = new Date('2026-10-25T06:30:00Z')
const ctrlPacket = () => structuredClone(readJson('expected/packet.ctrl.json')) as AeoPacket
const CTRL_DOMAINS = ['ctrl.mindmake.co', 'mindmake.co']

// ---------- digest ----------

test('digest: reproduces the worked example from the protocol', () => {
  assert.equal(reportDigest(EXAMPLE), 'f4351324e84aa1baf6afd1bc4d2ffadb3039ab6399b2309c2717b89a26a0a517')
  assert.equal(EXAMPLE.payload_sha256, reportDigest(EXAMPLE))
})

test('digest: keys sorted at every depth, arrays in order, whole numbers stay whole', () => {
  assert.equal(canonicalJson({ b: 1, a: [{ d: 2, c: 'x' }, 3.5, null] }), '{"a":[{"c":"x","d":2},3.5,null],"b":1}')
  assert.equal(canonicalJson({ v: 25 }), '{"v":25}')
  assert.equal(canonicalJson({ s: 'café "q"' }), '{"s":"café \\"q\\""}')
})

// ---------- the envelope ----------

test('report validator: accepts the worked example, refuses unknown fields at any depth', () => {
  assert.deepEqual(validateReport(EXAMPLE), { ok: true })
  const top = { ...structuredClone(EXAMPLE), extra: 1 }
  assert.equal(validateReport(top).ok, false)
  const nested = structuredClone(EXAMPLE) as { objectives: Array<Record<string, unknown>> }
  nested.objectives[0].note = 'x'
  const r = validateReport(nested)
  assert.equal(r.ok, false)
  assert.ok(!r.ok && r.errors.some(e => /objectives\[0\]\.note: unknown field/.test(e)))
})

test('report validator: unknown is null with a reason, never zero', () => {
  const bad = structuredClone(EXAMPLE) as { objectives: Array<Record<string, unknown>> }
  bad.objectives[1].value = 0
  assert.equal(validateReport(bad).ok, false)
  const noReason = structuredClone(EXAMPLE) as { objectives: Array<Record<string, unknown>> }
  noReason.objectives[1].reason = null
  assert.equal(validateReport(noReason).ok, false)
})

// ---------- measurement ----------

test('cited first: our domain must be the first citation, on at least one assistant', () => {
  assert.equal(firstCitationIsOurs(['https://www.mindmake.co/a', 'https://x.example'], CTRL_DOMAINS), true)
  assert.equal(firstCitationIsOurs(['https://x.example', 'https://mindmake.co/a'], CTRL_DOMAINS), false)
  assert.equal(firstCitationIsOurs(['https://notmindmake.co/a'], CTRL_DOMAINS), false)
  assert.equal(firstCitationIsOurs([], CTRL_DOMAINS), false)
  const c = countCitedFirst(ctrlPacket(), CTRL_DOMAINS)
  assert.equal(c.cited_first, 2)
  assert.equal(c.probed_questions, ctrlPacket().queries.filter(q => q.probes.length).length)
})

test('cited first: a domain with a path counts only under that path', () => {
  const krish = ['mindmake.co', 'linkedin.com/in/krishraja']
  assert.equal(firstCitationIsOurs(['https://www.linkedin.com/in/krishraja/details'], krish), true)
  assert.equal(firstCitationIsOurs(['https://linkedin.com/pulse/someone-else'], krish), false, 'any LinkedIn page used to count')
})

test('cited first: the probe details decide, not the cleaned packet list', () => {
  const packet = ctrlPacket()
  const probed = packet.queries.filter(q => q.probes.length)
  const detail = (query_id: string, first: boolean, over: Partial<ProbeDetail> = {}): ProbeDetail => ({ query_id, engine: 'chatgpt', first_host_ours: first, our_position: first ? 1 : null, cited_any: first, searched: true, zero_citation: false, retrieved_ours: false, ...over })
  // The packet alone says 2; the details say the first question was cited first
  // (its first source was dropped from the cleaned list) and nothing else was.
  const details = probed.map((q, i) => detail(q.query_id, i === 0))
  assert.equal(countCitedFirst(packet, CTRL_DOMAINS, details).cited_first, 1)
  assert.equal(countCitedFirst(packet, CTRL_DOMAINS).cited_first, 2, 'no details: the packet, as before')
  const counts = countDetails([...details, detail(probed[1].query_id, false, { engine: 'claude', cited_any: true, searched: false, zero_citation: true })])
  assert.equal(counts?.cited_any, 2)
  assert.deepEqual(counts?.engines, { chatgpt: { probes: probed.length, searched: probed.length, zero_citation: 0, first_host_ours: 1, cited_any: 1 }, claude: { probes: 1, searched: 0, zero_citation: 1, first_host_ours: 0, cited_any: 1 } })
  assert.equal(countDetails([]), null)
  const sum = summariseSubject(packet, CTRL_DOMAINS, [], details)
  assert.equal(sum.cited_first, 1)
  assert.equal(sum.cited_any, 1)
  assert.equal(sum.engines?.chatgpt.searched, probed.length)
  const bare = summariseSubject(packet, CTRL_DOMAINS)
  assert.equal(bare.cited_any, undefined, 'unmeasured stays absent, never zero')
  assert.equal(bare.engines, undefined)
})

test('next scheduled run: every second Sunday at 04:00 UTC, counted from one that ran', () => {
  // The Sundays the old rule ran and skipped keep their places.
  for (const d of ['2026-10-11', '2026-10-25', '2026-11-08', '2026-11-22', '2026-12-06', FORTNIGHT_FROM]) assert.equal(inResearchWeek(new Date(`${d}T04:00:00Z`)), true, d)
  for (const d of ['2026-10-18', '2026-11-01', '2026-12-13', '2026-12-27']) assert.equal(inResearchWeek(new Date(`${d}T04:00:00Z`)), false, d)
  assert.equal(nextScheduledRun(new Date('2026-10-19T05:10:00Z')).toISOString(), '2026-10-25T04:00:00.000Z')
  assert.equal(nextScheduledRun(new Date('2026-10-25T03:59:00Z')).toISOString(), '2026-10-25T04:00:00.000Z')
  assert.equal(nextScheduledRun(new Date('2026-10-25T04:00:00Z')).toISOString(), '2026-11-08T04:00:00.000Z')
  assert.equal(nextScheduledRun(new Date('2026-12-30T12:00:00Z')).toISOString(), '2027-01-03T04:00:00.000Z')
})

test('the turn of a 53 week year: two research Sundays are always fourteen days apart', () => {
  let at = new Date('2026-12-21T12:00:00Z')
  const runs: string[] = []
  for (let i = 0; i < 30; i++) { at = nextScheduledRun(at); runs.push(at.toISOString().slice(0, 10)) }
  assert.deepEqual(runs.slice(0, 4), ['2027-01-03', '2027-01-17', '2027-01-31', '2027-02-14'], '10 January is an off week')
  for (let i = 1; i < runs.length; i++) assert.equal((Date.parse(runs[i]) - Date.parse(runs[i - 1])) / 86_400_000, 14, runs[i])
  // A start GitHub delays past midnight still reads as its own Sunday's week.
  assert.equal(inResearchWeek(new Date('2027-01-04T01:00:00Z')), true)
  assert.equal(inResearchWeek(new Date('2027-01-11T01:00:00Z')), false)
})

test('the workflow counts fortnights from the same Sunday, by the same rule', () => {
  const yml = readFileSync(new URL('../.github/workflows/aeo-weekly.yml', import.meta.url), 'utf8')
  assert.equal(/FORTNIGHT_FROM=(\S+)/.exec(yml)?.[1], FORTNIGHT_FROM)
  // The step's own lines, run for real, against the code for every Sunday of a year either side.
  const lines = yml.split('\n').map(l => l.trim())
  const from = lines.findIndex(l => l.startsWith('FORTNIGHT_FROM='))
  const rule = lines.slice(from, from + 3)
  assert.match(rule[2], /^weeks=/)
  assert.ok(lines[from + 3].includes('$((weeks % 2)) -ne 0'), 'an odd count is an off week')
  const days = Array.from({ length: 60 }, (_, i) => new Date(Date.parse('2026-10-11T00:00:00Z') + i * 7 * 86_400_000).toISOString().slice(0, 10))
  const out = execFileSync('bash', ['-c', `for TODAY in ${days.join(' ')}; do ${rule.join('; ')}; echo $((weeks % 2)); done`], { encoding: 'utf8' }).trim().split('\n')
  assert.deepEqual(out.map(n => n === '0'), days.map(d => inResearchWeek(new Date(`${d}T00:00:00Z`))))
})

test('seal: opens only with the same secret and the same workflow run, and refuses tampering', () => {
  const s = seal({ n: 1 }, 'secret-a', 'run-1')
  assert.deepEqual(unseal(s, 'secret-a', 'run-1'), { n: 1 })
  assert.throws(() => unseal(s, 'secret-b', 'run-1'))
  assert.throws(() => unseal(s, 'secret-a', 'run-2'))
  const j = JSON.parse(s)
  j.data = Buffer.from(Buffer.from(j.data, 'base64').map((b: number, i: number) => (i === 0 ? b ^ 1 : b))).toString('base64')
  assert.throws(() => unseal(JSON.stringify(j), 'secret-a', 'run-1'))
})

// ---------- report builders ----------

function summary(over: Partial<RunSummary> & { subjects: RunSummary['subjects'] }): RunSummary {
  return { v: 1, subject_arg: 'x', week_start: '2026-10-19', generated_at: NOW.toISOString(), engines: ['perplexity', 'chatgpt', 'claude'], cap_usd: 5, spent_usd: 4.2, max_probe_usd: 0.04, error_code: null, ...over }
}
const venture = (cf = 3, skipped = 0) => ({ slug: 'ctrl', kind: 'venture' as const, product_slug: 'ctrl', ok: true, questions: 34, probed_questions: 20, cited_first: cf, probes: 60 - skipped, probes_failed: 0, probes_skipped_cap: skipped })
const prospect = (slug: string, cf = 1) => ({ slug, kind: 'prospect' as const, product_slug: null, ok: true, questions: 30, probed_questions: 20, cited_first: cf, probes: 60, probes_failed: 0, probes_skipped_cap: 0 })
const aspiration = { slug: 'secret-aspiration-co', kind: 'aspiration' as const, product_slug: null, ok: true, questions: 25, probed_questions: 20, cited_first: 7, probes: 60, probes_failed: 0, probes_skipped_cap: 0 }

function researchInput(over: Partial<ResearchInput> = {}): ResearchInput {
  return {
    runId: 'aeo:2026-10-25:research', mode: 'synthetic', observedAt: NOW, revision: 'abc123', capturedAt: new Date('2026-10-25T04:00:00Z'),
    scope: 'all', expected: ['ctrl', 'secret-prospect-co', 'secret-aspiration-co'],
    summaries: [summary({ subjects: [venture()] }), summary({ subjects: [prospect('secret-prospect-co')] }), summary({ subjects: [aspiration] })],
    totalCapUsd: 15, planError: null, ...over,
  }
}

function assertValid(r: EngineReport): void {
  assert.deepEqual(schemaErrors(SCHEMA, r), [], 'schema')
  assert.deepEqual(validateReport(r), { ok: true })
}

test('research report: schema valid, counts ventures and prospects, never names a prospect or an aspiration', () => {
  const r = buildResearchReport(researchInput())
  assertValid(r)
  assert.equal(r.status, 'ready')
  assert.deepEqual(r.objectives[0], { key: 'queries_cited_first', value: 4, unit: 'questions', window_start: '2026-10-12T00:00:00.000Z', window_end: NOW.toISOString(), timezone: 'UTC', availability: 'measured', reason: null })
  // Its denominator beside it: the questions probed on the counted subjects (the venture's and the prospect's 20 each; the aspiration's are not counted).
  assert.deepEqual(r.objectives[1], { key: 'questions_asked', value: 40, unit: 'questions', window_start: '2026-10-12T00:00:00.000Z', window_end: NOW.toISOString(), timezone: 'UTC', availability: 'measured', reason: null })
  assert.equal(r.objectives.length, 2)
  const text = JSON.stringify(r)
  assert.ok(!text.includes('secret-prospect-co') && !text.includes('secret-aspiration-co'))
  assert.ok(r.activity.some(a => /for ctrl on 3 assistants; ours was the first citation on 3 questions/.test(a.line)))
  assert.ok(r.activity.some(a => /prospect 1 of 1.*Mindmake was the first citation on 1 question\./.test(a.line)))
  assert.ok(r.activity.some(a => /aspiration 1 of 1 on 3 assistants; aspirations are not counted/.test(a.line)))
  assert.ok(r.activity.some(a => /Next scheduled research run: 2026-11-08 04:00 UTC/.test(a.line)))
  assert.deepEqual(r.proposals, [])
  assert.ok(!/\$|usd/i.test(r.activity.map(a => a.line).join(' ')), 'no spend figure in a line')
})

test('research report: cited anywhere, how often each assistant searched, and the measurement note while it is new', () => {
  const engines = { perplexity: { probes: 60, searched: 60, zero_citation: 2 }, chatgpt: { probes: 59, searched: 59, zero_citation: 1 }, claude: { probes: 60, searched: 55, zero_citation: 5 } }
  const v = { ...venture(3), cited_any: 7, engines }
  const pr = { ...prospect('secret-prospect-co', 1), cited_any: 2, engines: { perplexity: { probes: 60, searched: 60, zero_citation: 0 }, chatgpt: { probes: 60, searched: 58, zero_citation: 0 }, claude: { probes: 60, searched: 60, zero_citation: 0 } } }
  const asp = { ...aspiration, cited_any: 9, engines: { perplexity: { probes: 60, searched: 60, zero_citation: 0 } } }
  const r = buildResearchReport(researchInput({ summaries: [summary({ subjects: [v] }), summary({ subjects: [pr] }), summary({ subjects: [asp] })] }))
  assertValid(r)
  const lines = r.activity.map(a => a.line)
  assert.ok(lines.includes('Probed 20 of 34 questions for ctrl on 3 assistants; ours was the first citation on 3 questions and cited anywhere on 7.'))
  assert.ok(lines.includes('Probed 20 of 30 questions for prospect 1 of 1 on 3 assistants; Mindmake was the first citation on 1 question and cited anywhere on 2.'))
  assert.ok(lines.some(l => /^Probed 20 of 25 questions for aspiration 1 of 1 on 3 assistants; aspirations are not counted toward questions cited first\.$/.test(l)), 'an aspiration line is unchanged')
  assert.deepEqual(lines.filter(l => /: searched on /.test(l)), ['perplexity: searched on 180 of 180 asks.', 'chatgpt: searched on 117 of 119 asks.', 'claude: searched on 115 of 120 asks.'])
  assert.ok(lines.includes(METHOD_NOTE))
  assert.equal(METHOD_NOTE, 'Measurement changed after the 8 November run: first citation is now the first source an answer cites in its text, and ChatGPT is required to search.')
  // True on any run this code makes, a run started by hand before 22 November included.
  const byHand = buildResearchReport(researchInput({ observedAt: new Date('2026-11-15T12:00:00Z'), summaries: [summary({ week_start: '2026-11-09', subjects: [venture(3)] })], expected: ['ctrl'] }))
  assert.ok(byHand.activity.some(a => a.line === METHOD_NOTE), 'a hand run before 22 November carries it')
  assert.ok(!byHand.activity.some(a => /22 November/.test(a.line)), 'and names no date still to come')
  assert.equal(r.objectives[0].value, 4, 'the objective counts first citations only')
  for (const l of lines) assert.ok(!/\d[\d\s().-]{8,}\d/.test(l.replace(/\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC/, '')) , `no long digit run: ${l}`)

  // The note leaves once the week starts on or after its date; summaries
  // written before the change carry no counts, and no line claims any.
  assert.equal(METHOD_NOTE_BEFORE_WEEK, '2026-12-07')
  const later = buildResearchReport(researchInput({ summaries: [summary({ week_start: '2026-12-07', subjects: [venture(3)] }), summary({ week_start: '2026-12-07', subjects: [prospect('secret-prospect-co')] }), summary({ week_start: '2026-12-07', subjects: [aspiration] })] }))
  assertValid(later)
  assert.ok(!later.activity.some(a => a.line === METHOD_NOTE))
  assert.ok(!later.activity.some(a => /searched on|cited anywhere/.test(a.line)))
  const lastWeek = buildResearchReport(researchInput({ summaries: [summary({ week_start: '2026-11-30', subjects: [venture(3)] })], expected: ['ctrl'] }))
  assert.ok(lastWeek.activity.some(a => a.line === METHOD_NOTE), 'the 6 December run still says it')
})

test('an assistant that was asked and answered nothing: the reading stands, the report says so and the run fails', () => {
  const answered = { perplexity: { probes: 20, searched: 20, zero_citation: 0 }, claude: { probes: 20, searched: 20, zero_citation: 0 } }
  const dead = { engines: answered, engine_failures: { chatgpt: 13 }, probes_failed: 13 }
  const input = researchInput({ summaries: [summary({ subjects: [{ ...venture(), ...dead }] }), summary({ subjects: [{ ...prospect('secret-prospect-co'), ...dead }] }), summary({ subjects: [{ ...aspiration, ...dead }] })] })
  const r = buildResearchReport(input)
  assertValid(r)
  assert.equal(r.status, 'degraded')
  assert.equal(r.objectives[0].value, 4, 'what the others answered is still measured')
  const hold = r.holds.find(h => h.reason === 'assistant_silent')
  assert.match(hold?.detail ?? '', /^chatgpt answered none of its 39 asks/)
  assert.equal(runFailure(input, r), 'assistant_silent')
  // One answer anywhere, or never asked, is not silence.
  assert.deepEqual(silentEngines([dead, { engines: { chatgpt: { probes: 1 } } }]), [])
  assert.deepEqual(silentEngines([{ engines: { claude: { probes: 3 } } }]), [])
  // A failed subject keeps its own name, and a ready report fails nothing.
  const both = researchInput({ summaries: input.summaries.slice(0, 2) })
  assert.equal(runFailure(both, buildResearchReport(both)), 'subject_failed')
  assert.equal(runFailure(researchInput(), buildResearchReport(researchInput())), null)
})

test('research report: a single-subject run or a failed subject leaves the objective unknown, with a reason', () => {
  const one = buildResearchReport(researchInput({ scope: 'one', expected: ['ctrl'], summaries: [summary({ subjects: [venture()] })] }))
  assertValid(one)
  assert.equal(one.objectives[0].value, null)
  assert.equal(one.objectives[0].availability, 'missing')
  assert.match(one.objectives[0].reason ?? '', /one subject/)
  assert.deepEqual([one.objectives[1].key, one.objectives[1].value, one.objectives[1].availability, one.objectives[1].reason], ['questions_asked', null, 'missing', one.objectives[0].reason], 'the denominator is missing whenever the numerator is, for the same reason')

  const failed = buildResearchReport(researchInput({ summaries: [summary({ subjects: [venture()] }), summary({ subjects: [aspiration] })] }))
  assertValid(failed)
  assert.equal(failed.status, 'degraded')
  assert.equal(failed.objectives[0].value, null)
  assert.match(failed.objectives[0].reason ?? '', /failed for 1 of 2 counted subjects/)
  assert.ok(failed.activity.some(a => /unnamed subject 1 of 1 left no readable summary/.test(a.line)))
  assert.ok(!JSON.stringify(failed).includes('secret-prospect-co'))

  const plan = buildResearchReport(researchInput({ expected: [], summaries: [], planError: 'context_unavailable' }))
  assertValid(plan)
  assert.equal(plan.status, 'degraded')
  assert.equal(plan.holds[0].reason, 'context_unavailable')
})

test('research report: a spend proposal only when the cap stopped probes, with a whole-dollar amount above the cap', () => {
  const runPage = 'https://github.com/krishanraja/answers-engine/actions/runs/1'
  const r = buildResearchReport(researchInput({ runPage, summaries: [summary({ subjects: [{ ...venture(1, 30), probes_failed: 2 }], spent_usd: 4.98 }), summary({ subjects: [prospect('secret-prospect-co')] }), summary({ subjects: [aspiration] })] }))
  assertValid(r)
  assert.equal(r.proposals.length, 1)
  assert.deepEqual(r.proposals[0].evidence, [{ label: 'This run under its 15 USD cap: 150 answers, 2 failed, 30 not asked because of the cap.', url: runPage }], 'the ask carries what it rests on')
  const p = r.proposals[0]
  assert.equal(p.proposal_id, SPEND_PROPOSAL_ID)
  assert.equal(p.wall, 'spend')
  assert.ok(Number.isInteger(p.amount_usd) && (p.amount_usd as number) > 15)
  assert.equal(p.amount_usd, Math.ceil((4.98 + 30 * 0.04) * 3))
  assert.equal(p.payload_sha256, spendPayloadSha(p.amount_usd as number))
  assert.equal(p.expires_at, '2026-11-08T04:00:00.000Z')
  assert.equal(r.holds[0].reason, 'spend_cap_reached')
})

test('the 3 January report says it cannot be compared with 20 December, the daily report repeats it, and 17 January does not', () => {
  const on = (sunday: string, week_start: string) => buildResearchReport(researchInput({ observedAt: new Date(`${sunday}T10:00:00Z`), runId: `aeo:${sunday}:research`, expected: ['ctrl'], summaries: [summary({ week_start, subjects: [venture()] })] }))
  const says = (r: EngineReport) => r.activity.some(a => a.line === ORDER_NOTE)
  // Each Sunday's packets carry the Monday before it as week_start.
  const jan3 = on('2027-01-03', '2026-12-28')
  assertValid(jan3)
  assert.equal(jan3.activity[0].line, ORDER_NOTE, 'the first line, whole')
  assert.match(ORDER_NOTE, /^Do not compare this reading with the research of 20 December 2026\./)
  assert.equal(says(on('2026-12-20', '2026-12-14')), false)
  const jan17 = on('2027-01-17', '2027-01-11')
  assert.equal(says(jan17), false)
  const daily = (r: EngineReport, day: string) => buildDirectiveReport({ runId: `aeo:${day}:directive`, mode: 'synthetic', observedAt: new Date(`${day}T05:12:00Z`), revision: 'abc', capturedAt: new Date(`${day}T05:11:00Z`), directive: { directive_id: `aeo:${day}`, chosen_by: 'rule', decisions_since: [] }, directiveError: null, last: { run_id: r.run_id, accepted_at: r.observed_at, report: r as unknown as Record<string, unknown> }, lastError: null })
  const jan4 = daily(jan3, '2027-01-04')
  assertValid(jan4)
  assert.ok(says(jan4), 'the reading is carried with its warning')
  assert.equal(says(daily(jan17, '2027-01-18')), false)
  // Gemini counted for the first time is a second reason, said only when its answers are in the packet.
  const gemini = { gemini: { probes: 5, searched: 5, zero_citation: 0 } }
  const withGemini = (over: Partial<SubjectSummary>) => buildResearchReport(researchInput({ observedAt: new Date('2027-01-03T10:00:00Z'), runId: 'aeo:2027-01-03:research', expected: ['ctrl'], summaries: [summary({ week_start: '2026-12-28', subjects: [{ ...venture(), engines: gemini, ...over }] })] }))
  const counted = withGemini({})
  assertValid(counted)
  assert.deepEqual(counted.activity.slice(0, 2).map(a => a.line), [ORDER_NOTE, GEMINI_NOTE])
  assert.ok(daily(counted, '2027-01-04').activity.some(a => a.line === GEMINI_NOTE))
  for (const r of [jan3, withGemini({ gated_engines: ['gemini'] })]) assert.ok(!r.activity.some(a => a.line === GEMINI_NOTE), 'asked and left out is no reason')
})

test('the share with and without the held ventures and the questions not worth chasing: one line, and the number itself unchanged', () => {
  const gaps = { won: 0, cited_not_first: 0, retrieved_not_cited: 0, not_retrieved: 0, no_page: 0, unknown: 0 }
  const v = (slug: string, first: number, asked: number, nc: { probed: number; cited_first: number }, held = false) => ({ ...venture(first), slug, product_slug: slug, probed_questions: asked, not_chased: nc, gap_classes: gaps, ...(held ? { held: true } : {}) })
  const input = (subjects: RunSummary['subjects']) => researchInput({ expected: subjects.map(s => s.slug), summaries: [summary({ subjects })] })
  const subjects = [v('ctrl', 3, 20, { probed: 4, cited_first: 1 }), v('legibility', 0, 10, { probed: 2, cited_first: 0 }, true), { ...prospect('secret-prospect-co', 1), not_chased: { probed: 0, cited_first: 0 } }]
  const r = buildResearchReport(input(subjects))
  assertValid(r)
  const line = r.activity.find(a => a.line.startsWith('Share of questions asked'))?.line
  assert.equal(line, 'Share of questions asked where we are cited first, by this run\'s own count: 8.0% (4 of 50). For information: without the held ventures (legibility) 10.0% (4 of 40); without the questions marked not worth chasing 6.8% (3 of 44); without both 8.3% (3 of 36). Only Krish changes what counts.')
  assert.deepEqual(r.objectives.map(o => o.value), [4, 50], 'the objective and its denominator are as before')
  // Not known is said, never guessed.
  const old = buildResearchReport(researchInput())
  assert.match(old.activity.find(a => a.line.startsWith('Share of questions asked'))?.line ?? '', /without the held ventures, not known this run; without the questions marked not worth chasing, not known this run\./)
  // No reading, no line.
  assert.ok(!buildResearchReport(researchInput({ scope: 'one' })).activity.some(a => a.line.startsWith('Share of questions asked')))
  assert.equal(shareReadings([]), null)
})

test('a subject counts its questions not worth chasing from its own packet, and only those asked', () => {
  const packet = ctrlPacket()
  const s = summariseSubject(packet, CTRL_DOMAINS)
  const ids = new Set(packet.not_worth_chasing.map(w => w.query_id))
  assert.ok(ids.size > 0, 'the fixture marks some')
  const asked = packet.queries.filter(q => ids.has(q.query_id) && q.probes.length)
  assert.deepEqual(s.not_chased, { probed: asked.length, cited_first: asked.filter(q => q.probes.some(p => firstCitationIsOurs(p.citations, CTRL_DOMAINS))).length })
})

test('the daily report names each switch that waits on Krish, once, and says nothing of one it cannot read', () => {
  const daily = (switches: ReturnType<typeof switchesFrom>) => buildDirectiveReport({ runId: 'aeo:2026-12-28:directive', mode: 'synthetic', observedAt: new Date('2026-12-28T05:12:00Z'), revision: 'abc', capturedAt: new Date('2026-12-28T05:11:00Z'), directive: null, directiveError: 'directive_unavailable', last: null, lastError: null, switches })
  const waiting = (r: EngineReport) => r.activity.map(a => a.line).filter(l => l.startsWith('Waiting on Krish: '))
  // GitHub passes an unset variable as an empty string.
  const both = daily(switchesFrom({ AEO_EXA_CHECK: '', AEO_GEMINI_COUNTS: '' }))
  assertValid(both)
  assert.deepEqual(waiting(both).map(l => l.includes('AEO_EXA_CHECK') ? 'exa' : 'gemini'), ['exa', 'gemini'])
  assert.ok(switchLines({ exa_check: '', gemini_counts: '' }).every(l => l.length <= 500), 'whole, never cut')
  assert.deepEqual(waiting(daily(switchesFrom({ AEO_EXA_CHECK: 'on', AEO_GEMINI_COUNTS: 'True' }))), [])
  assert.equal(waiting(daily(switchesFrom({ AEO_EXA_CHECK: 'yes', AEO_GEMINI_COUNTS: 'true' }))).length, 1, 'a value the check does not run on is still off')
  assert.equal(switchesFrom({}), null)
  assert.deepEqual(waiting(daily(null)), [])
  const yml = readFileSync(join(ROOT, '.github/workflows/cc-growth-directive.yml'), 'utf8')
  for (const v of ['AEO_EXA_CHECK', 'AEO_GEMINI_COUNTS']) assert.ok(yml.includes(`${v}: \${{ vars.${v} }}`), `the daily workflow passes ${v}`)
  assert.deepEqual([...yml.matchAll(/secrets\.([A-Z_]+)/g)].map(m => m[1]), ['CONTROL_CENTER_ENGINE_TOKEN'], 'and still holds no paid key')
})

test('the spend ask never names an amount the code refuses: below the ceiling it stops at it, at the ceiling there is none', () => {
  const capped = (totalCapUsd: number) => buildResearchReport(researchInput({ totalCapUsd, expected: ['ctrl'], summaries: [summary({ subjects: [venture(1, 900)], spent_usd: totalCapUsd })] }))
  for (const cap of [1, 15, 22, 22.5]) {
    const r = capped(cap)
    assertValid(r)
    const p = r.proposals.find(x => x.proposal_id === SPEND_PROPOSAL_ID)
    assert.ok(p, `an ask under a cap of ${cap}`)
    assert.ok((p.amount_usd as number) > cap && p.amount_usd === runCapUsd(String(p.amount_usd)), `the run would really take ${p.amount_usd}`)
  }
  assert.match(capped(15).proposals[0].why, /it would take 51 USD to ask every one; 23 USD is the most the code allows a research run, so this asks more of them, not all\./)

  const at = capped(RESEARCH_HARD_MAX_USD)
  assertValid(at)
  assert.deepEqual(at.proposals, [], 'no spend ask at the ceiling')
  const hold = at.holds.find(h => h.reason === 'spend_cap_reached')
  assert.match(hold?.detail ?? '', /900 question and assistant pairs were not asked/)
  assert.match(hold?.detail ?? '', /already the most a research run may spend: 23 USD.*30 USD Krish allows a fortnight less 14 daily checks at 0\.50 each.*need his ruling/)
  assert.ok(at.activity.some(a => /a cap of about 59 USD.*No spend ask is made\.$/.test(a.line)), 'the whole sentence fits the line')
})

test('the daily report withdraws a stored ask for more than the code allows, and keeps one it can honour', () => {
  const research = buildResearchReport(researchInput({ observedAt: new Date('2026-12-20T09:00:00Z'), runId: 'aeo:2026-12-20:research', expected: ['ctrl'], summaries: [summary({ subjects: [venture(1, 30)] })] }))
  const daily = (amount_usd: number, decisions: DecisionLite[] = []) => {
    const ask = { ...research.proposals[0], amount_usd, payload_sha256: spendPayloadSha(amount_usd) }
    const report = { ...research, proposals: [ask] } as unknown as Record<string, unknown>
    return buildDirectiveReport({ runId: 'aeo:2026-12-27:directive', mode: 'synthetic', observedAt: new Date('2026-12-27T05:12:00Z'), revision: 'abc', capturedAt: new Date('2026-12-27T05:11:00Z'), directive: { directive_id: 'aeo:2026-12-27', chosen_by: 'rule', decisions_since: decisions }, directiveError: null, last: { run_id: research.run_id, accepted_at: '2026-12-20T09:00:05Z', report }, lastError: null })
  }
  const gone = daily(41)
  assertValid(gone)
  assert.deepEqual(gone.proposals, [])
  assert.ok(gone.activity.some(a => /asked for a cap of 41 USD, which the code would refuse, so the ask is withdrawn\..*then a change to the code\.$/.test(a.line)))
  assert.equal(daily(23).proposals.length, 1)
  // One he already approved says what his yes can and cannot do.
  const yes = daily(41, [{ proposal_id: SPEND_PROPOSAL_ID, decision: 'approved', decided_at: '2026-12-21T09:00:00Z', payload_sha256: spendPayloadSha(41) }])
  assertValid(yes)
  assert.ok(yes.activity.some(a => /never past 23 USD a research run/.test(a.line)))
})

test('directive report: unknown until a research run reports, then carried, then stale', () => {
  const base = { runId: 'aeo:2026-10-19:directive', mode: 'synthetic' as const, observedAt: new Date('2026-10-19T05:12:00Z'), revision: 'abc', capturedAt: new Date('2026-10-19T05:11:00Z'), directive: { directive_id: 'aeo:2026-10-19', chosen_by: 'rule', decisions_since: [] }, directiveError: null }
  const none = buildDirectiveReport({ ...base, last: null, lastError: null })
  assertValid(none)
  assert.equal(none.objectives[0].value, null)
  assert.match(none.objectives[0].reason ?? '', /only a research run measures this; the next is 2026-10-25 04:00 UTC/)
  assert.ok(none.activity.some(a => /Next scheduled research run: 2026-10-25 04:00 UTC/.test(a.line)))
  assert.equal(none.status, 'degraded')

  const research = buildResearchReport(researchInput({ observedAt: new Date('2026-10-11T06:00:00Z'), runId: 'aeo:2026-10-11:research', summaries: [summary({ subjects: [venture(1, 30)], spent_usd: 4.98 }), summary({ subjects: [prospect('secret-prospect-co')] }), summary({ subjects: [aspiration] })] }))
  const last = { run_id: research.run_id, accepted_at: '2026-10-11T06:00:05Z', report: research as unknown as Record<string, unknown> }
  const carried = buildDirectiveReport({ ...base, last, lastError: null })
  assertValid(carried)
  assert.equal(carried.objectives[0].availability, 'measured')
  assert.equal(carried.objectives[0].value, 2)
  assert.equal(carried.status, 'ready')
  assert.ok(carried.activity.some(a => /Last full research run reported at 2026-10-11 06:00 UTC/.test(a.line)))
  assert.equal(carried.proposals.length, 1, 'the spend ask stays until the next scheduled run')

  const stale = buildDirectiveReport({ ...base, observedAt: new Date('2026-10-27T05:12:00Z'), last, lastError: null })
  assertValid(stale)
  assert.equal(stale.objectives[0].availability, 'stale')
  assert.equal(stale.objectives[0].value, 2)
  assert.equal(stale.proposals.length, 0, 'the spend ask expired at the next scheduled run')

  const fresh = buildResearchReport(researchInput({ observedAt: new Date('2026-10-18T06:00:00Z'), summaries: [summary({ subjects: [venture(1, 30)] })], expected: ['ctrl'] }))
  const withAsk = { run_id: 'aeo:2026-10-18:research', accepted_at: '2026-10-18T06:00:05Z', report: fresh as unknown as Record<string, unknown> }
  const open = buildDirectiveReport({ ...base, last: withAsk, lastError: null })
  assertValid(open)
  assert.equal(open.proposals.length, 1, 'an unanswered walled ask stays in front of him')
  const sha = fresh.proposals[0].payload_sha256
  const answered = buildDirectiveReport({ ...base, last: withAsk, lastError: null, directive: { ...base.directive, decisions_since: [{ proposal_id: SPEND_PROPOSAL_ID, decision: 'approved', decided_at: '2026-10-18T09:00:00Z', payload_sha256: sha }] } })
  assertValid(answered)
  assert.equal(answered.proposals.length, 0)
  assert.ok(answered.activity.some(a => /Krish approved .* the cap moves only when he sets AEO_MAX_USD_PER_RUN/.test(a.line)))
})

// ---------- the client against a local stand-in ----------

async function withStandIn<T>(fn: (s: StandIn, c: GrowthEngineHttp) => Promise<T>, token = TOKEN): Promise<{ result: T; logs: string; s: StandIn }> {
  const s = new StandIn(TOKEN)
  await s.start()
  try {
    const c = new GrowthEngineHttp(s.base, token)
    const { result, text } = await captureStderr(() => fn(s, c))
    assert.ok(!text.includes(TOKEN), 'the token never reaches a log line')
    return { result, logs: text, s }
  } finally {
    await s.close()
  }
}

test('directive loop: attempt started, directive, report, readback, decisions, attempt succeeded, and nothing else', async () => {
  const fixed = () => new Date('2026-10-19T05:12:00Z')
  const { result, s } = await withStandIn((_s, c) => runDirective(c, { mode: 'synthetic', revision: 'abc', attemptId: 'aeo:2026-10-19:directive:1.1', now: fixed }))
  assert.equal(result.status, 'succeeded')
  assert.equal(result.replayed, false)
  const attempts = s.attempts.get('aeo:2026-10-19:directive:1.1') ?? []
  assert.deepEqual(attempts.map(a => a.status), ['started', 'succeeded'])
  assert.equal(attempts[0].finished_at, undefined)
  assert.ok(attempts[1].finished_at)
  const stored = s.reports.get('aeo:2026-10-19:directive')
  assert.ok(stored)
  assert.equal(stored.payload_sha256, result.report?.payload_sha256)
  assert.equal(s.seen.find(x => x.method === 'POST' && x.path.endsWith('/reports'))?.headers['idempotency-key'], 'aeo:2026-10-19:directive')
  const order = s.seen.map(x => `${x.method} ${x.path.replace(/\?.*$/, '').replace(/reports\/aeo%3A2026-10-\d\d%3Aresearch/, 'reports/<research>')}`)
  assert.equal(order[0], 'POST /api/growth/engines/aeo/attempts')
  assert.equal(order[1], 'GET /api/growth/engines/aeo/directive')
  assert.equal(order.filter(o => o === 'GET /api/growth/engines/aeo/reports/<research>').length, 16, 'one free read per day back to the stale line')
  assert.deepEqual(order.slice(-4), ['POST /api/growth/engines/aeo/reports', 'GET /api/growth/engines/aeo/reports/aeo%3A2026-10-19%3Adirective', 'GET /api/growth/engines/aeo/decisions', 'POST /api/growth/engines/aeo/attempts'])
  // His decisions are also read once before the report, so a walled ask he decided more than seven days ago is not carried again.
  const before = order.slice(0, order.indexOf('POST /api/growth/engines/aeo/reports'))
  assert.equal(before.filter(o => o === 'GET /api/growth/engines/aeo/decisions').length, 1)
  for (const x of s.seen) assert.ok(x.path.startsWith('/api/growth/engines/aeo/'), 'only the protocol routes')
})

test('directive loop: finds the last research report and carries its reading', async () => {
  const fixed = () => new Date('2026-10-19T05:12:00Z')
  const research = buildResearchReport(researchInput({ observedAt: new Date('2026-10-11T06:00:00Z'), runId: 'aeo:2026-10-11:research' }))
  const { result, s } = await withStandIn(async (s, c) => {
    s.reports.set('aeo:2026-10-11:research', { payload_sha256: research.payload_sha256, mode: 'synthetic', accepted_at: '2026-10-11T06:00:05Z', report: research as unknown as Record<string, unknown> })
    return runDirective(c, { mode: 'synthetic', revision: 'abc', attemptId: 'a:1', now: fixed })
  })
  assert.equal(result.status, 'succeeded')
  assert.equal(result.report?.objectives[0].value, 4)
  assert.equal(result.report?.objectives[0].availability, 'measured')
  assert.equal(s.count('GET', '/api/growth/engines/aeo/reports/aeo%3A2026-10-1'), 9 + 1, 'stops at the first hit, then reads its own report back')
})

test('report: an identical second POST is answered replayed, and the readback digest matches', async () => {
  const report = buildResearchReport(researchInput())
  const { result } = await withStandIn(async (_s, c) => {
    const first = await deliver(c, report)
    const second = await deliver(c, report)
    const back = await c.getReport(report.run_id)
    return { first, second, back }
  })
  assert.equal(result.first.replayed, false)
  assert.equal(result.second.replayed, true)
  assert.equal(result.back?.payload_sha256, report.payload_sha256)
})

test('report: a 409 is read back, never retried blindly, and fails the attempt with report_conflict', async () => {
  const fixed = () => new Date('2026-10-19T05:12:00Z')
  const { result, s } = await withStandIn(async (s, c) => {
    s.reports.set('aeo:2026-10-19:directive', { payload_sha256: 'f'.repeat(64), mode: 'synthetic', accepted_at: 'x', report: {} })
    return runDirective(c, { mode: 'synthetic', revision: 'abc', attemptId: 'a:2', now: fixed })
  })
  assert.equal(result.status, 'failed')
  assert.equal(result.error_code, 'report_conflict')
  assert.equal(s.count('POST', '/api/growth/engines/aeo/reports'), 1, 'one POST, no retry')
  const posted = s.seen.findIndex(x => x.method === 'POST' && x.path.endsWith('/reports'))
  assert.ok(s.seen.slice(posted + 1).some(x => x.method === 'GET' && x.path.endsWith('/reports/aeo%3A2026-10-19%3Adirective')), 'read back after the conflict')
  assert.deepEqual((s.attempts.get('a:2') ?? []).map(a => [a.status, a.error_code]), [['started', null], ['failed', 'report_conflict']])
})

test('a 401 surfaces as a failed attempt with a lower_snake code, and the token is never logged', async () => {
  const fixed = () => new Date('2026-10-19T05:12:00Z')
  const { result, s, logs } = await withStandIn(async (s, c) => {
    s.overrides.set('reports', { status: 401, body: { error: 'unauthorized' } })
    return runDirective(c, { mode: 'synthetic', revision: 'abc', attemptId: 'a:3', now: fixed })
  })
  assert.equal(result.status, 'failed')
  assert.equal(result.error_code, 'unauthorized')
  assert.deepEqual((s.attempts.get('a:3') ?? []).map(a => [a.status, a.error_code, a.phase]), [['started', null, 'start'], ['failed', 'unauthorized', 'report']])
  assert.match(logs, /"code":"unauthorized"|"error_code":"unauthorized"/)

  const wrong = await withStandIn((_s, c) => runDirective(c, { mode: 'synthetic', revision: 'abc', attemptId: 'a:4', now: fixed }), 'gen1_the-wrong-token')
  assert.equal(wrong.result.status, 'failed')
  assert.equal(wrong.result.error_code, 'unauthorized')
  assert.ok(!wrong.logs.includes('gen1_the-wrong-token'))
})

test('client: no redirect is followed, and plain http is refused except on loopback', async () => {
  const { result, s } = await withStandIn(async (s, c) => {
    s.overrides.set('directive', { status: 302, body: {}, headers: { location: `${s.base}/elsewhere` } })
    return c.getDirective().then(() => 'followed', (e: ProtocolError) => e.code)
  })
  assert.equal(result, 'redirect_refused')
  assert.equal(s.count('GET', '/elsewhere'), 0)
  assert.throws(() => protocolBase('http://controlcenter.example'), (e: ProtocolError) => e.code === 'url_insecure')
  assert.throws(() => protocolBase(''), (e: ProtocolError) => e.code === 'url_missing')
  assert.equal(protocolBase('https://cc.example/'), 'https://cc.example')
  assert.throws(() => new GrowthEngineHttp('https://cc.example', ''), (e: ProtocolError) => e.code === 'token_missing')
})

test('research: started in the plan job, finished in the report job, one attempt id', async () => {
  const ids = { attemptId: 'aeo:2026-10-25:research:9.1', runId: 'aeo:2026-10-25:research', startedAt: '2026-10-25T04:00:10Z' }
  const { result, s } = await withStandIn(async (_s, c) => {
    const start = await startResearch(c, ids)
    const input = researchInput()
    const { runId: _r, ...rest } = input
    const done = await finishResearch(c, ids, rest, () => NOW)
    return { start, done }
  })
  assert.equal(result.start.ok, true)
  assert.equal(result.done.status, 'succeeded')
  assert.deepEqual((s.attempts.get(ids.attemptId) ?? []).map(a => a.status), ['started', 'succeeded'])
  assert.equal(s.reports.get(ids.runId)?.payload_sha256, result.done.report?.payload_sha256)
})

// ---------- the command line ----------

test('cli: missing secrets are named, the exit is non-zero, and no value is printed', async () => {
  const { result, text } = await captureStderr(() => protocolMain(['directive'], { CONTROL_CENTER_URL: 'https://cc.example', AEO_ENGINE_SECRET: 'packet-secret-value' }))
  assert.equal(result, 2)
  assert.match(text, /CONTROL_CENTER_ENGINE_TOKEN/)
  assert.ok(!text.includes('packet-secret-value') && !text.includes('cc.example'))
  const insecure = await captureStderr(() => protocolMain(['directive'], { CONTROL_CENTER_URL: 'http://cc.example', CONTROL_CENTER_ENGINE_TOKEN: TOKEN }))
  assert.equal(insecure.result, 2)
  assert.match(insecure.text, /url_insecure/)
  assert.ok(!insecure.text.includes(TOKEN))
})

test('end to end: an offline research run leaves a sealed summary the report job turns into one report', async () => {
  const dir = join(ROOT, 'out', 'protocol-test')
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const env = { ...process.env, XAI_API_KEY: '', AEO_MAX_USD_PER_RUN: '', AEO_ENGINE_SECRET: 'synthetic-engine-secret', GITHUB_RUN_ID: '777' }
  const tsx = join(ROOT, 'node_modules', '.bin', 'tsx')
  const r = spawnSync(tsx, ['src/index.ts', '--offline', '--dry', '--subject', 'all', '--week', '2026-09-07', '--out', 'out/protocol-test/packets.json', '--summary-out', 'out/protocol-test/summaries/aeo-summary-all.json'], { cwd: ROOT, encoding: 'utf8', env })
  assert.equal(r.status, 0, r.stderr)
  const sealedText = readFileSync(join(dir, 'summaries', 'aeo-summary-all.json'), 'utf8')
  assert.ok(!sealedText.includes('sample-media') && !sealedText.includes('ctrl'), 'nothing readable in the artifact')
  const opened = unseal(sealedText, 'synthetic-engine-secret', '777') as RunSummary
  const bySlug = Object.fromEntries(opened.subjects.map(x => [x.slug, x]))
  assert.equal(bySlug.ctrl.cited_first, 2)
  // The details travel in the sealed summary as counts; the fixtures predate
  // them, so "searched" is read from whether an answer cited a source.
  assert.equal(typeof bySlug.ctrl.cited_any, 'number')
  assert.ok((bySlug.ctrl.cited_any ?? 0) >= (bySlug.ctrl.cited_first ?? 0))
  assert.deepEqual(Object.keys(bySlug.ctrl.engines ?? {}).sort(), ['chatgpt', 'claude', 'perplexity'])
  // 24 questions on 3 assistants, less the one fixture that answers with a 429.
  assert.equal(Object.values(bySlug.ctrl.engines ?? {}).reduce((n, e) => n + e.probes, 0), 71)
  assert.equal(opened.search_requests, 0, 'the offline twin reports no search usage')
  assert.equal(bySlug['sample-studio'].kind, 'aspiration')
  assert.equal(opened.subjects.length, 3)

  const s = new StandIn(TOKEN)
  await s.start()
  try {
    const { result, text } = await captureStderr(() => protocolMain([
      'research-report', '--mode', 'synthetic', '--attempt-id', 'aeo:2026-09-13:research:777.1', '--run-id', 'aeo:2026-09-13:research', '--started-at', '2026-09-13T04:00:00Z',
      '--summaries', join(dir, 'summaries'), '--subjects', '["ctrl","sample-media","sample-studio"]', '--scope', 'all', '--total-cap-usd', '25',
    ], { CONTROL_CENTER_URL: s.base, CONTROL_CENTER_ENGINE_TOKEN: TOKEN, AEO_ENGINE_SECRET: 'synthetic-engine-secret', GITHUB_RUN_ID: '777', GITHUB_SHA: 'deadbeef' }))
    assert.equal(result, 0, text)
    assert.ok(!text.includes(TOKEN))
    const stored = s.reports.get('aeo:2026-09-13:research')
    assert.ok(stored)
    const report = stored.report as unknown as EngineReport
    assert.deepEqual(schemaErrors(SCHEMA, report), [])
    assert.equal(report.mode, 'synthetic')
    assert.equal(report.source.revision, 'deadbeef')
    assert.equal(report.objectives[0].availability, 'measured')
    assert.equal(report.objectives[0].value, 2 + (bySlug['sample-media'].cited_first ?? 0))
    assert.ok(!JSON.stringify(report).includes('sample-media') && !JSON.stringify(report).includes('sample-studio'))
    assert.deepEqual((s.attempts.get('aeo:2026-09-13:research:777.1') ?? []).map(a => a.status), ['succeeded'])
    // The diagnosis, end to end: the venture's top win kit is the one proposal,
    // prepared behind strategy; the prospect and the aspiration carry none.
    assert.equal(bySlug.ctrl.kit_candidate?.query_id, 'b352032b-3bee-4b1e-8b22-d838679921b0')
    assert.equal(bySlug.ctrl.gap_classes?.retrieved_not_cited, 1)
    assert.equal(bySlug['sample-media'].kit_candidate, undefined)
    assert.equal(bySlug['sample-studio'].kit_candidate, undefined)
    assert.deepEqual(report.proposals.map(p => [p.proposal_id, p.kind, p.wall]), [['aeo:kit:ctrl:b352032b', 'prepared', 'strategy']])
    assert.match(report.proposals[0].exact_payload ?? '', /^Win kit kit:ctrl:b352032b \(v1\)\nProduct: ctrl\nQuestion: What is a personal AI writing style\?/)
    assert.ok(!text.includes('personal AI writing style') && !text.includes('ctrl.mindmake.co/answers'), 'the kit never reaches a log line')

    // The wrong run cannot open the summaries: every subject reads as failed.
    const other = await captureStderr(() => protocolMain([
      'research-report', '--mode', 'synthetic', '--attempt-id', 'x:1', '--run-id', 'aeo:2026-09-14:research', '--started-at', '2026-09-14T04:00:00Z',
      '--summaries', join(dir, 'summaries'), '--subjects', '["ctrl"]', '--scope', 'all', '--total-cap-usd', '25',
    ], { CONTROL_CENTER_URL: s.base, CONTROL_CENTER_ENGINE_TOKEN: TOKEN, AEO_ENGINE_SECRET: 'synthetic-engine-secret', GITHUB_RUN_ID: '778' }))
    assert.equal(other.result, 1)
    assert.match(other.text, /"unreadable":1/)
    assert.equal(s.reports.get('aeo:2026-09-14:research')?.report.status, 'degraded')
  } finally {
    await s.close()
  }
})

test('buildRunSummary: a run that failed before any subject says so', () => {
  const s = buildRunSummary({ subjectArg: 'all', weekStart: '2026-10-19', now: NOW, engines: [], capUsd: 25, spentUsd: 0, maxProbeUsd: 0.04, results: [], failures: [], errorCode: 'run_failed' })
  assert.equal(s.error_code, 'run_failed')
  assert.deepEqual(s.subjects, [])
})

// ---------- the cost wall, statically ----------

test('cost wall: the protocol code never imports the pipeline or a paid client', () => {
  // Every protocol file, read from the directory so a new one is scanned too, and the protocol client.
  const files = [...readdirSync(join(ROOT, 'src/protocol')).filter(f => f.endsWith('.ts')).map(f => `src/protocol/${f}`), 'src/clients/growthEngine.ts']
  for (const f of ['src/protocol/cli.ts', 'src/protocol/loop.ts', 'src/protocol/reports.ts', 'src/protocol/measure.ts', 'src/protocol/state.ts']) assert.ok(files.includes(f), `${f} is scanned`)
  for (const f of files) {
    const src = readFileSync(join(ROOT, f), 'utf8')
    for (const banned of ['pipeline/', 'anthropic', 'openai', 'perplexity', 'xai', 'controlCenter.js', 'claudeCode', 'gemini']) {
      assert.ok(!new RegExp(`from '[^']*${banned}`).test(src), `${f} imports ${banned}`)
    }
  }
  // The lanes the research run pays for (or spends a subscription on) are
  // never reachable from the daily directive's code, not even through a lib.
  const imports = (f: string) => [...readFileSync(join(ROOT, f), 'utf8').matchAll(/from '([^']+)'/g)].map(m => m[1])
  for (const f of files) for (const i of imports(f)) assert.ok(!/claudeCode|gemini|anthropic|openai/.test(i), `${f} imports ${i}`)
  assert.ok(existsSync(join(ROOT, '.github/workflows/cc-growth-directive.yml')))
  assert.ok(readdirSync(join(ROOT, 'src/protocol')).length >= 4)
})
