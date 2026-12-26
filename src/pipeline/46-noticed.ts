/**
 * Stage 46: noticed pages (GET-GOING Step 18).
 *
 * A venture that ships a page for a win kit declares it
 * (docs/VENTURE-CONTRACT.md), and that stays the first route: a declared
 * question is asked first on the next research run. This stage catches the
 * page nobody declared, from the site audit the run already made, so it reads
 * no page of its own and spends nothing.
 *
 * A page is noticed for a kit's question when it answers 2xx, is open to
 * search (no noindex), and either:
 *
 * - address: it stands at the address the kit suggested (suggestedPath), and
 *   its own date does not say it was there at the last research run; or
 * - title: its title and H1 cover NOTICED_MATCH_MIN of the question's
 *   distinctive words (matchPages), and it says it was published since the
 *   last research run. Without a date nothing says it is new, so it is not
 *   noticed.
 *
 * What is noticed is only put forward: the research report names the question
 * among those a verify run would re-ask, behind Krish's yes to the plan and
 * then to each run (src/protocol/verify.ts). It never enters the share, the
 * panel's tiers or a declaration. Pure.
 */
import type { PriorWeek } from '../schema/context.js'
import type { KitsWaiting, NoticedPage } from '../schema/kit.js'
import type { AuditPage } from './15-site.js'
import { livePages, type PageMatch } from './45-pages.js'
import { KIT_CLASSES, type GapClass } from './52-diagnose.js'
import { suggestedPath } from './62-kits.js'

/** The share of a question's distinctive words a page's title and H1 must cover to be noticed: well above PAGE_MATCH_MIN, which only picks the best page to improve. */
export const NOTICED_MATCH_MIN = 0.6
/** The most pages one venture's summary carries, the highest-priority kits first. */
export const NOTICED_MAX = 5

export interface NoticedInput {
  /** The run's kits, highest priority first: a held venture has none, so nothing of it is noticed. */
  kits: ReadonlyArray<{ query_id: string; question: string }>
  pages: readonly AuditPage[]
  matches: ReadonlyMap<string, PageMatch>
  /** The questions a venture declared shipped, or a kit in flight: already tracked. */
  tracked: ReadonlySet<string>
  /** The week_start (a Monday) of the last research run, or null when none was served. */
  priorWeek: string | null | undefined
}

const pathOf = (url: string): string | null => {
  try { return new URL(url).pathname.replace(/\/+$/, '').toLowerCase() } catch { return null }
}

/** When the last research run was: the Sunday that ends its week, in ms. Null when unknown. */
function lastRunAt(week: string | null | undefined): number | null {
  const t = typeof week === 'string' ? Date.parse(`${week}T00:00:00Z`) : NaN
  return Number.isNaN(t) ? null : t + 6 * 86_400_000
}

export function noticePages(i: NoticedInput): NoticedPage[] {
  const open = livePages(i.pages).filter(p => !p.noindex)
  const since = lastRunAt(i.priorWeek)
  const published = (p: AuditPage): number | null => {
    const t = p.date_published ? Date.parse(p.date_published) : NaN
    return Number.isNaN(t) ? null : t
  }
  const out: NoticedPage[] = []
  for (const k of i.kits) {
    if (out.length >= NOTICED_MAX) break
    if (i.tracked.has(k.query_id)) continue
    const want = suggestedPath(k.question)
    const at = open.find(p => {
      const when = published(p)
      return pathOf(p.url) === want && (when === null || since === null || when >= since)
    })
    if (at) { out.push({ query_id: k.query_id, url: at.url, how: 'address' }); continue }
    const m = i.matches.get(k.query_id)
    if (!m?.page || m.page.noindex || m.alignment < NOTICED_MATCH_MIN || since === null) continue
    const when = published(m.page)
    if (when !== null && when >= since) out.push({ query_id: k.query_id, url: m.page.url, how: 'title' })
  }
  return out
}

/** The kits a venture's engine is served, highest priority first (docs/VENTURE-CONTRACT.md): only those can be said to wait on it. */
export const KITS_SERVED = 5
/** How long a kit waits before the report names it. */
export const WAIT_DAYS = 14

/**
 * The served kits that were due at the last research run too, WAIT_DAYS or
 * more ago, by the diagnosis Control Center serves back for their questions
 * (read loosely), and that no page answers yet. Null when none waited, or
 * when the last run is less than a fortnight back.
 */
export function kitsWaiting(i: { kits: ReadonlyArray<{ query_id: string }>; prior: PriorWeek | null | undefined; week: string; answered: ReadonlySet<string>; owner: string | null }): KitsWaiting | null {
  const since = i.prior?.week_start ?? null
  if (!since || !(Date.parse(i.week) - Date.parse(since) >= WAIT_DAYS * 86_400_000)) return null
  const was = new Map((i.prior?.queries ?? []).filter(q => q && typeof q.query_id === 'string').map(q => [q.query_id, (q as { diagnosis?: { gap_class?: unknown } | null }).diagnosis?.gap_class] as const))
  const known = [...was.values()].some(g => typeof g === 'string')
  const open = i.kits.slice(0, KITS_SERVED).filter(k => !i.answered.has(k.query_id))
  const q8 = open.filter(k => KIT_CLASSES.includes(was.get(k.query_id) as GapClass)).map(k => k.query_id.slice(0, 8))
  if (known && !q8.length) return null
  return open.length ? { q8, owner: i.owner, since, known } : null
}
