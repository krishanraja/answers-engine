import test from 'node:test'
import assert from 'node:assert/strict'
import { askEarlier } from '../src/protocol/earlier.js'
import { checked } from '../src/protocol/loop.js'
import { sealReport, type EngineReport } from '../src/schema/report.js'

type Asked = { proposal_id: string; title: string; wall: string; stage: string | null }
type Found = Record<string, unknown>
const ask = (id: string, over: Partial<Asked> = {}): Asked => ({ proposal_id: id, title: `Start the invented test ${id}`, wall: 'strategy', stage: null, ...over })
const no = (over: Found = {}): Found => ({ kind: 'your_proposal', outcome: 'declined', on: '2026-12-12', his_own: true, same: true, proposal_id: 'older', reason_code: 'wrong_time', ...over })
const served = { earlier_answers: true }
type Asking = { questions: Array<{ ref: string; text: string }> }
/** Control Center, answering each question from a table of matches by proposal id. */
function desk(table: Record<string, Found[]> = {}) {
  const calls: Asking[] = []
  const post = async (body: Asking) => {
    calls.push(body)
    return { ok: true, answers: body.questions.map(q => ({ ref: q.ref, status: table[q.ref]?.length ? 'found' : 'none', matches: table[q.ref] ?? [] })) }
  }
  return { calls, post }
}
const ids = (r: { kept: Asked[] }) => r.kept.map(p => p.proposal_id)

test('a strategy question he already turned down under the same title is left out, and the line says which and when', async () => {
  const d = desk({ a: [no()] })
  const r = await askEarlier([ask('a'), ask('b')], { features: served, post: d.post })
  assert.deepEqual(ids(r), ['b'])
  assert.deepEqual(r.held, [{ proposal_id: 'a', because: 'turned_down', on: '2026-12-12' }])
  assert.match(r.line!, /about 2 asks before sending\. Left out a, which he already turned down on 2026-12-12\./)
  assert.doesNotMatch(r.line!, /invented/, 'the line carries ids, never a title')
  assert.deepEqual(d.calls, [{ questions: [{ ref: 'a', text: 'Start the invented test a' }, { ref: 'b', text: 'Start the invented test b' }] }])
})

test('his No to a question a session asked counts the same', async () => {
  const r = await askEarlier([ask('a')], { features: served, post: desk({ a: [no({ kind: 'answer', outcome: 'no', proposal_id: undefined, reason_code: undefined })] }).post })
  assert.equal(r.held[0]!.because, 'turned_down')
})

test('a title is not the whole ask: a send, a post, a go-live, a check-in and one that repeats by design all go', async () => {
  const all = [ask('send', { wall: 'send' }), ask('post', { wall: 'post' }), ask('spend', { wall: 'spend' }), ask('live', { stage: 'go_live' }), ask('check', { stage: 'check_in' }), ask('weekly')]
  const table = Object.fromEntries(all.map(p => [p.proposal_id, [no()]]))
  const r = await askEarlier(all, { features: served, post: desk(table).post, repeats: p => p.proposal_id === 'weekly' })
  assert.deepEqual(ids(r), all.map(p => p.proposal_id))
  assert.match(r.line!, /6 asks are close to something he turned down/)
})

test('"not now" and a close match never leave an ask out', async () => {
  const r = await askEarlier([ask('later'), ask('close'), ask('silent')], { features: served, post: desk({ later: [no({ reason_code: 'not_now' })], close: [no({ same: false })], silent: [no({ outcome: 'ran_out', reason_code: undefined })] }).post })
  assert.deepEqual(ids(r), ['later', 'close', 'silent'])
  assert.match(r.line!, /Also, 1 ask is close to something he turned down\. Also, 1 ask is close to one that ran out unanswered\./)
})

test('his newest answer is the one that counts: a later or undated Yes sends the question again, an older one does not', async () => {
  const yes = (on: string | null) => ({ kind: 'answer', outcome: 'yes', on, his_own: true, same: true })
  const table = { later: [no(), yes('2026-12-20')], undated: [no(), yes(null)], before: [yes('2026-11-01'), no()], notnow: [no(), no({ on: '2026-12-20', reason_code: 'not_now' })] }
  const r = await askEarlier(Object.keys(table).map(k => ask(k, { title: `The ${k} invented question` })), { features: served, post: desk(table).post })
  assert.deepEqual(ids(r), ['later', 'undated', 'notnow'])
})

