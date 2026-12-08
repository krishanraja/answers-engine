/**
 * The Exa retrieval check. Does Exa, the search engine many AI agents query
 * instead of Google, return our page for the buyer question that page was
 * built to win? Exa searches by meaning and returns passages, so a page it
 * does not return is one no agent built on it can cite.
 *
 * It checks only pages that are ours to win with: the pages a venture says it
 * shipped (answer_requests[].shipped), then the pages it named as targets
 * (answer_requests[].target_urls), both from the directive (features
 * answer_requests_v2). It is a fast, cheap signal between research runs: the
 * fortnightly probe is still what counts, and Exa is never counted in the
 * North Star share (strategist memo 2026-12-08-aeo-exa).
 *
 * Control Center holds the Exa key and runs the search through the research
 * desk's `search` kind (protocol 1.6.0: up to five results, each
 * `{ title, url, snippet, published }`, in the row's `evidence`); this engine holds no key and only
 * decides what to look up. Two locks before anything is spent: the workflow
 * step runs only when the repository variable AEO_EXA_CHECK is `on`
 * (Krish's yes), and the check holds until Control Center offers `search` to
 * this engine in its capabilities.
 *
 * The cap: at most EXA_CHECK_MAX_PER_DAY a UTC day, or fewer when Control
 * Center offers fewer. The searches this engine already asked today, read
 * back from the desk, count against it; when that history cannot be read,
 * nothing is sent, because an unknown count is never zero. Request ids are
 * fixed per day and page, so a retry replays its stored answer.
 *
 * What it returns is counts only: the questions, pages and results stay in
 * Control Center's research desk (this repository and its logs are public).
 * A result list that does not come back is unknown, never "not found".
 */
import { sha256Hex } from '../lib/canonical.js'
import type { AnswerRequest } from '../schema/report.js'
import type { ResearchDesk, ResearchRequest } from './indexCheck.js'

/** Control Center's measured unit cost for one Exa search (protocol 1.6.0, the research desk): about $0.0025. */
export const EXA_USD_PER_SEARCH = 0.0025
/** The daily ceiling, the same as Brave's (Ruling, Krish, 2026-11-14, for the index check): $0.05. */
export const EXA_CHECK_MAX_USD_PER_DAY = 0.05
/** Searches a UTC day: the ceiling over the price, 20. */
export const EXA_CHECK_MAX_PER_DAY = Math.floor(EXA_CHECK_MAX_USD_PER_DAY / EXA_USD_PER_SEARCH + 1e-9)
/** How deep a result counts as retrieved: Exa returns up to five through the desk. */
export const EXA_TOP_N = 5
export const EXA_CHECK_KIND = 'search'
const QUERY_MAX = 400

/** One planned check: the request, and the page it is about (kept here, never logged). */
export interface ExaPlan { request: ResearchRequest; page: string; source: 'shipped' | 'target' }

export interface ExaCheckOutcome {
  /** asked | cap_reached | nothing_to_check | held (not offered, or today's count unknown) | failed */
  status: 'asked' | 'cap_reached' | 'nothing_to_check' | 'held' | 'failed'
  planned: number
  used_today: number | null
  asked: number
  /** Our exact page is in the top EXA_TOP_N. */
  page_retrieved: number
  /** Another page on the same site is, but not ours. */
  site_only: number
  /** Neither our page nor our site is in the results. */
  not_retrieved: number
  /** Answered, but no result list came back to compare: unknown, never not retrieved. */
  unknown: number
  over_cap: number
  failed: number
  skipped_cap: number
  usd_estimate: number
}

function rec(x: unknown): Record<string, unknown> { return x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {} }

/** The day's cap Control Center offers this engine for `search`, or null when it offers none. */
export function offeredSearchPerDay(capabilities: unknown): number | null {
  const research = rec(rec(capabilities).research)
  const kinds = Array.isArray(research.kinds) ? research.kinds : []
  if (!kinds.includes(EXA_CHECK_KIND)) return null
  const n = Number(rec(research.per_day)[EXA_CHECK_KIND])
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null
}

function dayOf(d: Date): string { return d.toISOString().slice(0, 10) }

/** Host without www, and path without a trailing slash, lower-cased; null when it does not parse. Same rule as the index check: a subdomain is another site. */
export function pageKey(url: string): { host: string; path: string } | null {
  try {
    const u = new URL(String(url))
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    return { host: u.hostname.toLowerCase().replace(/^www\./, ''), path: u.pathname.replace(/\/+$/, '').toLowerCase() || '/' }
  } catch {
    return null
  }
}

/** Where our page stands in one result list: page, site_only or not_retrieved. */
export function judge(page: string, resultUrls: readonly string[]): 'page' | 'site_only' | 'not_retrieved' {
  const ours = pageKey(page)
  if (!ours) return 'not_retrieved'
  let site = false
  for (const u of resultUrls.slice(0, EXA_TOP_N)) {
    const k = pageKey(u)
    if (!k || k.host !== ours.host) continue
    if (k.path === ours.path) return 'page'
    site = true
  }
  return site ? 'site_only' : 'not_retrieved'
}

