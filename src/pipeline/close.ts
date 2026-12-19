/**
 * The daily close-question check (`--mode close`, src/index.ts; Ruling,
 * Krish, 2026-12-15: "daily checks on close buyer questions inside the
 * fortnight's 30 USD"). Modelled on the verify lane (src/pipeline/verify.ts),
 * and smaller:
 *
 * - Which questions: those the last research packet left close to a win, as
 *   Control Center serves them back (`subject.prior.queries`): panel state
 *   contested or cited, or a diagnosis gap class cited_not_first or
 *   retrieved_not_cited. Contested first, then cited, then by demand; each
 *   query_id asked by one subject only (ventures first, verifyOwners); at
 *   most CLOSE_MAX_QUESTIONS (10) a day across every subject.
 * - Which engines, cheapest first: the Claude Code lane (the subscription, no
 *   dollar), then Perplexity, then ChatGPT only on as many questions as the
 *   day's budget leaves after the cheaper ones (closeQuotas). Never Grok,
 *   Gemini or the Claude API lane. One sample each.
 * - The budget: DAILY_CLOSE_MAX_USD (0.50) for the whole day's check, all
 *   subjects, so the fortnight's research (RESEARCH_HARD_MAX_USD) and fourteen
 *   daily checks stay inside 30 USD by construction (src/config/run.ts).
 * - No site read, no model call, no transcripts, no kits.
 * - Results go only to Control Center, as a verify run does: a packet with
 *   `run_kind: verify` when its context lists the run_kind feature (never
 *   counted in the share), and the sealed counts-only summary. Logs carry
 *   counts only, never a question or a query id.
 */
import { DAILY_CLOSE_MAX_USD, SUBSCRIPTION_KINDS } from '../config/run.js'
import type { AskContext, EngineAnswer, EngineClient } from '../clients/types.js'
import { Ledger } from '../lib/cost.js'
import { errText, log } from '../lib/log.js'
import type { ContextSubject, PriorQuery } from '../schema/context.js'
import { packetFeatures } from '../schema/packet.js'
import { verifyOwners, type VerifyPayload } from '../schema/verify.js'
import { loadContext } from './00-context.js'
import { costKindOf } from './40-probe.js'
import { ship, writePacket } from './70-ship.js'
import { defaultOutPath, type RunDeps, type RunFailure, type RunOpts, type RunResult, type SubjectResult } from './run.js'
import { verifyQuestions, verifySubject } from './verify.js'

/** The most questions one daily check asks, across every subject. */
export const CLOSE_MAX_QUESTIONS = 10
/** The prior panel states that make a question close. */
export const CLOSE_STATES = ['contested', 'cited'] as const
/** The diagnosis gap classes that make a question close. */
export const CLOSE_GAP_CLASSES = ['cited_not_first', 'retrieved_not_cited'] as const
/** The engines a close check may ask, by engine; any other is never asked. */
export const CLOSE_ENGINES = ['claude', 'perplexity', 'chatgpt'] as const

/** How close a served question is: 0 contested, 1 cited, 2 a close gap class, null not close. Read loosely. */
export function closeRank(q: PriorQuery | null | undefined): number | null {
  if (!q || typeof q !== 'object') return null
  const state = (q.panel && typeof q.panel === 'object') ? (q.panel as { state?: unknown }).state : undefined
  if (state === 'contested') return 0
  if (state === 'cited') return 1
  const gap = (q as { diagnosis?: { gap_class?: unknown } | null }).diagnosis?.gap_class
  if (typeof gap === 'string' && (CLOSE_GAP_CLASSES as readonly string[]).includes(gap)) return 2
  return null
}

/**
 * The day's close questions, as query ids: every subject's served questions
 * that are close, closest first, then by demand, then by query id; each id
 * once; at most `max`. Pure.
 */
export function closeQuestionIds(subjects: ReadonlyArray<Pick<ContextSubject, 'slug' | 'kind' | 'prior'>> | null | undefined, max = CLOSE_MAX_QUESTIONS): string[] {
  const best = new Map<string, { rank: number; demand: number }>()
  for (const s of Array.isArray(subjects) ? subjects : []) {
    if (!s || s.kind === 'aspiration') continue
    for (const q of s.prior?.queries ?? []) {
      if (!q || typeof q.query_id !== 'string' || typeof q.query !== 'string') continue
      const rank = closeRank(q)
      if (rank === null) continue
      const id = q.query_id.toLowerCase()
      const demand = typeof q.demand_score === 'number' && Number.isFinite(q.demand_score) ? q.demand_score : 0
      const was = best.get(id)
      if (!was || rank < was.rank || (rank === was.rank && demand > was.demand)) best.set(id, { rank, demand })
    }
  }
  return [...best.entries()]
    .sort((a, b) => a[1].rank - b[1].rank || b[1].demand - a[1].demand || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, Math.max(0, max))
    .map(([id]) => id)
}

/**
 * The oldest the newest research a close check reads may be, in days from its
 * week_start: a fortnight between research runs, the research week itself and
 * a week's slack. Past it, a research run was missed or never reached Control
 * Center, and a day with no close question is that failure, not a quiet day.
 */
export const CLOSE_STALE_DAYS = 28

/**
 * Why a day with no close question is a failure, or null when it is a quiet
 * day: `no_research` when no venture holds a prior research week, and
 * `stale_research` when the newest is older than CLOSE_STALE_DAYS (found
 * 2026-12-19: every daily check since 2026-12-16 asked nothing and passed,
 * while no research run had reached Control Center since 2026-11-08). Pure.
 */
