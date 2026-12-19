/**
 * The daily close-question check (Ruling, Krish, 2026-12-15): which questions
 * it asks, which engines and how many times each inside 0.50 USD, and the
 * offline run end to end. Synthetic fixtures only.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { EngineClient } from '../src/clients/types.js'
import { DAILY_CLOSE_MAX_USD, PRICE_USD_PER_CALL } from '../src/config/run.js'
import { parseArgs } from '../src/index.js'
import { Ledger } from '../src/lib/cost.js'
import { unseal } from '../src/lib/seal.js'
import { CLOSE_STALE_DAYS, closeEmptyReason, closeEngines, closeQuestionIds, closeQuotas, closeRank, QuotaEngine } from '../src/pipeline/close.js'
import type { RunSummary } from '../src/protocol/measure.js'

const ROOT = join(import.meta.dirname, '..')
const TSX = join(ROOT, 'node_modules', '.bin', 'tsx')

const id = (n: number) => `c1000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const q = (n: number, extra: Record<string, unknown> = {}, demand = 50) => ({ query_id: id(n), query: `Synthetic question ${n}?`, demand_score: demand, status: 'watch', trend: 'flat', ...extra })

test('a question is close when its last panel was contested or cited, or its gap class is cited_not_first or retrieved_not_cited', () => {
  assert.equal(closeRank(q(1, { panel: { state: 'contested' } }) as never), 0)
  assert.equal(closeRank(q(1, { panel: { state: 'cited' } }) as never), 1)
  assert.equal(closeRank(q(1, { diagnosis: { gap_class: 'cited_not_first' } }) as never), 2)
  assert.equal(closeRank(q(1, { diagnosis: { gap_class: 'retrieved_not_cited' } }) as never), 2)
  for (const extra of [{ panel: { state: 'won' } }, { panel: { state: 'absent' } }, { diagnosis: { gap_class: 'not_retrieved' } }, {}, { panel: null }]) {
    assert.equal(closeRank(q(1, extra) as never), null)
  }
})

test('the day\'s questions: closest first, then demand, each once, never an aspiration\'s, at most ten', () => {
  const subjects = [
    { slug: 'ctrl', kind: 'venture', prior: { queries: [q(1, { panel: { state: 'cited' } }, 90), q(2, { panel: { state: 'contested' } }, 10), q(3, { panel: { state: 'won' } }), q(4, { diagnosis: { gap_class: 'cited_not_first' } }, 99)] } },
    { slug: 'aspire', kind: 'aspiration', prior: { queries: [q(5, { panel: { state: 'contested' } }, 100)] } },
    { slug: 'pros', kind: 'prospect', prior: { queries: [q(2, { panel: { state: 'contested' } }, 10), q(6, { panel: { state: 'contested' } }, 70)] } },
  ]
  assert.deepEqual(closeQuestionIds(subjects as never), [id(6), id(2), id(1), id(4)])
  const many = [{ slug: 'v', kind: 'venture', prior: { queries: Array.from({ length: 14 }, (_, i) => q(i + 10, { panel: { state: 'contested' } })) } }]
  assert.equal(closeQuestionIds(many as never).length, 10)
  assert.deepEqual(closeQuestionIds(null), [])
})

const fake = (engine: string, costKind?: string): EngineClient => ({ engine, model: 'm', ...(costKind ? { costKind } : {}), ask: async () => ({ text: '', citations: [] }) }) as unknown as EngineClient

test('cheapest first inside 0.50: the subscription lane and Perplexity on every question, ChatGPT on what is left', () => {
  const code = fake('claude', 'claude_code')
  const pplx = fake('perplexity')
  const gpt = fake('chatgpt')
  const price = (e: EngineClient) => (e === code ? 0 : PRICE_USD_PER_CALL[(e.costKind ?? e.engine) as keyof typeof PRICE_USD_PER_CALL])
  const quotas = closeQuotas([gpt, pplx, code], 10, DAILY_CLOSE_MAX_USD, price)
  assert.deepEqual([...quotas.entries()].map(([e, n]) => [e.engine, n]), [['claude', 10], ['perplexity', 10], ['chatgpt', 4]])
  const spend = [...quotas.entries()].reduce((s, [e, n]) => s + price(e) * n, 0)
  assert.ok(spend <= DAILY_CLOSE_MAX_USD + 1e-9, `planned ${spend}`)
  // Never the Claude API lane, Grok or Gemini; ChatGPT wrapped to its quota.
  const ledger = new Ledger(DAILY_CLOSE_MAX_USD)
  const picked = closeEngines([fake('claude'), fake('grok'), fake('gemini'), gpt, pplx, code], 10, ledger)
  assert.deepEqual(picked.map(e => e.engine), ['claude', 'perplexity', 'chatgpt'])
  assert.ok(picked[2] instanceof QuotaEngine && (picked[2] as QuotaEngine).quota === 4)
})

test('a quota engine is exhausted after its quota, so the probe stage skips it uncharged', async () => {
  const e = new QuotaEngine(fake('chatgpt'), 2)
  assert.equal(e.exhausted, false)
  await e.ask('a'); await e.ask('b')
  assert.equal(e.exhausted, true)
})

test('--mode close never takes a cap above 0.50 and is never a rehearsal', () => {
  assert.equal(parseArgs(['--mode', 'close']).capUsd, 0.5)
  assert.equal(parseArgs(['--mode', 'close', '--cap-usd', '20']).capUsd, 0.5)
  assert.equal(parseArgs(['--mode', 'close', '--cap-usd', '0.2']).capUsd, 0.2)
  assert.throws(() => parseArgs(['--mode', 'close', '--rehearse']))
})

test('end to end, offline: close questions re-asked inside 0.50, a sealed verify summary, nothing on a re-run, no question in a log', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aeo-close-'))
  try {
    cpSync(join(ROOT, 'tests', 'fixtures'), join(dir, 'fx'), { recursive: true })
    const ctxFile = join(dir, 'fx', 'context.all.json')
    const ctx = JSON.parse(readFileSync(ctxFile, 'utf8')) as { subjects: Array<{ slug: string; prior?: { queries: Array<Record<string, unknown>> } }> }
    const ctrl = ctx.subjects.find(s => s.slug === 'ctrl')
    assert.ok(ctrl?.prior && ctrl.prior.queries.length >= 2)
    ctrl.prior.queries[0].panel = { state: 'contested', first_seen: null, last_asked: '2026-11-30', won_at: null, lost_at: null, streak: 1 }
    ctrl.prior.queries[1].diagnosis = { gap_class: 'cited_not_first' }
    writeFileSync(ctxFile, JSON.stringify(ctx))
    const env = { ...process.env, XAI_API_KEY: '', GEMINI_API_KEY: '', AEO_ENGINE_SECRET: 'synthetic-engine-secret', GITHUB_RUN_ID: '902', GITHUB_RUN_ATTEMPT: '1' }
    const args = ['src/index.ts', '--offline', '--fixtures', join(dir, 'fx'), '--mode', 'close', '--dry', '--out', join(dir, 'close.json'), '--summary-out', join(dir, 'summary.json')]
    const rerun = spawnSync(TSX, args, { cwd: ROOT, encoding: 'utf8', env: { ...env, GITHUB_RUN_ATTEMPT: '2' } })
    assert.equal(rerun.status, 1)
    assert.match(rerun.stderr, /"event":"close_refused","reason":"rerun_attempt"/)
    const r = spawnSync(TSX, args, { cwd: ROOT, encoding: 'utf8', env })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stderr, /"event":"close_start","date":"\d{4}-\d{2}-\d{2}","questions":2,"selected":3,"engines":\["perplexity","chatgpt"\],"cap_usd":0.5/)
    const done = JSON.parse(r.stderr.split('\n').find(l => l.includes('"event":"close_done"')) ?? '{}') as { ledger_usd: number; subjects: number }
    assert.equal(done.subjects, 1)
    assert.ok(done.ledger_usd > 0 && done.ledger_usd <= 0.5)
    for (const qq of ctrl.prior.queries) {
      assert.ok(!r.stderr.includes(String(qq.query_id)) && !r.stderr.includes(String(qq.query)), 'no query id or question in a log line')
    }
    assert.ok(!r.stderr.includes('site_audit') && !r.stderr.includes('digest'), 'no site or model work')
    const opened = unseal(readFileSync(join(dir, 'summary.json'), 'utf8'), 'synthetic-engine-secret', '902') as RunSummary
    assert.equal(opened.kind, 'verify', 'a close check is reported as a verify run: never counted in the share')
    assert.equal(opened.subjects[0].verify?.asked, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the close workflow: daily off the hour, on unless AEO_CLOSE_CHECK is off, the research run\'s concurrency group, no Anthropic API key', () => {
  const wf = readFileSync(join(ROOT, '.github', 'workflows', 'aeo-close-daily.yml'), 'utf8')
  assert.match(wf, /cron: '23 13 \* \* \*'/)
  assert.match(wf, /if: \$\{\{ vars\.AEO_CLOSE_CHECK != 'off' \}\}/)
  assert.match(wf, /concurrency:\n {2}group: aeo-weekly\n/)
  assert.match(wf, /--mode close --cap-usd 0\.50/)
  assert.doesNotMatch(wf, /ANTHROPIC_API_KEY|XAI_API_KEY/)
  assert.doesNotMatch(readFileSync(join(ROOT, '.github', 'workflows', 'cc-growth-directive.yml'), 'utf8'), /--mode close/)
})

// Found 2026-12-19: every daily check from 2026-12-16 asked nothing and passed
// green while no research run had reached Control Center since 2026-11-08.
test('a day with no close question fails when no venture holds research or the newest is stale, and is quiet otherwise', () => {
  const v = (week_start: string | null, kind = 'venture') => ({ kind, prior: week_start === null ? null : { week_start, watch_list: [], queries: [], recommendations: [] } }) as never
  assert.deepEqual(closeEmptyReason([], '2026-12-19'), { reason: 'no_research', newest: null, age_days: null })
  assert.deepEqual(closeEmptyReason([v(null), v('2026-12-07', 'aspiration')], '2026-12-19'), { reason: 'no_research', newest: null, age_days: null })
  assert.deepEqual(closeEmptyReason([v('2026-11-02'), v('2026-10-19')], '2026-12-19'), { reason: 'stale_research', newest: '2026-11-02', age_days: 47 })
  assert.equal(closeEmptyReason([v('2026-11-02'), v('2026-12-07')], '2026-12-19'), null)
  assert.equal(CLOSE_STALE_DAYS, 28)
  assert.equal(closeEmptyReason([v('2026-11-21')], '2026-12-19'), null, '28 days is still fresh')
  assert.equal(closeEmptyReason([v('2026-11-20')], '2026-12-19')?.reason, 'stale_research')
})

test('end to end, offline: stale research and no close question exits 1 and says why, never a green day', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aeo-close-stale-'))
  try {
    cpSync(join(ROOT, 'tests', 'fixtures'), join(dir, 'fx'), { recursive: true })
    const env = { ...process.env, XAI_API_KEY: '', GEMINI_API_KEY: '', AEO_ENGINE_SECRET: 'synthetic-engine-secret', GITHUB_RUN_ID: '903', GITHUB_RUN_ATTEMPT: '1' }
    const r = spawnSync(TSX, ['src/index.ts', '--offline', '--fixtures', join(dir, 'fx'), '--mode', 'close', '--dry', '--out', join(dir, 'close.json')], { cwd: ROOT, encoding: 'utf8', env })
    assert.match(r.stderr, /"event":"close_start","date":"\d{4}-\d{2}-\d{2}","questions":0,/)
    assert.match(r.stderr, /"event":"close_empty","reason":"stale_research","newest":"\d{4}-\d{2}-\d{2}"/)
    assert.equal(r.status, 1, r.stderr)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
