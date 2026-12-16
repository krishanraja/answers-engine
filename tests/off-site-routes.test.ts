/**
 * Off-site routes (Ruling, Krish, 2026-12-15): per lost question, the
 * third-party pages cited highest, with the route to each and why, prepared up
 * to the send. No contact is found and nothing is drafted. Synthetic only.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { offSiteRoute, offSiteWhy, OFF_SITE_ROUTES, OFF_SITE_WHY_MAX, withRoute, type Kit } from '../src/schema/kit.js'
import { offSiteFrom, renderKit } from '../src/pipeline/62-kits.js'
import { annotateOffSite } from '../src/pipeline/48-cited-pages.js'
import { SOURCE_TYPES } from '../src/lib/sourceType.js'

test('the route table: listicle to inclusion, directory and review to a listing, news and reference to a guest piece, forum to an answer, the rest none', () => {
  const r = (source_type: string, extra: Record<string, unknown> = {}) => offSiteRoute({ source_type, ...extra } as never)
  assert.equal(r('listicle'), 'comparison_inclusion')
  assert.equal(r('directory'), 'listing')
  assert.equal(r('review'), 'listing')
  assert.equal(r('news'), 'guest_piece')
  assert.equal(r('reference'), 'guest_piece')
  assert.equal(r('news', { mention: 'name', mention_ok: false }), 'correction')
  assert.equal(r('forum'), 'answer_thread')
  assert.equal(r('listicle', { mention: 'link', mention_ok: true }), 'none', 'already links to us')
  assert.equal(r('vendor'), 'none')
  assert.equal(r('vendor', { mention_ok: false }), 'none', 'a competitor\'s page is never a place to be')
  assert.equal(r('video'), 'none')
  assert.equal(r('unknown'), 'none')
  for (const t of SOURCE_TYPES) assert.ok((OFF_SITE_ROUTES as readonly string[]).includes(r(t)))
})

test('why is one deterministic line, at most 200 characters, with no em dash', () => {
  const o = { host: 'list.example.com', source_type: 'listicle' as const, engines: ['chatgpt', 'perplexity'] }
  assert.equal(offSiteWhy(o, 'comparison_inclusion'), 'listicle page cited by chatgpt, perplexity; a ranked list or comparison: ask to be included')
  assert.equal(offSiteWhy(o, 'comparison_inclusion'), offSiteWhy(o, 'comparison_inclusion'))
  const long = offSiteWhy({ ...o, engines: Array.from({ length: 60 }, (_, i) => `engine${i}`) }, 'listing')
  assert.ok(long.length <= OFF_SITE_WHY_MAX && !/\u2014/.test(long))
})

test('a kit\'s off-site place carries the page cited highest on that host, and its route', () => {
  const ev = [
    { engine: 'chatgpt', citations: ['https://best.example.com/top-10-tools', 'https://best.example.com/another-best-list'], retrieved: [], fan_out: [] },
    { engine: 'perplexity', citations: ['https://ours.example/answers/x', 'https://forum.example.org/t/1', 'https://best.example.com/another-best-list'], retrieved: [], fan_out: [] },
  ]
  const places = offSiteFrom(ev as never, ['ours.example'])
  assert.deepEqual(places.map(p => [p.host, p.url, p.route]), [
    ['best.example.com', 'https://best.example.com/top-10-tools', 'comparison_inclusion'],
    ['forum.example.org', 'https://forum.example.org/t/1', 'answer_thread'],
  ])
})

test('the cited-pages sheet moves the route: a link needs nothing, a forbidden phrase asks for a correction', () => {
  const kit = { query_id: 'q1', question: 'Synthetic question?', off_site: [withRoute({ host: 'list.example.com', source_type: 'listicle', engines: ['chatgpt'], url: 'https://list.example.com/best' }), withRoute({ host: 'news.example.com', source_type: 'news', engines: ['claude'], url: 'https://news.example.com/a' })] } as unknown as Kit
  const rows = [
    { url: 'https://list.example.com/best', host: 'list.example.com', mention: 'link', mention_ok: true },
    { url: 'https://news.example.com/a', host: 'news.example.com', mention: 'name', mention_ok: false },
  ]
  const sheet = { rows, questionsOf: new Map(rows.map(r => [r.url, new Set(['synthetic question'])])) }
  const [k] = annotateOffSite([kit], sheet as never, new Map([['q1', 'synthetic question']]))
  assert.deepEqual(k.off_site.map(o => [o.route, o.mention, o.mention_ok]), [['none', 'link', true], ['correction', 'name', false]])
  assert.match(k.off_site[1].why ?? '', /correction/)
})

test('the kit as Krish reads it names each route and its page', () => {
  const kit = {
    kit_id: 'kit:ctrl:c1000000', v: 1, product_slug: 'ctrl', query_id: 'c1000000-0000-4000-8000-000000000001', question: 'Synthetic question?', gap_class: 'not_retrieved', priority: 50, owned_by_platform: false,
    target: { kind: 'new_page', url: null, host: 'ours.example', suggested_path: '/answers/synthetic-question' }, title: 'Synthetic question?', capsule: { rules: [], must_cover: null }, h2s: [], beat: [], site_fixes: [],
    off_site: [withRoute({ host: 'forum.example.org', source_type: 'forum', engines: ['chatgpt'], url: 'https://forum.example.org/t/1' })],
    verify: { engines: ['chatgpt'], samples: 3, success: 's', recheck: 'next research run', baseline: 'not_retrieved' }, evidence: [],
  } as unknown as Kit
  assert.match(renderKit(kit), /forum\.example\.org \(forum\), cited by chatgpt\. Route: answer_thread, page https:\/\/forum\.example\.org\/t\/1 \(forum page cited by chatgpt; a discussion thread: answer the question in it, in the open\)/)
})
