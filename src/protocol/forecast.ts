/**
 * The forecast (GET-GOING Step 19): what the North Star's weekly ladder asks
 * of each venture by each research run left before its deadline, the pages
 * that takes, and whether the present route can get there.
 *
 * Every input is read, never assumed: the target and deadline from
 * docs/NORTH_STAR.md, this week's place on the ladder from the state line
 * Control Center writes in NOW.md, and the counts from the last full research
 * report, whose own "Why ... are not won" lines carry each venture's
 * (gapRows reads them back). An input nobody read makes the forecast
 * `unknown`, with its reason, and nothing is proposed from it.
 *
 * The sum. The ladder is linear, so the share due in a week lies on the
 * straight line from this week's target to the target at the deadline, and a
 * run on the deadline day itself is due the whole target. The
 * first citations needed are that share of the questions the last run asked,
 * rounded up; it assumes the next runs ask as many. One page wins one
 * question, so each further win needs a page: first the pages that exist,
 * then new ones.
 *
 * The present route's reach is a ceiling, not a prediction: every question
 * won now, plus every one a single step away (an assistant already cites a
 * page of ours, or finds one), held ventures' aside because nothing is worked
 * for them. When even that falls short at the last run before the deadline,
 * the forecast says so and the ask is a recalibration. Only Krish changes the
 * North Star: this file reads it and proposes. Pure.
 */
import { canonicalJson, sha256Hex } from '../lib/canonical.js'
import { amendedVersion, type PlanDecision } from '../schema/kit.js'
import type { ObjectiveForecast, Proposal } from '../schema/report.js'
import { nextScheduledRun } from './measure.js'
import { inWords, type RepoState } from './state.js'

/** The standing plan: the ladder's sum, worked venture by venture. */
export const LADDER_PLAN_ID = 'aeo:ladder-plan:v1'
/** The ask when the present route cannot reach the target by its deadline. */
export const RECALIBRATION_ID = 'aeo:recalibration:v1'
/** The check-in on whichever of the two he approved: one id, its words changing with each reading and each week. */
export const LADDER_CHECKIN_ID = 'aeo:ladder-checkin:v1'
/** The events that would close either: his answer does, and nothing else. */
export const LADDER_PLAN_EVENT = 'ladder_plan_stopped'
export const RECALIBRATION_EVENT = 'north_star_recalibrated'
/** What closes a check-in: his answer, as on every check-in this engine makes. */
export const LADDER_CHECKIN_EVENT = 'check_in_answered'

const DAY_MS = 86_400_000
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/

/** One venture's last reading, or the prospects' together: counts of questions. */
export interface GapRow {
  label: string
  held: boolean
  won: number
  cited_not_first: number
  retrieved_not_cited: number
  not_retrieved: number
  no_page: number
  /** No assistant answered it, it was not asked, or our site could not be read. */
  unknown: number
}

const COUNTS = '(\\d+) won, (\\d+) cited not first, (\\d+) retrieved not cited, (\\d+) with a page not retrieved, (\\d+) with no page(?:, (\\d+) not known)?'
const VENTURE_RE = new RegExp(`^Why (.+?)'s questions are not won: ${COUNTS}; (held, so no kit)?`)
const PROSPECTS_RE = new RegExp(`^Why the questions of (\\d+) prospects? are not won by Mindmake's pages: ${COUNTS}\\.`)

/** The rows a stored research report's own lines carry, in its order. Pure. */
export function gapRows(report: Record<string, unknown> | null | undefined): GapRow[] {
  const activity = report && Array.isArray(report.activity) ? report.activity : []
  const out: GapRow[] = []
  for (const a of activity) {
    const text = typeof a === 'string' ? a : typeof (a as { line?: unknown } | null)?.line === 'string' ? (a as { line: string }).line : ''
    const v = VENTURE_RE.exec(text)
    const m = v ?? PROSPECTS_RE.exec(text)
    if (!m) continue
    const n = m.slice(2, 8).map(x => Number(x ?? 0))
    out.push({ label: v ? m[1] : 'prospects', held: !!v?.[8], won: n[0], cited_not_first: n[1], retrieved_not_cited: n[2], not_retrieved: n[3], no_page: n[4], unknown: n[5] })
  }
  return out
}

export const askedOf = (r: GapRow) => r.won + r.cited_not_first + r.retrieved_not_cited + r.not_retrieved + r.no_page

