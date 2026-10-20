# Observatory incremental streaming

The private guide streams visible answer text as it arrives from the selected model. This uses the same manual, authenticated POST and provider configuration described in [observatory-ai.md](./observatory-ai.md). It adds no recurring trigger, retry, provider hop, dependency, account change, or higher spending limit. The intended local chain remains Sonnet 5.5 at medium effort, GPT-6 Luna at low effort, and MiniMax M3.1-Flash at low effort, using the existing explicit environment settings.

## Browser protocol

Send the existing JSON request body to `POST /api/observatory` with `Accept: application/x-ndjson`. Authentication, origin, input validation, concurrency, and hourly admission checks run before streaming starts. Their failures still use an ordinary non-2xx JSON `{error,code}` response. Requests without the NDJSON opt-in keep the existing complete JSON result; `completeGuide` also remains available for benchmarks and direct callers.

An admitted streaming request gets HTTP 200, `Content-Type: application/x-ndjson; charset=utf-8`, `Cache-Control: no-store, no-transform`, `X-Content-Type-Options: nosniff`, and `X-Accel-Buffering: no`. The server flushes headers and an initial status before awaiting the provider connection. Each subsequent event is one JSON object followed by a newline; network chunks can split or combine these lines.

| Event | Fields | Meaning |
| --- | --- | --- |
| `status` | `message` | The request connected; no provider has been selected for visible output yet. |
| `meta` | `provider`, `model`, `fallbackUsed`, `sources` | Exactly once, immediately before the first visible text delta. Sources come from the authored server context. |
| `delta` | `text` | Append this visible text fragment verbatim to the current assistant answer. |
| `done` | none | The provider explicitly completed the answer successfully. |
| `error` | `code`, `error` | A safe terminal error. Any preceding answer text remains unfinished. |

Only `done` means success. An error after deltas, EOF without `done`, a browser cancellation, or a broken network connection must leave the partial response marked unfinished. A partial answer must not enter subsequent model history as a completed assistant response. The server does not resend the accumulated answer at the end, manufacture token-like chunks from a completed response, or stream hidden reasoning.

`meta` is delayed until the first text fragment because a financial/quota error can occur after a provider starts sending thinking events. Such an error may still select the next configured provider before visible output. Once any text is emitted, no failure can trigger fallback. Ordinary rate limits, authentication errors, outages, refusals, empty output, malformed responses, timeouts, and truncation never advance the chain.

## Provider transport and bounds

The direct adapters set `stream:true` and consume SSE incrementally. Claude uses the existing Messages endpoint; MiniMax keeps its existing Anthropic-compatible endpoint and effort control. OpenAI keeps Chat Completions, `store:false`, and the explicit Luna reasoning effort. The request builder is shared with the existing nonstreaming adapter, keeping model IDs, credentials, effort, token limits, and redirect rejection consistent.

Only OpenAI `choices[0].delta.content` and Anthropic-compatible text blocks with `text_delta` are forwarded. Thinking, signatures, reasoning fields, usage records, tool arguments, and unknown nontext events are discarded. The parser handles fragmented UTF-8, CRLF/LF/CR line boundaries, multiline `data:` fields, SSE comments, and arbitrary network chunk boundaries. It rejects malformed UTF-8/JSON and cancels the upstream reader on exit.

OpenAI success requires a `stop` finish reason followed by `[DONE]`. Anthropic-compatible success requires an allowed stop reason followed by `message_stop`, with all content blocks closed. Token limits, tool continuation, context exhaustion, and other unfinished stop reasons fail explicitly. EOF is never substituted for a terminal event. Empty or reasoning-only answers fail without retry.

Existing limits remain: 24 KiB request body, eight messages, 2,000 characters per message, one 45-second deadline across body reading and all provider attempts, two concurrent requests, twenty admitted attempts per private code per hour, 4,096 total completion tokens per attempt, 128 KiB upstream bytes per attempt, and 16,000 visible characters. SSE adds a 32 KiB per-event/unfinished-line bound and 8,192-event bound within the existing total byte limit. Thinking bytes count toward the upstream bound even though they are discarded.

