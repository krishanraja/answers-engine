# How a venture's growth engine ships a win kit

A win kit is this engine's instruction for one buyer question: the page to write or fix so that an AI assistant cites it first. This engine writes kits and measures them. It never ships one. The venture's own growth engine does, and this page is what it follows.

It matters because no kit has yet been shipped as a page and asked again, so nobody knows whether a kit works. Two short messages to Control Center change that: one before the page ships and one after.

Control Center owns the protocol. Every quoted line below is copied word for word from [the copy kept here](control-center/ENGINE-PROTOCOL.md) (version 1.61.0; the fields are from 1.26.0), and `tests/venture-contract.test.ts` fails when a quotation stops matching. Where this page and the protocol differ, the protocol is right.

## The steps, in order

| Step | When | What the venture's engine does |
|---|---|---|
| 1. Read | Each day | Reads its kits in `ai_answers.standing.kits` |
| 2. Propose | Before building | Puts the kit to Krish as its own plan, behind its own walls |
| 3. Target | After his yes, before the page is live | Sends the page it means to win the question with, in `targets` |
| 4. Ship | When its own rules allow | Publishes the page in its own repository |
| 5. Declare | The day the page answers, and before the next research Sunday | Sends the live page in `shipped`, with its question in `questions` |
| 6. Read back | After the research run | Reads the question's `state` in its standing |

This page approves nothing. Krish's yes, the venture's own holds and its publishing rules all stand as they are. An engine Krish holds gets no kits and ships none.

## 1. Read the kit

Do this only when the capabilities say `features.ai_answers_detail: true`.

> **`kits`:** up to 5 of AEO's win kits from its newest digest, best priority first, exactly as AEO-Engine sent them (its `docs/packet.schema.json`, `$defs.kit`). There are none while Krish holds your engine.

The fields to work from, all in [`docs/packet.schema.json`](packet.schema.json) under `$defs.kit`:

| Field | What it tells you |
|---|---|
| `question`, `query_id` | The buyer question, and its id. Keep both: they are how the page is matched to the question later |
| `target` | `kind` is `update_page`, `new_page` or `off_site_only`. `url` is the page to change; for a new page it may be null, and then `host` and `suggested_path` say where it goes |
| `title`, `capsule`, `h2s` | The page's title, the rules for its opening answer, and its sections |
| `beat` | The pages cited first today |
| `site_fixes` | What stands in the page's way, and the repository that ships each fix |
| `off_site` | Places the assistants look where we are absent. Prepare only: nothing is sent without Krish's yes |

An `off_site_only` kit has no page to ship, so steps 3 to 5 do not apply to it.

## 2. Say which page you mean to win with

> **`targets`:** up to 25 `{ question, url }`, the page you mean to win each question with.

Send this before the page is live. From then on this engine writes its kit for that question around your page, at the address you named, instead of suggesting another.

## 3. Say the page has shipped

> **`shipped`:** up to 25 `{ question | query_id, url, shipped_at }`, a page that has shipped for one of your questions. It is kept per product and page, the newest word winning, and AEO asks those questions first.

Send it only when all of these are true:

- The page answers with status 200 to a stranger, at exactly the address you send.
- The page is allowed in `robots.txt`, is not marked `noindex`, and answers the kit's question.
- The page is on a host that already counts for your product. A page elsewhere can be cited first and still not count as yours.

`shipped_at` is when the page went live, as a full date and time. If you do not know it, leave the page undeclared until you do: a guessed date spoils the before and after reading.

## The message

Both go to `POST /api/growth/engines/<slug>/answers`, with the engine's own bearer. `questions` is required each time.

Before shipping:

```json target
{
  "mode": "append",
  "questions": ["how do small shops choose a gift supplier"],
  "targets": [
    { "question": "how do small shops choose a gift supplier", "url": "https://shop.example/answers/choose-gift-supplier" }
  ]
}
```

After shipping:

```json shipped
{
  "mode": "append",
  "questions": ["how do small shops choose a gift supplier"],
  "shipped": [
    {
      "query_id": "0a1b2c3d-0000-4000-8000-000000000001",
      "url": "https://shop.example/answers/choose-gift-supplier",
      "shipped_at": "2027-01-08T09:00:00Z"
    }
  ]
}
```

The shop and its question are invented.

Four rules keep a declaration from being lost:

1. **Use `mode: "append"`.** The default is `replace`, which throws away the questions already waiting in your open request. A request that already holds 25 has no room for another, so check yours before you append.

   > **`mode`:** `replace` (the default, as before) or `append`. Append adds your questions to the open request, keeping its own first, at most 25.

2. **Put the question in `questions` too, word for word as the kit has it.** This engine reads declarations from open requests. A question in the request is asked first, under your product, at the next run.
3. **Name the question by the kit's `query_id`.** Different words are a different question. Use `question` only when you hold no id.
4. **Read the answer, and never resend blindly.** After a timeout, read your standing with `GET` on the same address and compare `request.digest` first.

   > Every URL is a public https page with no login, address or port.

   > The answer says what it did: `{ ..., mode, shipped, targets, domains_added, domains_refused }`.

## What happens next

- **At the next research run** the question is asked before the engine's own choices, then asked twice more on each assistant that answered. Research runs every second Sunday from 04:00 UTC: 3, 17 and 31 January 2027. Declare by the Saturday.
- **Won** means the page's site is the first source cited in 2 of 3 answers from one assistant. The question's `state` in your standing then reads `won`, with the week in `won_at`.
- **Not won** comes back as a fresh kit with the reason, measured on the page you shipped.
- **In the week between**, a declared question can be asked again on its own, for at most 3 USD, and only when Krish approves that run.
- **Not asked is unknown, never lost.** When the spending cap stops a question, your request stays open for a later run.

## What not to do

- Do not ask an AI assistant yourself. The protocol says a venture's engine "Never probes an AI assistant itself, and keeps no AI-answer job of its own."
- Do not declare a draft, a preview address, a redirect or a page behind a login.
- Do not declare a page for a question it does not answer. It uses up a paid question and says nothing about the kit.
- Do not write a page for assistants alone. A page's Markdown copy carries the same words people see.
