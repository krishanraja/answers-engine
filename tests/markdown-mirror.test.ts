/**
 * The Markdown copies and /llms.txt (Ruling, Krish, 2026-12-15): what the site
 * reader reads of them, how a copy's words are compared with the page people
 * see, and the kit's gates. No cloaking: a copy passes only when it carries
 * the same words as the visible page. Synthetic hosts and pages only; no network.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LiveSite, PAGE_ACCEPT, type Clock } from '../src/clients/site.js'
import { CAPS } from '../src/config/run.js'
import { llmsTxtUrls, markdownAlternateOf, markdownTextOf, sameWords, visibleTextOf, wordOverlap } from '../src/lib/html.js'
import { auditHost } from '../src/pipeline/15-site.js'
import { LLMS_TXT_FIX, pageFixes } from '../src/pipeline/62-kits.js'

const HOST = 'answers.example.com'
const clock: Clock = { now: () => 0, sleep: async () => {} }

const page = (title: string, body: string, alt: string | null) => `<!doctype html><html><head><title>${title}</title>${alt ? `<link rel="alternate" type="text/markdown" href="${alt}">` : ''}</head><body><h1>${title}</h1><p>${body}</p><h2>Why it matters</h2><p>Synthetic detail sentence number two for the reader.</p></body></html>`
/** The Markdown copy a site would generate mechanically from the same source: same words, same order. */
const mirrorOf = (title: string, body: string) => `# ${title}\n\n${body}\n\n## Why it matters\n\nSynthetic detail sentence number two for the reader.\n`

const A = { title: 'What is a synthetic answer page', body: 'A synthetic answer page answers one buyer question in its first paragraph, plainly and briefly, for any reader.' }

function site(table: Record<string, { status?: number; type?: string; body: string }>, maxPerHost?: number) {
  const seen: Array<{ url: string; accept: string }> = []
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    seen.push({ url, accept: String((init?.headers as Record<string, string>)?.accept ?? '') })
    const row = table[url]
    if (!row) return new Response('not here', { status: 404, headers: { 'content-type': 'text/html' } })
    return new Response(row.body, { status: row.status ?? 200, headers: { 'content-type': row.type ?? 'text/html; charset=utf-8' } })
  }) as typeof fetch
  return { reader: new LiveSite({ fetchImpl, clock, minGapMs: 0, ...(maxPerHost ? { maxPerHost } : {}) }), seen }
}

