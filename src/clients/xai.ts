/**
 * xAI Responses API with the server-side web_search tool (Grok).
 *
 * Migrated on 2026-12-15 from chat completions with `search_parameters` (Live
 * Search), which xAI retired in favour of agentic server-side tools. Read from
 * xAI's own documentation that day (docs.grok.com, BUILD-LOG 2026-12-15):
 *
 *   POST https://api.x.ai/v1/responses
 *   { "model": "grok-4.7", "input": "<question>", "tools": [{ "type": "web_search" }] }
 *
 * The response is OpenAI's Responses shape: `output` holds `message` items
 * whose `output_text` parts carry `annotations` of type `url_citation` (url,
 * start_index, end_index, title). So the parse is the OpenAI client's own
 * (parseResponse), and on top of it:
 *
 *   citations   the url_citation annotations, in text order, each URL once;
 *   retrieved   those, then the top-level `citations` list xAI returns (every
 *               source the search used), each once;
 *   searched    any web_search_call item, any citation or source, or a web
 *               search counted in usage;
 *   search_calls usage.server_side_tool_usage_details.web_search_calls, else
 *               the web_search_call items counted, for the meter: xAI bills
 *               web search per call beside the tokens.
 */
import { MODELS } from '../config/run.js'
import { asArray, asRecord, asString, requireOk } from './http.js'
import { parseResponse, PROBE_TIMEOUT_MS } from './openai.js'
import type { EngineAnswer, EngineClient } from './types.js'

export const XAI_RESPONSES_URL = 'https://api.x.ai/v1/responses'

export class XaiClient implements EngineClient {
  readonly engine = 'grok' as const
  readonly model = MODELS.xai

  constructor(private readonly apiKey: string) {
    if (!apiKey) throw new Error('XAI_API_KEY is not set')
  }

  async ask(question: string): Promise<EngineAnswer> {
    const j = await requireOk('xai', XAI_RESPONSES_URL, {
      method: 'POST',
      timeoutMs: PROBE_TIMEOUT_MS,
      headers: { authorization: `Bearer ${this.apiKey}` },
      body: { model: this.model, input: question, tools: [{ type: 'web_search' }] },
    })
    return parseXaiResponse(j)
  }
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)

/** An xAI Responses body to an answer. Pure; exported for the tests. */
export function parseXaiResponse(body: unknown): EngineAnswer {
  const j = asRecord(body)
  const base = parseResponse(j)
  const retrieved = [...(base.retrieved ?? [])]
  for (const c of [...base.citations, ...asArray(j.citations)]) {
    const s = asString(c).trim()
    if (s && !retrieved.includes(s)) retrieved.push(s)
  }
  const usage = asRecord(j.usage)
  const billed = num(asRecord(usage.server_side_tool_usage_details).web_search_calls)
  const searchCalls = billed || (base.search_calls ?? 0)
  const searched = !!base.searched || retrieved.length > 0 || searchCalls > 0 || num(usage.num_sources_used) > 0
  const out: EngineAnswer = { text: base.text, citations: base.citations, retrieved, searched, fan_out: base.fan_out ?? [], search_calls: searchCalls }
  if (j.usage !== undefined) out.usage = j.usage
  return out
}