export interface RunNeed { date: string; share: number; needed: number }
export interface VentureNeed { label: string; held: boolean; asked: number; won: number; needed: number; improve: number; write: number }
export interface Forecast {
  state: 'forecast'
  target: number
  deadline: string
  /** The research run the counts are from. */
  from: { run_id: string; day: string }
  first: number
  asked: number
  /** Every research run left before the deadline, in order. */
  runs: RunNeed[]
  /** Each venture's part at the last of them. */
  ventures: VentureNeed[]
  /** First citations if every question won now or one step away is won: a ceiling. */
  reach: number
  reaches: boolean
}
export type ForecastRead = Forecast | { state: 'unknown'; reason: string }

export interface ForecastInput {
  repo: Pick<RepoState, 'northStar' | 'ladder'> | null | undefined
  last: { run_id: string; report: Record<string, unknown> } | null
  /** The last report's reading: first citations and questions asked, both measured, or null. */
  reading: { first: number; asked: number; day: string } | null
  /** The next research run still to come (upcomingRun). */
  next: Date
}

const ymd = (d: Date) => d.toISOString().slice(0, 10)
const monday = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)))
const unknown = (reason: string): ForecastRead => ({ state: 'unknown', reason })
const ceil = (share: number, asked: number) => Math.ceil((share * asked) / 100 - 1e-9)

/** The pages a venture needs for `more` further wins: the ones that exist first, then new ones. */
function pagesFor(r: GapRow, more: number): { improve: number; write: number } {
  const improve = Math.min(more, r.cited_not_first + r.retrieved_not_cited + r.not_retrieved)
  return { improve, write: Math.min(more - improve, r.no_page) }
}

export function forecast(i: ForecastInput): ForecastRead {
  const ns = i.repo?.northStar
  const target = ns && ns.unit === '%' ? Number(ns.target) : NaN
  if (!ns || !Number.isFinite(target) || !YMD_RE.test(ns.deadline)) return unknown('the North Star\'s target and deadline were not read')
  const ladder = i.repo?.ladder
  if (!ladder) return unknown('this week\'s place on the ladder was not read')
  if (!i.last || !i.reading || !i.reading.asked) return unknown('no research run has a measured reading to start from')
  const rows = gapRows(i.last.report)
  if (!rows.length) return unknown('the last research report carries no counts by venture')
  const known = rows.reduce((n, r) => n + askedOf(r), 0)
  const all = rows.reduce((n, r) => n + askedOf(r) + r.unknown, 0)
  // A venture whose line was cut or whose research failed would make the sum short.
  if (i.reading.asked < known || i.reading.asked > all) return unknown('the counts by venture do not add up to the questions asked, so one is missing')

  const end = Date.parse(`${ns.deadline}T00:00:00Z`)
  const from = Date.parse(`${ladder.week_of}T00:00:00Z`)
  if (!(end > from)) return unknown('the deadline is not after this week\'s place on the ladder')
  const shareOn = (day: Date) => {
    // A run on the deadline day itself is asked for the whole target, not its Monday's share.
    if (day.getTime() >= end) return target
    const t = Math.min(end, Math.max(from, monday(day).getTime()))
    return Math.round((ladder.week_target + ((target - ladder.week_target) * (t - from)) / (end - from)) * 10) / 10
  }
  const runs: RunNeed[] = []
  for (let d = i.next; d.getTime() < end + DAY_MS; d = nextScheduledRun(d)) {
    const share = shareOn(d)
    runs.push({ date: ymd(d), share, needed: ceil(share, i.reading.asked) })
  }
  const last = runs[runs.length - 1]
  if (!last) return unknown('no research run is left before the deadline')
  const ventures = rows.map((r): VentureNeed => {
    const asked = askedOf(r)
    const needed = ceil(last.share, asked)
    return { label: r.label, held: r.held, asked, won: r.won, needed, ...pagesFor(r, Math.max(0, needed - r.won)) }
  })
  const reach = i.reading.first + rows.filter(r => !r.held).reduce((n, r) => n + r.cited_not_first + r.retrieved_not_cited, 0)
  return { state: 'forecast', target, deadline: ns.deadline, from: { run_id: i.last.run_id, day: i.reading.day }, first: i.reading.first, asked: i.reading.asked, runs, ventures, reach, reaches: reach >= last.needed }
}

const day = (d: string) => inWords(new Date(`${d}T00:00:00Z`)).replace(/ at .*$/, '')
const pct = (first: number, asked: number) => `${((100 * first) / asked).toFixed(1)}%`
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/**
 * The forecast as the objective carries it (protocol 1.62.0): the next
 * research run's step, against the newest reading. The route's reach is a
 * ceiling, so it can prove a no and never a yes: yes is said only when the
 * newest reading already meets the step, and in between it is unknown.
 */