/**
 * One search per (page, question): shipped pages first, newest shipped first,
 * then target pages, in the order the requests came. The query is the
 * question alone: Exa is asked what a buyer's agent would ask, never the page.
 */
export function planExaChecks(requests: readonly AnswerRequest[], now: Date): ExaPlan[] {
  const shipped: Array<{ product: string; question: string; url: string; at: string }> = []
  const targets: Array<{ product: string; question: string; url: string }> = []
  for (const r of requests) {
    for (const s of r.shipped ?? []) if (s.question) shipped.push({ product: r.product_slug, question: s.question, url: s.url, at: s.shipped_at ?? '' })
    for (const t of r.target_urls ?? []) targets.push({ product: r.product_slug, question: t.question, url: t.url })
  }
  shipped.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
  const seen = new Set<string>()
  const out: ExaPlan[] = []
  const add = (product: string, rawQuestion: string, url: string, source: ExaPlan['source']) => {
    const question = rawQuestion.replace(/\s+/g, ' ').trim()
    if (!/^https:\/\//.test(url) || !pageKey(url) || !question || question.length > QUERY_MAX) return
    const key = `${url}|${question.toLowerCase()}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({
      page: url,
      source,
      request: {
        request_id: `aeo:exa:${dayOf(now)}:${sha256Hex(key).slice(0, 16)}`,
        kind: EXA_CHECK_KIND,
        subject_ref: null,
        query: question,
        why: source === 'shipped'
          ? 'Whether Exa, which many AI agents search instead of Google, retrieves the page we shipped for this buyer question'
          : 'Whether Exa, which many AI agents search instead of Google, retrieves our target page for this buyer question yet',
      },
    })
  }
  for (const s of shipped) add(s.product, s.question, s.url, 'shipped')
  for (const t of targets) add(t.product, t.question, t.url, 'target')
  return out
}

/** The result URLs in one desk answer (its `evidence`, as Control Center stores a search's results), in Exa's order, or null when the answer carries no list. */
export function resultUrls(answer: unknown): string[] | null {
  const a = rec(answer)
  if (!Array.isArray(a.evidence)) return null
  return a.evidence.map(x => rec(x).url).filter((u): u is string => typeof u === 'string')
}

export interface ExaDesk extends ResearchDesk {
  postResearch(requests: ResearchRequest[]): Promise<Array<{ request_id: string; kind: string; status: string; evidence?: unknown }>>
}

export async function runExaChecks(desk: ExaDesk, requests: readonly AnswerRequest[], now: Date): Promise<ExaCheckOutcome> {
  const plan = planExaChecks(requests, now)
  const out: ExaCheckOutcome = { status: 'held', planned: plan.length, used_today: null, asked: 0, page_retrieved: 0, site_only: 0, not_retrieved: 0, unknown: 0, over_cap: 0, failed: 0, skipped_cap: 0, usd_estimate: 0 }
  let offered: number | null
  try { offered = offeredSearchPerDay(await desk.getCapabilities()) } catch { return out }
  if (offered === null) return out
  if (!plan.length) return { ...out, status: 'nothing_to_check' }
  let rows: Array<{ kind: string; requested_at: string }>
  try { rows = await desk.listResearch() } catch { return out }
  const today = dayOf(now)
  const used = rows.filter(r => r.kind === EXA_CHECK_KIND && String(r.requested_at).slice(0, 10) === today).length
  out.used_today = used
  const room = Math.max(0, Math.min(EXA_CHECK_MAX_PER_DAY, offered) - used)
  const send = plan.slice(0, room)
  out.skipped_cap = plan.length - send.length
  if (!send.length) return { ...out, status: 'cap_reached' }
  let answers: Array<{ request_id: string; status: string; evidence?: unknown }>
  try { answers = await desk.postResearch(send.map(p => p.request)) } catch { return { ...out, status: 'failed', failed: send.length } }
  out.asked = send.length
  out.usd_estimate = Math.round(send.length * EXA_USD_PER_SEARCH * 10000) / 10000
  const byId = new Map(answers.map(a => [a.request_id, a]))
  for (const p of send) {
    const a = byId.get(p.request.request_id)
    if (!a) { out.failed++; continue }
    if (a.status === 'over_cap') { out.over_cap++; continue }
    if (a.status === 'empty') { out.not_retrieved++; continue }
    if (a.status !== 'answered') { out.failed++; continue }
    const urls = resultUrls(a)
    if (!urls) { out.unknown++; continue }
    const v = judge(p.page, urls)
    if (v === 'page') out.page_retrieved++
    else if (v === 'site_only') out.site_only++
    else out.not_retrieved++
  }
  out.status = out.skipped_cap > 0 || out.over_cap > 0 ? 'cap_reached' : 'asked'
  return out
}
