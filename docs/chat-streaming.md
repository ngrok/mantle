# Chat streaming

This file is the contract between mantle's chat parts (`Chat`, `Message`, `Work`, `Reasoning`, `ToolCall`,
`PromptInput`) and the chats that use them. Mantle cannot run a real model, so its demos and tests use a mock.
A mock can show a state that no real stream can reach. This file says what a real stream sends, so a design
stays on what ships.

[chat-states.md](./chat-states.md) lists what the chat shows in each state. Read both before you change `apps/www/app/features/chat*.ts*`, the assistant recipe, or a chat part's streaming
behavior.

## Sources

The facts come from `ngrok-private/frontend` at `e32d7da8` and from the Linear tickets named below. When a
dashboard stream changes, update this file first, then the mock.

| App                                         | Transport                                                                                         | What arrives                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Dashboard assistant (`apps/dashboard`)      | Connect server-streaming RPC `DashAIAssistantService.StreamMessage`, through the BFF `rpx` proxy. | `textDelta`, `paragraphBreak`, `keepalive`, `done`, or an RPC error.           |
| AI Gateway playground (`apps/ai-dashboard`) | `fetch` of SSE from the gateway (`chat/completions`, `messages`, or `responses`).                 | Text deltas, reasoning deltas, images, audio, or an error event or HTTP error. |

Neither app uses the Vercel AI SDK. Neither app parses a tool call today.

## Events

`ChatEvent` in `apps/www/app/features/chat.ts` is mantle's event model. Each event has a status:

- **Today:** a dashboard stream sends it now.
- **Planned:** a ticket decides it. The design may use it. The mock must name the ticket.
- **Not tenable:** no stream sends it and no ticket plans it. A design must not depend on it.

| Event        | Dashboard assistant                                     | Playground                                              | Status                  |
| ------------ | ------------------------------------------------------- | ------------------------------------------------------- | ----------------------- |
| `text`       | `textDelta`. `paragraphBreak` arrives as `"\n\n"`.      | Text deltas from each dialect.                          | Today                   |
| `reasoning`  | None.                                                   | Reasoning deltas. A duration is measured by the client. | Today (playground only) |
| `tool-start` | None. Tools run on the server and show only as a pause. | None.                                                   | Planned (DXP-286)       |
| `tool-end`   | None.                                                   | None.                                                   | Planned (DXP-286)       |
| `approval`   | None.                                                   | None.                                                   | Planned (DXP-286)       |
| `blocked`    | None.                                                   | None.                                                   | Planned (DXP-286)       |
| `allowance`  | None.                                                   | None.                                                   | Planned (DXP-363)       |

## Order in one answer

A producer (a server or a mock) sends one answer's events in this order. A consumer (`applyChatEvent`, the
view) accepts reasoning, text, and tool calls in any interleaving, because a provider can break rules 1 and 2.
It ignores a `tool-end` with no `tool-start` before it, so a producer must keep rule 3.

1. Reasoning comes first. The playground appends reasoning that arrives after text, and keeps the duration it
   measured from the first reasoning delta to the first text. So the work line names the step that arrived last, not the first one.
2. Text and tool calls interleave. The dashboard sends text, a pause while tools run, `"\n\n"`, then more
   text. Show text before a tool call and more text after it.
3. Each `tool-end` names a `tool-start` id, and each `tool-start` has an id new in the answer. Each started call
   ends, unless the stream stops or fails.
4. `approval` or `blocked` is the last answer event. Nothing but `allowance` follows it.
5. `allowance` comes last, after the answer.

`contractBreaks` in `apps/www/app/features/chat-mock.test.ts` checks rules 3 to 5 and rule 1 for each mock
answer.

## Rate and timing

- **Deltas have no fixed size.** A provider sends a token, a word, or a paragraph. The dashboard mock sends
  whole paragraphs. A view must render the same for each size. `Markdown` renders at most once per frame.
- **No client throttles.** Each event updates state. Keep the cost of each event small: an event must not
  re-render a finished answer.
- **The first event can take seconds.** Show `Message.Pending` from the send until the answer ends. While a step runs, the work line names the step in its place, so only one marker shows.
- **Tools pause the text.** The dashboard sends `keepalive` every 15 seconds while tools run, and its client
  aborts after 45 seconds with no event. Keep `Message.Pending` under text that already arrived, unless a
  step names itself in the work line.
