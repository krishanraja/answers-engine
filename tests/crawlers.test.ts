/**
 * AI crawler visit counts (Ruling, Krish, 2026-12-15): read from
 * subject.search_signals.ai_crawlers, summarised per bot family per tracked
 * page, and never_fetched_by_ai when a page had none while its host had some.
 * Missing is unknown, never zero. Synthetic rows only.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOT_FAMILY, crawlerHits, crawlerLine, readSignals } from '../src/pipeline/63-outcomes.js'
import { TRAINING_BOTS } from '../src/lib/robots.js'

const NOW = new Date('2026-12-15T10:00:00Z')
const PAGE = 'https://ours.example.com/answers/synthetic-question'
const OTHER = 'https://ours.example.com/answers/another-question'
const row = (bot: string, page: string, hits: number, from = '2026-11-18', to = '2026-12-15') => ({ bot, page, hits, from, to })

test('every contract slug has a family; an unknown slug is dropped, never guessed', () => {
  const slugs = ['oai-searchbot', 'chatgpt-user', 'gptbot', 'claude-searchbot', 'claude-user', 'claudebot', 'perplexity-user', 'perplexitybot', 'bytespider', 'applebot', 'meta-externalagent', 'ccbot', 'deepseekbot', 'xai', 'mistral', 'duckassist']
  for (const s of slugs) assert.ok(BOT_FAMILY[s], s)
  const s = readSignals({ ai_crawlers: [row('somebot', PAGE, 9)] })
  assert.equal(s.crawlers, null)
})

test('fetches per family for the page, in the window, its host\'s other pages apart', () => {
  const s = readSignals({ ai_crawlers: [row('gptbot', PAGE, 3), row('chatgpt-user', `${PAGE}/`, 2), row('claudebot', PAGE, 4), row('perplexitybot', OTHER, 7), row('gptbot', PAGE, 50, '2026-09-01', '2026-09-28')] })
  assert.deepEqual(crawlerHits(PAGE, s, NOW), { byFamily: { openai: 5, anthropic: 4 }, total: 9, others: 7 })
  assert.equal(crawlerLine(PAGE, s, NOW), 'AI crawler fetches, last 28 days: openai 5, anthropic 4')
})

test('never_fetched_by_ai: no AI fetch of the page while other pages on its host were fetched', () => {
  const s = readSignals({ ai_crawlers: [row('perplexitybot', OTHER, 7), row('claude-user', OTHER, 1)] })
  assert.equal(crawlerLine(PAGE, s, NOW), 'never_fetched_by_ai: no AI crawler fetched this page in the last 28 days, while other pages on its host were fetched 8 times')
})

test('missing stays unknown, never zero: not served, served empty, or no row on the host', () => {
  assert.equal(crawlerLine(PAGE, readSignals({}), NOW), null)
  assert.equal(crawlerLine(PAGE, readSignals({ ai_crawlers: [] }), NOW), null)
  assert.equal(crawlerLine(PAGE, readSignals({ ai_crawlers: null }), NOW), null)
  assert.equal(crawlerHits(PAGE, readSignals({ ai_crawlers: [row('gptbot', 'https://elsewhere.example.org/x', 3)] }), NOW), null)
})

test('the training crawlers are listed for information only', () => {
  assert.deepEqual([...TRAINING_BOTS], ['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot', 'Meta-ExternalAgent', 'Bytespider'])
})
