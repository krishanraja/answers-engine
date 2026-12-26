/** Stage 46 (src/pipeline/46-noticed.ts): a page that answers a kit's question and that nobody declared. Synthetic pages, no network. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AuditPage } from '../src/pipeline/15-site.js'
import { matchPages } from '../src/pipeline/45-pages.js'
import { NOTICED_MAX, noticePages, type NoticedInput } from '../src/pipeline/46-noticed.js'
import { suggestedPath } from '../src/pipeline/62-kits.js'

const QUESTION = 'How should a synthetic bakery price sourdough loaves?'
const KIT = { query_id: 'c1000000-0000-4000-8000-000000000001', question: QUESTION }
const HOST = 'https://ours.example'
// The week of the research run on Sunday 20 December 2026.
const PRIOR = '2026-12-14'

const page = (over: Partial<AuditPage> = {}): AuditPage => ({
  url: `${HOST}/notes/one`, status: 200, title: null, h1: null, h1_count: 1, h2_count: 3, words: 600, has_answer_first: true, noindex: false,
  canonical_self: true, date_published: null, date_modified: null, client_rendered: false, ...over,
})
const run = (pages: AuditPage[], over: Partial<NoticedInput> = {}) => noticePages({ kits: [KIT], pages, matches: matchPages([{ query_id: KIT.query_id, query: QUESTION }], pages), tracked: new Set(), priorWeek: PRIOR, ...over })

test('noticed by address: the kit\'s own suggested path, live and open to search', () => {
  const url = `${HOST}${suggestedPath(QUESTION)}`
  assert.deepEqual(run([page({ url })]), [{ query_id: KIT.query_id, url, how: 'address' }])
  assert.equal(run([page({ url: `${url}/` })]).length, 1, 'a trailing slash is the same page')
  assert.equal(run([page({ url, date_published: '2026-12-22' })]).length, 1)
  for (const [why, p] of [
    ['a page not there', page({ url, status: 404 })],
    ['a page closed to search', page({ url, noindex: true })],
    ['a page the last research run already had', page({ url, date_published: '2026-12-01' })],
  ] as const) assert.deepEqual(run([p]), [], why)
})

test('noticed by title: only a strong match that says it was published since the last research run', () => {
  const named = { title: 'How a synthetic bakery should price sourdough loaves', h1: 'How should a synthetic bakery price sourdough loaves?' }
  const fresh = page({ ...named, date_published: '2026-12-23T09:00:00Z' })
  assert.deepEqual(run([fresh]), [{ query_id: KIT.query_id, url: fresh.url, how: 'title' }])
  assert.deepEqual(run([page(named)]), [], 'no date: nothing says it is new')
  assert.deepEqual(run([page({ ...named, date_modified: '2026-12-23' })]), [], 'a changed date is not a published one')
  assert.deepEqual(run([page({ ...named, date_published: '2026-12-10' })]), [], 'there before the last run')
  assert.deepEqual(run([page({ title: 'Bakery loaves', h1: 'Loaves', date_published: '2026-12-23' })]), [], 'a weak match')
  assert.deepEqual(run([fresh], { priorWeek: null }), [], 'no last run served: nothing says it is new')
})

test('a declared or in-flight question is left to that route, and a venture with no kit, as a held one, has nothing noticed', () => {
  const p = page({ url: `${HOST}${suggestedPath(QUESTION)}` })
  assert.deepEqual(run([p], { tracked: new Set([KIT.query_id]) }), [])
  assert.deepEqual(run([p], { kits: [] }), [])
  const kits = Array.from({ length: NOTICED_MAX + 3 }, (_, n) => ({ query_id: `q${n}`, question: QUESTION }))
  assert.equal(run([p], { kits }).length, NOTICED_MAX)
})