test('one already waiting under another id is left out, unless this report takes that one back', async () => {
  const waiting = { a: [no({ outcome: 'waiting', reason_code: undefined })] }
  const r = await askEarlier([ask('a')], { features: served, post: desk(waiting).post })
  assert.deepEqual([r.held[0]!.because, r.kept.length], ['already_waiting', 0])
  assert.deepEqual(ids(await askEarlier([ask('a')], { features: served, post: desk(waiting).post, withdrawn: ['older'] })), ['a'])
})

test('an ask sent again under its own id is not its own earlier answer', async () => {
  const r = await askEarlier([ask('a')], { features: served, post: desk({ a: [no({ outcome: 'waiting', proposal_id: 'a' })] }).post })
  assert.deepEqual([ids(r), r.held], [['a'], []])
})

test('nothing is asked where the route is not served or nothing needs him', async () => {
  const d = desk()
  for (const features of [null, undefined, {}, { earlier_answers: 'true' }]) assert.equal((await askEarlier([ask('a')], { features, post: d.post })).line, null)
  assert.equal((await askEarlier([ask('a', { wall: 'none' })], { features: served, post: d.post })).line, null)
  assert.equal(d.calls.length, 0)
})

test('a read that fails is said as not checked, never as nothing found, and every ask still goes', async () => {
  const bad = [async () => { throw new Error('down') }, async () => null, async () => ({ ok: true }), async () => ({ ok: false, answers: [] }),
    async (b: Asking) => ({ ok: true, answers: b.questions.map(q => ({ ref: q.ref, status: 'unknown', matches: [] })) }),
    async (b: Asking) => ({ ok: true, answers: b.questions.map(q => ({ ref: `${q.ref}-other`, status: 'found', matches: [no()] })) })]
  for (const post of bad) {
    const r = await askEarlier([ask('a'), ask('b')], { features: served, post })
    assert.deepEqual([ids(r), r.held], [['a', 'b'], []])
    assert.match(r.line!, /Also, 2 could not be checked\.$/)
  }
})

test('more than one call\'s worth is asked in pages, and a title too short to ask about is counted as not checked', async () => {
  const d = desk({ p24: [no()] })
  const r = await askEarlier([...Array.from({ length: 25 }, (_, i) => ask(`p${i}`)), ask('short', { title: 'Go' })], { features: served, post: d.post })
  assert.deepEqual(d.calls.map(c => c.questions.length), [20, 5])
  assert.equal(r.kept.length, 25)
  assert.match(r.line!, /1 could not be checked/)
  assert.ok(r.line!.length <= 500)
})

test('the loop asks before it delivers: his No leaves, the report is sealed again, and a failed or unserved read sends it as it was', async () => {
  const report = sealReport({ run_id: 'r1', activity: Array.from({ length: 40 }, (_, i) => ({ line: `line ${i}`, evidence_url: null })), proposals: [ask('a'), ask('b')] } as unknown as Omit<EngineReport, 'payload_sha256'>)
  const d = desk({ a: [no()] })
  const client = (features: unknown) => ({ getCapabilities: async () => ({ features }), postEarlier: d.post }) as unknown as Parameters<typeof checked>[0]
  const out = await checked(client(served), report)
  assert.deepEqual(out.proposals.map(p => p.proposal_id), ['b'])
  assert.equal(out.activity.length, 40)
  assert.match(out.activity[39]!.line, /Left out a,/)
  const { payload_sha256, ...body } = out
  assert.equal(payload_sha256, sealReport(body).payload_sha256)
  assert.equal(await checked(client({}), report), report)
  assert.equal(await checked({ postEarlier: d.post, getCapabilities: async () => { throw new Error('down') } } as unknown as Parameters<typeof checked>[0], report), report)
  assert.equal(d.calls.length, 1)
})