export function closeEmptyReason(subjects: ReadonlyArray<Pick<ContextSubject, 'kind' | 'prior'>> | null | undefined, date: string): { reason: 'no_research' | 'stale_research'; newest: string | null; age_days: number | null } | null {
  let newest: string | null = null
  for (const s of Array.isArray(subjects) ? subjects : []) {
    if (!s || s.kind === 'aspiration') continue
    const w = s.prior?.week_start
    if (typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w) && (newest === null || w > newest)) newest = w
  }
  if (newest === null) return { reason: 'no_research', newest: null, age_days: null }
  const age = Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${newest}T00:00:00Z`)) / 86_400_000)
  if (!Number.isFinite(age)) return { reason: 'no_research', newest, age_days: null }
  return age > CLOSE_STALE_DAYS ? { reason: 'stale_research', newest, age_days: age } : null
}

/**
 * How many of `questions` each engine is asked within `capUsd`, cheapest
 * first: a subscription lane on every question, and each paid engine on as
 * many as the money left after the cheaper ones allows, so the day's ledger
 * never reaches its cap and a dearer engine never takes a cheaper one's
 * place. An engine given none is not asked. Pure.
 */
export function closeQuotas(engines: readonly EngineClient[], questions: number, capUsd: number, price: (e: EngineClient) => number): Map<EngineClient, number> {
  const out = new Map<EngineClient, number>()
  let left = capUsd
  const ordered = [...engines].map((e, i) => ({ e, i, p: SUBSCRIPTION_KINDS.includes(costKindOf(e)) ? 0 : price(e) })).sort((a, b) => a.p - b.p || a.i - b.i)
  for (const { e, p } of ordered) {
    const n = p <= 0 ? questions : Math.max(0, Math.min(questions, Math.floor(left / p + 1e-9)))
    left -= n * p
    if (n > 0) out.set(e, n)
  }
  return out
}

/** An engine asked at most `quota` times; past it, exhausted, so the probe stage skips it uncharged. */
export class QuotaEngine implements EngineClient {
  private asks = 0
  constructor(private readonly inner: EngineClient, readonly quota: number) {}
  get engine() { return this.inner.engine }
  get model() { return this.inner.model }
  get costKind() { return this.inner.costKind }
  get exhausted() { return this.asks >= this.quota || this.inner.exhausted === true }
  ask(question: string, ctx?: AskContext): Promise<EngineAnswer> {
    this.asks++
    return this.inner.ask(question, ctx)
  }
}

/** The day's engines: only the close engines, cheapest first, each wrapped to its quota. */
export function closeEngines(engines: readonly EngineClient[], questions: number, ledger: Ledger): EngineClient[] {
  const allowed = engines.filter(e => (CLOSE_ENGINES as readonly string[]).includes(e.engine) && !(e.engine === 'claude' && !SUBSCRIPTION_KINDS.includes(costKindOf(e))))
  const quotas = closeQuotas(allowed, questions, ledger.capUsd, e => ledger.priceOf(costKindOf(e)))
  // closeQuotas keeps the cheapest-first order.
  return [...quotas.entries()]
    .map(([e, n]) => (n >= questions ? e : new QuotaEngine(e, n)))
}

/**
 * The daily close check over every subject that holds a close question. One
 * ledger for the day at DAILY_CLOSE_MAX_USD. A subject with none is passed over.
 */
export async function runCloseAll(deps: RunDeps, opts: RunOpts, date: string): Promise<RunResult & { questions: number; empty: ReturnType<typeof closeEmptyReason> }> {
  const { ctx, selected } = await loadContext(deps.cc, opts.subject)
  deps.usage.acceptBilling(ctx.packet_features)
  const ids = closeQuestionIds(selected, CLOSE_MAX_QUESTIONS)
  const owners = verifyOwners(ctx.subjects, ids)
  deps.ledger = new Ledger(Math.min(deps.ledger.capUsd, DAILY_CLOSE_MAX_USD))
  deps.engines = closeEngines(deps.engines, ids.length, deps.ledger)
  deps.site = null
  log('close_start', { date, questions: ids.length, selected: selected.length, engines: deps.engines.map(e => e.engine), cap_usd: deps.ledger.capUsd })
  const payloadFor = (qids: string[]): VerifyPayload => ({ date, query_ids: qids, samples: 1, amount_usd: deps.ledger.capUsd })
  const results: SubjectResult[] = []
  const failures: RunFailure[] = []
  const bundle = opts.dry && !!opts.outPath && selected.length > 1
  for (const subject of selected) {
    const mine = ids.filter(id => owners.get(id) === subject.slug)
    const qs = verifyQuestions(subject, mine)
    if (!qs.length) continue
    try {
      const v = await verifySubject(subject, qs, ctx, deps, opts, payloadFor(mine))
      const outPath = bundle ? null : opts.outPath ?? defaultOutPath(subject.slug, opts.weekStart)
      const shipped = v.post ? await ship(deps.cc, v.packet, { dry: opts.dry, outPath, features: packetFeatures(ctx.packet_features) }) : { mode: 'held' as const }
      results.push({ slug: subject.slug, packet: v.packet, shipped, ...v.result })
    } catch (e) {
      failures.push({ slug: subject.slug, kind: subject.kind, error: errText(e) })
      log('subject_failed', { subject: subject.slug, error: errText(e) })
    }
  }
  if (bundle && opts.outPath && results.some(r => r.shipped.mode !== 'held')) writePacket(opts.outPath, results.filter(r => r.shipped.mode !== 'held').map(r => r.packet))
  log('close_done', { subjects: results.length, failed: failures.length, questions: ids.length, ledger_usd: deps.ledger.total, cap_usd: deps.ledger.capUsd })
  // A day that asked nothing says why; with no research or stale research it fails.
  const empty = ids.length ? null : closeEmptyReason(selected, date)
  if (!ids.length) log('close_empty', empty ?? { reason: 'none_close' })
  return { results, failures, questions: ids.length, empty }
}