- **`respond` owns the wire.** `useChat` sees no wire end marker and no `keepalive`, and it counts a normal
  return as a finished answer. So the adapter returns only when the stream ends as that app's client
  accepts. A dashboard adapter returns only on wire `done`, throws when the stream ends before it, and
  throws after 45 seconds with no raw event, keepalives included. A gateway adapter returns on `[DONE]` or
  on the end of the SSE body, as the playground does, and has no stall timer.
- **A mock waits like a network.** Word-sized deltas about 30ms apart and a tool call of about 700ms are
  inside what real streams send. A mock must not depend on a delta size or a fixed timing.

## Answer states

| State       | How it starts                                         | What the view shows                                                            |
| ----------- | ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `streaming` | The send. The client makes the empty answer at once.  | `Message.Pending`, or the work line while a step runs; the text as it arrives. |
| `done`      | The stream ends with no error.                        | The answer and its actions. No text, reasoning, or request counts as failed.   |
| `stopped`   | `stop`, or a new message sent mid-answer.             | The text so far, and "You stopped this answer."                                |
| `failed`    | The stream throws, or a dashboard stream ends early.  | The text so far, and an alert with Retry.                                      |
| `limited`   | `respond` throws `ChatLimitError` (planned, DXP-363). | No answer; the limit notice.                                                   |

There is no `submitted` state between the send and the first event.

## Stop, retry, and abort

- `stop` aborts the request, keeps the text, and marks running tools `interrupted`. On the dashboard, the
  abort reaches the server and ends the turn only when the request sends `x-ngrok-cancelable-rpc: 1`:
  without it, the `rpx` proxy does not pass the abort upstream. The client ignores events that arrive after it.
- `retry` sends the same history again in place of the last answer. A retry is a new request, so the server
  must make it safe: see [Changes](#changes-and-approvals). One retry sends nothing: when the level blocked a
  change at its approval, `retry` sets that approval back to pending, and only a new approval sends its id.
- No stream resumes. A reload loses an answer in flight.

## Errors and limits

- The dashboard picks the notice from the `x-ngrok-error-code` header, never from the server's message: plan
  entitlement, unpaid or suspended account, impersonation, a conversation from another account, conversation
  too long, answer time limit, restart, and a generic failure. Each has its own copy and action.
- `respond` reads the header once and throws `ChatRefusalError` with a code that `ChatRefusal` lists.
  `useChat` ends the answer as `failed` and keeps the code in `refusal`. Any other error ends it as `failed`
  with `refusal: null`, the generic notice. Only a restart and a generic failure offer Retry, because a retry
  meets every other refusal again. A conversation that is too long, or from another account, offers a new
  conversation.
- **Limits (planned, DXP-362 and DXP-363):** a `ResourceExhausted` error carries the limit (daily or burst),
  the plan, the reset time, and the share left. The client throws `ChatLimitError`. The daily limit resets at
  00:00 UTC. The burst limit is 10 turns a minute for each account.
- **Allowance (planned, DXP-363):** the server reports the share left before the limit. The transport is not
  decided, so `allowance` is an event at the end of the answer. It belongs to the account, not to the answer:
  a new conversation keeps it.

## Changes and approvals

Planned in DXP-286. Connect in the browser cannot send on an open stream, so:

1. The answer streams its plan, then ends the turn with `approval`. The request has a server `id`.
2. The person decides after the turn ends. An approval is a new request that carries the `id`.
3. The server checks the permission level again when it runs the change, not when it asked.
4. The server runs each `id` once. A retry after a dropped connection reports the change, and does not make it
   again.
5. A new message in place of a decision denies the request.

Read only ends the turn with `blocked`. Auto runs a safe change in the same turn, and still asks before a risky
one.

## Rules for mocks and tests

- A mock sends only the events in [Events](#events), in the order in [Order in one answer](#order-in-one-answer).
- A mock that shows a planned event names its ticket in a comment.
- A mock keeps the server's state that a real server keeps: the changes it proposed, the writes it ran (by
  approval `id`, or by the message an Auto write answered), and the account's burst window.
- A mock records a write before it reports the write's success, so a stream that closes after the success
  never runs the write twice.
- A mock shows at least one answer that the dashboard streams today: text, a silent pause while tools run, then
  `"\n\n"` and more text, with no reasoning and no tool rows.
- A test of the view drives it with these events, not with state a stream cannot reach.