export function objectiveForecast(f: ForecastRead, at: Date, next: Date): ObjectiveForecast {
  if (f.state === 'unknown') {
    const to = ymd(next)
    return { from: ymd(at) < to ? ymd(at) : to, to, needed: null, happened: null, reaches: 'unknown', basis: `Not known, because ${f.reason}.`.slice(0, 1000) }
  }
  const step = f.runs[0]
  const reaches = f.first >= step.needed ? 'yes' : f.reach < step.needed ? 'no' : 'unknown'
  const why = reaches === 'yes' ? 'The newest reading already meets it.'
    : reaches === 'no' ? 'That is fewer than the step needs, so it takes new wins from other pages.'
      : 'That would be enough, and how many of them will be won is not known.'
  return {
    from: f.from.day, to: step.date, needed: step.needed, happened: f.first, reaches,
    basis: `The research run of ${day(f.from.day)} asked ${f.asked} questions and ${f.first} had one of our sites cited first. The straight line to ${f.target}% by ${day(f.deadline)} is ${step.share.toFixed(1)}% at the run of ${day(step.date)}, which is ${step.needed} if it asks as many. Winning every question that is one step away as well would give ${f.reach}. ${why}`.slice(0, 1000),
  }
}

/** The forecast as one line of the daily report: counts, or why it is unknown. */
export function forecastLine(f: ForecastRead): string {
  if (f.state === 'unknown') return `Forecast: unknown, because ${f.reason}.`
  const needs = f.runs.map(r => `${r.needed} by the research run of ${day(r.date)} (${r.share.toFixed(1)}%)`).join(' and ')
  return `Forecast: if the next runs also ask ${f.asked} questions, the ladder needs ${needs}; it has ${f.first}. ${f.reaches
    ? `Winning every question that is one step away would give ${f.reach}, so the present route can still reach it.`
    : `Even winning every question that is one step away gives ${f.reach}, so the present route cannot reach it without new wins from other pages.`}`
}

const words = (v: VentureNeed): string => {
  const head = `- ${v.label === 'prospects' ? 'Mindmake\'s pages, for the companies we want to sell to' : v.label}${v.held ? ' (held, so nothing is worked for it)' : ''}: ${v.won} of ${v.asked} won now, ${v.needed} needed`
  const pages = [v.improve ? `${count(v.improve, 'page')} of ours to improve` : null, v.write ? `${count(v.write, 'new page')} to write` : null].filter(Boolean)
  return `${head}${pages.length ? `, so ${pages.join(' and ')}` : ''}.`
}

/** What both asks open with: the readings and the sum. The same report gives the same words, so an ask waits as one. */
function sumText(f: Forecast): string[] {
  return [
    `The North Star asks for ${f.target}% of tracked buyer questions with one of our sites as the first citation by ${day(f.deadline)}.`,
    `The research run of ${day(f.from.day)} read ${f.first} of ${f.asked} (${pct(f.first, f.asked)}).`,
    '',
    'First citations needed at each research run left before the deadline, if each asks as many questions as the last:',
    ...f.runs.map(r => `- ${day(r.date)}: ${r.needed} (${r.share.toFixed(1)}%)`),
    '',
    `Each venture's part at the run of ${day(f.runs[f.runs.length - 1].date)}, counting one page for each further win:`,
    ...f.ventures.map(words),
    '',
    `The most the present route can give is ${f.reach} of ${f.asked} (${pct(f.reach, f.asked)}): every question won now, and every one where an assistant already cites a page of ours or finds one. That is a ceiling, not a prediction.`,
  ]
}

const sha = (text: string) => sha256Hex(canonicalJson({ amount_usd: null, exact_payload: text }))

function ask(id: string, title: string, why: string, text: string, event: string, f: Forecast, expiresAt: Date): Proposal {
  return {
    stage: 'plan',
    proposal_id: id,
    title: title.slice(0, 160),
    why: why.slice(0, 1000),
    kind: 'advice',
    wall: 'strategy',
    amount_usd: null,
    channel: null,
    objective_key: 'queries_cited_first',
    exact_payload: text,
    payload_sha256: sha(text),
    evidence: [{ label: `The counts of the research run ${f.from.run_id}`, url: null }],
    close_condition: { event, reference: id },
    expires_at: expiresAt.toISOString(),
  }
}

