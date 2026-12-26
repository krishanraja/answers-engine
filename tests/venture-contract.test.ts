import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CAPS } from '../src/config/run.js'
import { normaliseQuery } from '../src/lib/text.js'
import type { ProposedQuery } from '../src/pipeline/30-propose.js'
import { selectPanel, shippedOf } from '../src/pipeline/55-panel.js'
import { requestShipped, requestTargets } from '../src/pipeline/run.js'
import { nextScheduledRun } from '../src/protocol/measure.js'
import { parseAnswerRequests } from '../src/schema/report.js'

// docs/VENTURE-CONTRACT.md is what three other repositories build to, so what
// it quotes must be the protocol's words and what it shows must be what this
// engine reads.

const contract = readFileSync('docs/VENTURE-CONTRACT.md', 'utf8')
const protocol = readFileSync('docs/control-center/ENGINE-PROTOCOL.md', 'utf8')

const example = (name: string): Record<string, unknown> => {
  const m = new RegExp('```json ' + name + '\\n([\\s\\S]*?)```').exec(contract)
  assert.ok(m, `the contract shows a ${name} message`)
  return JSON.parse(m[1]) as Record<string, unknown>
}
/** The message as Control Center hands it on in this engine's directive. */
const asRequest = (body: Record<string, unknown>) => parseAnswerRequests([{ request_id: '11111111-1111-4111-8111-111111111111', engine_id: 'growth-shop', product_slug: 'shop', subject_slug: 'shop', requested_at: '2027-01-08T10:00:00Z', ...body }], { v2: true })

test('every line the contract quotes is the protocol copy\'s, word for word', () => {
  const quotes = [...contract.matchAll(/^\s*> (.+)$/gm)].map(m => m[1])
  assert.equal(quotes.length, 6)
  for (const q of quotes) assert.ok(protocol.includes(q), `not in the protocol: ${q}`)
  const inline = /The protocol says a venture's engine "([^"]+)"/.exec(contract)?.[1]
  assert.ok(inline && protocol.includes(inline))
  const version = (JSON.parse(readFileSync('docs/control-center/bundle.json', 'utf8')) as { version: string }).version
  assert.ok(contract.includes(`version ${version};`), 'the contract names the version of the copy it quotes')
})

test('the target message reaches this engine as the page to win the question with', () => {
  const body = example('target')
  const reqs = asRequest(body)
  assert.equal(reqs.length, 1)
  const [q] = body.questions as string[]
  assert.equal(requestTargets(reqs).get(normaliseQuery(q)), (body.targets as Array<{ url: string }>)[0].url)
})

test('the shipped message puts its question ahead of the engine\'s own and among those asked three times', () => {
  const body = example('shipped')
  const declared = shippedOf({}, requestShipped(asRequest(body)))
  assert.equal(declared.length, 1)
  const id = (body.shipped as Array<{ query_id: string }>)[0].query_id
  assert.equal(declared[0].query_id, id)
  const own = (n: number): ProposedQuery => ({ query_id: `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`, query: `an unrelated question number ${n}`, source: 'seed', touchpoint_id: null, prior: null, norm: normaliseQuery(`an unrelated question number ${n}`), requested: false })
  const kitQuestion: ProposedQuery = { ...own(99), query_id: id, query: (body.questions as string[])[0], norm: normaliseQuery((body.questions as string[])[0]) }
  const s = selectPanel([own(1), own(2), own(3), kitQuestion], { shipped: declared })
  assert.equal(s.ordered[0].query_id, id)
  assert.equal(s.tiers.get(id), 'shipped')
  assert.ok(s.sample.has(id))
})

test('the dates and the amount the contract names are the code\'s', () => {
  const runs: string[] = []
  let at = new Date('2026-12-26T00:00:00Z')
  for (let n = 0; n < 3; n++) { at = nextScheduledRun(at); runs.push(at.toISOString()) }
  assert.deepEqual(runs, ['2027-01-03T04:00:00.000Z', '2027-01-17T04:00:00.000Z', '2027-01-31T04:00:00.000Z'])
  assert.match(contract, /every second Sunday from 04:00 UTC: 3, 17 and 31 January 2027/)
  assert.ok(contract.includes(`at most ${CAPS.VERIFY_MAX_USD} USD`))
})

test('every kit field the contract names is in the packet schema', () => {
  const schema = JSON.parse(readFileSync('docs/packet.schema.json', 'utf8')) as { $defs: { kit: { properties: Record<string, { properties?: Record<string, unknown> }> } } }
  const props = schema.$defs.kit.properties
  for (const f of ['question', 'query_id', 'target', 'title', 'capsule', 'h2s', 'beat', 'site_fixes', 'off_site']) assert.ok(f in props, f)
  assert.deepEqual(Object.keys(props.target.properties ?? {}).sort(), ['host', 'kind', 'suggested_path', 'url'])
})