const base = (): Record<string, { status?: number; type?: string; body: string }> => ({
  [`https://${HOST}/robots.txt`]: { type: 'text/plain', body: `User-agent: *\nAllow: /\nSitemap: https://${HOST}/sitemap.xml\n` },
  [`https://${HOST}/sitemap.xml`]: { type: 'application/xml', body: `<urlset>${['answers/a', 'answers/b', 'answers/c', 'answers/d', 'about'].map(p => `<url><loc>https://${HOST}/${p}</loc></url>`).join('')}</urlset>` },
  [`https://${HOST}/`]: { body: page('Synthetic home', 'A synthetic home page.', null) },
  [`https://${HOST}/llms.txt`]: { type: 'text/plain', body: `# Synthetic\n\n- [A](https://${HOST}/answers/a): its copy https://${HOST}/answers/a.md\n` },
  [`https://${HOST}/answers/a`]: { body: page(A.title, A.body, '/answers/a.md') },
  [`https://${HOST}/answers/a.md`]: { type: 'text/markdown; charset=utf-8', body: mirrorOf(A.title, A.body) },
  [`https://${HOST}/answers/b`]: { body: page('A second synthetic page', 'Words people see on the second synthetic page.', '/answers/b.md') },
  [`https://${HOST}/answers/b.md`]: { type: 'text/markdown', body: '# Something else\n\nEntirely different text written only for machines, unrelated vocabulary throughout.\n' },
  [`https://${HOST}/answers/c`]: { body: page('A third synthetic page', 'No copy is linked here.', null) },
  [`https://${HOST}/answers/d`]: { body: page('A fourth synthetic page', 'The copy is on another host.', 'https://elsewhere.example.org/d.md') },
  [`https://${HOST}/about`]: { body: page('About', 'Not an answer page.', '/about.md') },
})

test('html: the Markdown alternate link, a copy\'s rendered words, and the llms.txt URLs', () => {
  assert.equal(markdownAlternateOf('<link rel="alternate" type="text/markdown" href="/x.md">'), '/x.md')
  assert.equal(markdownAlternateOf('<link rel="alternate" hreflang="fr" href="/fr">'), null)
  assert.equal(markdownAlternateOf('<link rel="canonical" type="text/markdown" href="/x.md">'), null)
  assert.equal(markdownTextOf('# Title\n\nSee [the guide](https://x.example/g) and **bold** `code`.\n\n- one\n- two'), 'Title See the guide and bold code . one two')
  assert.deepEqual(llmsTxtUrls('- [A](https://h.example/a): https://h.example/a.md.\nhttps://h.example/a'), ['https://h.example/a', 'https://h.example/a.md'])
})

test('no cloaking: a copy made from the same source carries the visible page\'s words both ways; a copy for machines only does not', () => {
  const html = page(A.title, A.body, '/a.md')
  const visible = visibleTextOf(html)
  const md = mirrorOf(A.title, A.body)
  const o = wordOverlap(visible, markdownTextOf(md))
  assert.equal(o.a_in_b, 1)
  assert.equal(o.b_in_a, 1)
  assert.equal(sameWords(visible, md), true)
  assert.equal(sameWords(visible, `${md}\n\nExtra keyword stuffing only bots would ever read: alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega.`), false)
  assert.equal(sameWords(visible, '# Different\n\nUnrelated words.'), false)
  assert.equal(sameWords(visible, ''), false)
})

test('the audit reads /llms.txt once and up to five mirrors on answer pages, same host only, with the generic Accept; pages keep the HTML-only Accept', async () => {
  const { reader, seen } = site(base())
  const r = await auditHost(HOST, reader)
  const by = new Map(r.pages.map(p => [new URL(p.url).pathname, p]))
  assert.equal(r.llms_txt, 'present')
  assert.equal(by.get('/answers/a')?.markdown_alternate, 'ok')
  assert.equal(by.get('/answers/a')?.in_llms_txt, true)
  assert.equal(by.get('/answers/b')?.markdown_alternate, 'words_differ')
  assert.equal(by.get('/answers/b')?.in_llms_txt, false)
  assert.equal(by.get('/answers/c')?.markdown_alternate, 'missing')
  assert.equal(by.get('/answers/d')?.markdown_alternate, 'unreadable')
  assert.equal(by.get('/about')?.markdown_alternate, undefined, 'not an answer page: not measured')
  assert.equal(seen.filter(s => s.url.endsWith('/llms.txt')).length, 1)
  assert.ok(!seen.some(s => s.url.includes('elsewhere.example.org')), 'never another host\'s copy')
  assert.ok(!seen.some(s => s.url.endsWith('/about.md')))
  for (const s of seen) {
    if (/\.md$|llms\.txt$/.test(s.url)) assert.match(s.accept, /text\/markdown/)
    else if (/\/answers\/[a-d]$|\/about$|\/$/.test(s.url)) assert.equal(s.accept, PAGE_ACCEPT)
  }
  assert.ok(seen.filter(s => s.url.endsWith('.md')).length <= CAPS.SITE_MAX_MIRRORS_PER_HOST)
})

test('robots.txt closing the copies leaves them unmeasured, and no llms.txt makes every page unlisted', async () => {
  const t = base()
  t[`https://${HOST}/robots.txt`] = { type: 'text/plain', body: `User-agent: *\nDisallow: /answers/a.md\nDisallow: /answers/b.md\nSitemap: https://${HOST}/sitemap.xml\n` }
  delete t[`https://${HOST}/llms.txt`]
  const { reader, seen } = site(t)
  const r = await auditHost(HOST, reader)
  const by = new Map(r.pages.map(p => [new URL(p.url).pathname, p]))
  assert.equal(r.llms_txt, 'missing')
  assert.equal(by.get('/answers/a')?.markdown_alternate, undefined)
  assert.equal(by.get('/answers/a')?.in_llms_txt, false)
  assert.ok(!seen.some(s => s.url.endsWith('/answers/a.md')))
})

test('the copies never cost a page: with no budget left after the pages they stay unmeasured', async () => {
  // robots.txt, the sitemap, the home page and five pages: eight requests, nothing left.
  const { reader } = site(base(), 8)
  const r = await auditHost(HOST, reader)
  assert.equal(r.pages.length, 6)
  assert.equal(r.llms_txt, null)
  const by = new Map(r.pages.map(p => [new URL(p.url).pathname, p]))
  assert.equal(by.get('/answers/a')?.markdown_alternate, undefined, 'not read for want of budget: unmeasured, never failed')
  assert.equal(by.get('/answers/b')?.markdown_alternate, undefined)
  assert.equal(by.get('/answers/c')?.markdown_alternate, 'missing', 'no link needs no request')
})

test('the kit: page gates for the copy and llms.txt, and a host site fix when /llms.txt is missing', () => {
  const p = { url: `https://${HOST}/answers/c`, status: 200, title: 't', h1: 't', h1_count: 1, h2_count: 1, words: 400, has_answer_first: true, noindex: false, canonical_self: true, date_published: '2026-12-01', date_modified: null, client_rendered: false }
  assert.deepEqual(pageFixes({ ...p, markdown_alternate: 'missing', in_llms_txt: false }).map(f => f.gate), ['page_markdown_alternate', 'page_in_llms_txt'])
  assert.deepEqual(pageFixes({ ...p, markdown_alternate: 'unreadable' }).map(f => f.gate), ['page_markdown_alternate'])
  assert.deepEqual(pageFixes({ ...p, markdown_alternate: 'words_differ', in_llms_txt: true }).map(f => f.gate), ['page_markdown_same_words'])
  assert.deepEqual(pageFixes({ ...p, markdown_alternate: 'ok', in_llms_txt: null }), [])
  assert.deepEqual(pageFixes(p), [], 'unmeasured is never failed')
  assert.ok(!/\u2014/.test(LLMS_TXT_FIX))
})