The handler waits for downstream `drain` before consuming more provider events. Browser disconnects abort the shared provider signal and cancel an in-progress SSE read. The same deadline also applies while downstream writes are stalled. Cancellation stops further work but cannot undo provider work already performed or billed. Raw upstream errors, credentials, and conversations are never logged or returned in error messages. The existing kill switch still stops new requests.

Applied the hosted-job cost-safety checklist to this transport change. The paid path remains private and manual because verified account-wide free allowances and normal monthly spending remain unestablished. No paid overage, new automation, automatic continuation, token increase, or automatic paid testing was enabled. A separately authorized single live smoke is recorded below.

## Evidence

The local fake-provider suite and loopback HTTP tests run with:

```sh
node --import tsx --test server/observatory/observatory.test.ts server/observatory/streaming.test.ts
```

The tests cover real incremental delivery before an upstream HTTP stream finishes, immediate connection status before the provider resolves, authored sources, fragmented UTF-8 and multiline framing, all three adapters, reasoning exclusion, quota-only fallback, no fallback after text, incomplete/malformed streams, byte/event/output limits, cancellation, redacted terminal errors, and downstream backpressure. Existing tests continue to cover admission controls and the legacy JSON path. These are local/synthetic tests, not evidence of provider account access, production proxy behavior, model quality, or paid live availability.

Official formats checked on 2026-10-21:

- [OpenAI Chat Completions streaming events](https://developers.openai.com/api/reference/resources/chat/subresources/completions/streaming-events) defines `delta.content`, optional usage chunks, refusal fields, and finish reasons.
- [Claude streaming Messages](https://platform.claude.com/docs/en/build-with-claude/streaming) defines text/thinking deltas, in-band errors, unknown future events, and `message_stop`.
- [MiniMax Anthropic compatibility](https://platform.minimax.io/docs/api-reference/text-anthropic-api) documents `stream:true`, `text_delta`/`thinking_delta`, the existing endpoint, and Flash effort control. Its [OpenAI compatibility documentation](https://platform.minimax.io/docs/api-reference/text-openai-api) separately documents streaming content and reasoning fields; this adapter continues using the Anthropic format.

### One authorized live Sonnet smoke

At 2026-10-20 20:39 UTC (2026-10-21 in Tokyo), one explicitly authorized call used the real handler over loopback HTTP and the production context builder. The requested and upstream-reported model were both `claude-sonnet-5-5`, with medium effort, a 4,096-token completion ceiling, and the existing 45-second deadline. The test asked for about 80 words and received 89 visible words. Exactly one provider request ran, with zero retries and zero fallbacks.

| Measurement | Elapsed time from local POST |
| --- | --- |
| Initial connection status | 36 ms |
| First visible text | 5,427 ms |
| Explicit completion | 6,459 ms |

The answer streamed visibly for 1,032 ms before completion. These measurements include local request/context handling and the real provider network round trip; they exclude browser rendering. They establish one successful incremental Sonnet response, not general latency, model quality, production proxy behavior, or fallback account availability. The sanitized local artifact is `out/observatory-qa/sonnet-streaming-smoke.json`; it contains metrics and visible answer text, with no credentials or hidden reasoning. The manual helper is `server/observatory/streaming-smoke.ts`, requires `--run-one-paid-call`, enforces a one-request guard, and refuses to reuse its existing output artifact.

### Browser streaming verification

`node --import tsx tools/observatory/streaming-browser-test.ts` runs against `http://localhost:5188/explore/#/guide` with Chrome for Testing (`channel:chromium`). It installs a controlled local browser stream, making zero provider requests. The passing run verified visible text before completion, heading/bold/list/quote/code/citation rendering, escaped raw HTML, Stop cancellation with an unfinished label and preserved question, fresh-conversation reset, and exclusion of prior or cancelled answers after reset. There were no browser runtime errors. Evidence is saved under `out/observatory-qa/streaming-browser.json`, `streaming-desktop.png`, and `streaming-partial.png`.

The browser transport parser also enforces its 256 KiB byte bound while reading legacy JSON successes and non-2xx JSON errors, cancelling oversized streams before parsing them. It validates legacy response objects before rendering. Neither compatibility path can bypass the transport byte limit by omitting the NDJSON content type.
