/**
 * The Exa retrieval check (src/protocol/exaCheck.ts). Control Center holds
 * the Exa key and runs the search through the research desk's `search` kind;
 * this engine decides what to look up, never sends more than 20 a UTC day,
 * holds until Control Center offers `search`, and keeps unknown apart from
 * not retrieved.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EXA_CHECK_MAX_PER_DAY, EXA_CHECK_MAX_USD_PER_DAY, EXA_USD_PER_SEARCH, judge, offeredSearchPerDay, planExaChecks, resultUrls, runExaChecks, type ExaDesk } from '../src/protocol/exaCheck.js'
import type { ResearchRequest, ResearchRow } from '../src/protocol/indexCheck.js'
import type { AnswerRequest } from '../src/schema/report.js'

const NOW = new Date('2026-12-08T09:37:00Z')

const req = (over: Partial<AnswerRequest> = {}): AnswerRequest => ({
  request_id: '00000000-0000-4000-8000-000000000001', engine_id: 'growth-mindmake', product_slug: 'mindmake', subject_slug: 'mindmake',
  questions: ['how should a media company plan for AI agents?'], requested_at: '2026-12-01T00:00:00Z', ...over,
})

type Answer = { status: string; evidence?: unknown }

class Desk implements ExaDesk {
  posted: ResearchRequest[] = []
  constructor(public caps: unknown, public rows: ResearchRow[] = [], public answer: (r: ResearchRequest) => Answer = () => ({ status: 'answered', evidence: [] })) {}
  async getCapabilities() { return this.caps }
  async listResearch() { return this.rows }
  async postResearch(reqs: ResearchRequest[]) {
    this.posted.push(...reqs)
    return reqs.map(r => ({ request_id: r.request_id, kind: r.kind, ...this.answer(r) }))
  }
}
const offered = (perDay = 20) => ({ research: { kinds: ['index_check', 'search'], per_day: { index_check: 10, search: perDay } } })
const results = (...urls: string[]) => urls.map(url => ({ title: 't', url, snippet: 's', published: null }))

test('the daily cap is 20 searches and $0.05 at $0.0025 a search', () => {
  assert.equal(EXA_USD_PER_SEARCH, 0.0025)
  assert.equal(EXA_CHECK_MAX_USD_PER_DAY, 0.05)
  assert.equal(EXA_CHECK_MAX_PER_DAY, 20)
})

test('it holds while Control Center offers this engine index_check only, as today', async () => {
  assert.equal(offeredSearchPerDay({ research: { kinds: ['index_check'], per_day: { index_check: 10 } } }), null)
  const desk = new Desk({ research: { kinds: ['index_check'], per_day: { index_check: 10 } } })
  const out = await runExaChecks(desk, [req({ shipped: [{ question: 'how should a media company plan for AI agents?', url: 'https://mindmake.co/agents', shipped_at: '2026-12-05T00:00:00Z' }] })], NOW)
  assert.equal(out.status, 'held')
  assert.equal(desk.posted.length, 0)
})

test('the plan asks shipped pages first, newest first, then targets, with the question alone as the query', () => {
  const plan = planExaChecks([req({
    shipped: [
      { question: 'older shipped question here?', url: 'https://mindmake.co/old', shipped_at: '2026-11-20T00:00:00Z' },
      { question: 'newer shipped question here?', url: 'https://mindmake.co/new', shipped_at: '2026-12-04T00:00:00Z' },
      { query_id: '11111111-1111-4111-8111-111111111111', url: 'https://mindmake.co/no-question', shipped_at: null },
    ],
    target_urls: [
      { question: 'a target question for the page?', url: 'https://mindmake.co/target' },
      { question: 'newer shipped question here?', url: 'https://mindmake.co/new' },
      { question: 'not an https page question?', url: 'http://mindmake.co/plain' },
    ],
  })], NOW)
  assert.deepEqual(plan.map(p => [p.source, p.page, p.request.query]), [
    ['shipped', 'https://mindmake.co/new', 'newer shipped question here?'],
    ['shipped', 'https://mindmake.co/old', 'older shipped question here?'],
    ['target', 'https://mindmake.co/target', 'a target question for the page?'],
  ])
  assert.ok(plan.every(p => p.request.kind === 'search' && p.request.subject_ref === null))
  assert.ok(plan.every(p => /^aeo:exa:2026-12-08:[0-9a-f]{16}$/.test(p.request.request_id)))
  assert.ok(plan.every(p => !p.request.query.includes('https://')))
})

test('the request id is fixed per day and page, so a retry replays and the next day asks again', () => {
  const r = [req({ target_urls: [{ question: 'a target question for the page?', url: 'https://mindmake.co/target' }] })]
  assert.equal(planExaChecks(r, NOW)[0].request.request_id, planExaChecks(r, new Date('2026-12-08T23:00:00Z'))[0].request.request_id)
  assert.notEqual(planExaChecks(r, NOW)[0].request.request_id, planExaChecks(r, new Date('2026-12-09T00:01:00Z'))[0].request.request_id)
})

test('judging: our exact page, another page on our site, or neither; www and a trailing slash do not matter, a subdomain is another site', () => {
  assert.equal(judge('https://mindmake.co/agents', ['https://other.com/x', 'https://www.mindmake.co/agents/']), 'page')
  assert.equal(judge('https://mindmake.co/agents', ['https://mindmake.co/about']), 'site_only')
  assert.equal(judge('https://mindmake.co/agents', ['https://blog.mindmake.co/agents', 'https://other.com/agents']), 'not_retrieved')
  assert.equal(judge('https://mindmake.co/agents', ['a', 'b', 'c', 'd', 'e', 'https://mindmake.co/agents']), 'not_retrieved')
})

test('counts each answer, and a missing result list is unknown, never not retrieved', async () => {
  const pages = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']
  const shipped = pages.map((p, i) => ({ question: `buyer question number ${p}?`, url: `https://mindmake.co/${p}`, shipped_at: `2026-12-0${i + 1}T00:00:00Z` }))
  const desk = new Desk(offered(), [], r => {
    if (r.query.includes('p1')) return { status: 'answered', evidence: results('https://mindmake.co/p1') }
    if (r.query.includes('p2')) return { status: 'answered', evidence: results('https://mindmake.co/other') }
    if (r.query.includes('p3')) return { status: 'answered', evidence: results('https://other.com/x') }
    if (r.query.includes('p4')) return { status: 'answered' }
    if (r.query.includes('p5')) return { status: 'empty' }
    return { status: 'failed' }
  })
  const out = await runExaChecks(desk, [req({ shipped })], NOW)
  assert.equal(out.asked, 6)
  assert.deepEqual([out.page_retrieved, out.site_only, out.not_retrieved, out.unknown, out.failed], [1, 1, 2, 1, 1])
  assert.equal(out.status, 'asked')
  assert.equal(out.usd_estimate, 0.015)
})

test('never more than 20 a day, even when Control Center offers more, and searches already asked today count', async () => {
  const shipped = Array.from({ length: 30 }, (_, i) => ({ question: `buyer question number ${i}?`, url: `https://mindmake.co/p${i}`, shipped_at: null }))
  const many = new Desk(offered(120))
  const a = await runExaChecks(many, [req({ shipped })], NOW)
  assert.equal(many.posted.length, 20)
  assert.equal(a.skipped_cap, 10)
  assert.equal(a.status, 'cap_reached')
  assert.ok(a.usd_estimate <= EXA_CHECK_MAX_USD_PER_DAY)

  const today: ResearchRow[] = Array.from({ length: 15 }, (_, i) => ({ request_id: `aeo:exa:2026-12-08:x${i}`, kind: 'search', status: 'answered', requested_at: '2026-12-08T01:00:00Z' }))
  const yesterday: ResearchRow[] = Array.from({ length: 20 }, (_, i) => ({ request_id: `aeo:exa:2026-12-07:x${i}`, kind: 'search', status: 'answered', requested_at: '2026-12-07T23:00:00Z' }))
  const second = new Desk(offered(), [...today, ...yesterday])
  const b = await runExaChecks(second, [req({ shipped })], NOW)
  assert.equal(b.used_today, 15)
  assert.equal(second.posted.length, 5)
})

test('a fewer cap offered by Control Center wins', async () => {
  const shipped = Array.from({ length: 8 }, (_, i) => ({ question: `buyer question number ${i}?`, url: `https://mindmake.co/p${i}`, shipped_at: null }))
  const desk = new Desk(offered(3))
  await runExaChecks(desk, [req({ shipped })], NOW)
  assert.equal(desk.posted.length, 3)
})

test('when today\'s count cannot be read, nothing is sent: an unknown count is never zero', async () => {
  const desk = new Desk(offered())
  desk.listResearch = async () => { throw new Error('down') }
  const out = await runExaChecks(desk, [req({ target_urls: [{ question: 'a target question for the page?', url: 'https://mindmake.co/t' }] })], NOW)
  assert.equal(out.status, 'held')
  assert.equal(desk.posted.length, 0)
})

test('every request carries a null subject_ref, the only kind of ref the desk takes besides a contact, target or event', () => {
  const plan = planExaChecks([req({ target_urls: [{ question: 'a target question for the page?', url: 'https://mindmake.co/t' }] })], NOW)
  assert.ok(plan.length && plan.every(p => p.request.subject_ref === null))
})

test('with nothing shipped or targeted it asks nothing', async () => {
  const desk = new Desk(offered())
  const out = await runExaChecks(desk, [req()], NOW)
  assert.equal(out.status, 'nothing_to_check')
  assert.equal(desk.posted.length, 0)
})

test('resultUrls reads a search answer\'s list, and no list is null', () => {
  assert.deepEqual(resultUrls({ evidence: results('https://a.com/x', 'https://b.com/y') }), ['https://a.com/x', 'https://b.com/y'])
  assert.equal(resultUrls({ status: 'answered' }), null)
  assert.equal(resultUrls({ results: results('https://a.com/x') }), null, 'Control Center sends evidence, never results')
})