/** The one ask the forecast makes: the ladder as a standing plan while the route can reach the target, else the recalibration. */
export function forecastProposal(f: Forecast, expiresAt: Date): Proposal {
  const text = sumText(f)
  if (f.reaches) {
    text.push('', 'The plan: the venture engines improve and write these pages from the win kits they already receive, the kits nearest a win first, and each research run reads what was won. Nothing is published, sent or spent on this approval.')
    return ask(LADDER_PLAN_ID, `Work the ladder to ${f.target}% by ${day(f.deadline)}, venture by venture`,
      'What each venture must win by each research run left before the deadline, and the pages that takes. His yes makes it the standing plan this engine checks in on, his change redirects it, and his No stops it.', text.join('\n'), LADDER_PLAN_EVENT, f, expiresAt)
  }
  const share = Math.floor((100 * f.reach) / f.asked)
  text.push('', `Proposed: read ${day(f.deadline)} against ${share}%, that ceiling, and keep ${f.target}% as the target on a later date you set. Approving this changes no file and no number: only you change docs/NORTH_STAR.md, and until you do the target stays ${f.target}% by ${day(f.deadline)}.`)
  return ask(RECALIBRATION_ID, `The present route cannot reach ${f.target}% by ${day(f.deadline)}: recalibrate?`,
    `The last research run before the deadline needs ${f.runs[f.runs.length - 1].needed} first citations, and even winning every question that is one step away gives ${f.reach}. Only he changes the North Star. His No keeps it as it is, and he is not asked again.`, text.join('\n'), RECALIBRATION_EVENT, f, expiresAt)
}

/** His latest decision on a forecast ask, whatever version it was on: a standing plan is answered once, not at every new reading. */
export function answeredOn(id: string, decisions: ReadonlyArray<PlanDecision | null | undefined>): PlanDecision | null {
  const mine = decisions.filter((d): d is PlanDecision => !!d && d.proposal_id === id)
  // A No stops it for good, whatever came after.
  const no = mine.find(d => d.decision === 'declined')
  return no ?? (mine.length ? mine.reduce((a, b) => (Date.parse(b.decided_at) > Date.parse(a.decided_at) ? b : a)) : null)
}

/**
 * The check-in on the plan he approved: how it is going, measured, and what
 * comes next. Due as soon as a research run has read since his yes, then once
 * a week; null before either, so his yes is not followed by a question the
 * next morning. The week is counted from the later of the run and his yes, so
 * the words hold still inside it and the ask waits as one.
 */
export function ladderCheckIn(f: Forecast, plan: PlanDecision, at: Date, expiresAt: Date): Proposal | null {
  const approved = plan.decided_at.slice(0, 10)
  const readSince = f.from.day > approved
  const from = Date.parse(`${readSince ? f.from.day : approved}T00:00:00Z`)
  const week = Math.floor((at.getTime() - from) / (7 * DAY_MS))
  if (!readSince && week < 1) return null
  const due = f.runs[0]
  const change = amendedVersion(plan)
  const lines = [
    `Check-in on ${plan.proposal_id}, which you approved on ${day(approved)}.`,
    `Week from ${day(ymd(new Date(from + week * 7 * DAY_MS)))}.`,
    '',
    readSince
      ? `The research run of ${day(f.from.day)} read ${f.first} of ${f.asked} questions with one of our sites cited first (${pct(f.first, f.asked)}).`
      : `Nothing has been measured since your yes. The last reading is from ${day(f.from.day)}: ${f.first} of ${f.asked} (${pct(f.first, f.asked)}).`,
    `The next research run, on ${day(due.date)}, needs ${due.needed} (${due.share.toFixed(1)}%): ${due.needed > f.first ? `${due.needed - f.first} more` : 'already there'}.`,
    `The most the present route can give is ${f.reach}. By the last run before the deadline ${f.runs[f.runs.length - 1].needed} are needed, so the route ${f.reaches ? 'can still reach it' : 'cannot reach it without new wins from other pages'}.`,
    '',
    'What comes next, by venture:',
    ...f.ventures.map(words),
  ]
  if (change?.ok && change.text) lines.push('', 'Your change, as you wrote it:', change.text)
  if (change && !change.ok) lines.push('', 'Your change to it did not match its digest, so it is not quoted or acted on here.')
  const text = lines.join('\n').replace(/\u2014|\u2013/g, ',')
  const body = text.length <= 8000 ? text : `${text.slice(0, 8000 - 20)}\n(cut to fit)`
  return {
    ...ask(LADDER_CHECKIN_ID, 'On track? The ladder to the North Star', 'How the plan he approved is going against the ladder, in counts. His yes keeps it going, his change redirects it, and his No stops the plan for good.', body, LADDER_CHECKIN_EVENT, f, expiresAt),
    stage: 'check_in',
    parent_proposal_id: plan.proposal_id,
    close_condition: { event: LADDER_CHECKIN_EVENT, reference: plan.proposal_id },
  }
}
