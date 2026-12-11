# Chat states

This file is the build spec for an assistant chat built on mantle's parts (`Chat`, `Message`, `Work`,
`Reasoning`, `ToolCall`, `PromptInput`). It lists each state the chat can reach: what triggers it in a real
stream, what the person sees, what they can do, and how to check it.

**Brief for an agent:** build the chat with mantle's parts and the
[assistant recipe](../apps/www/app/docs/recipes/assistant.mdx). Handle every state below. Read
[docs/chat-streaming.md](./chat-streaming.md) first: it says what each stream sends. Do not design for a
signal marked **not tenable**. A **planned** signal has a ticket; build its state, and keep the chat
correct while the signal never arrives.

## Keep it in sync

This file must match the code. Change it in the same commit as the behavior it describes.
[chat-states.test.ts](../apps/www/app/features/chat-states.test.ts) fails when:

- a scenario in the demo's Scenarios menu has no **Scenario** line here, or a **Scenario** line names none;
- a refusal code that `useChat` knows has no entry here, or an entry names an unknown code;
- a **Copy** string here is not in [chat-view.tsx](../apps/www/app/features/chat-view.tsx).

Each entry gives the **Signal** that triggers the state and its status (today, planned, or not tenable),
the **Copy** the person sees, the **Behavior** (actions, focus, and what a screen reader hears), and
**Checks** an agent can verify. **Scenario** names the demo's Scenarios menu entry that shows it.

## Signals for each app

| Signal                        | Dashboard assistant   | AI Gateway playground |
| ----------------------------- | --------------------- | --------------------- |
| Text and paragraph breaks     | Today                 | Today                 |
| Reasoning                     | Not tenable           | Today                 |
| Tool calls, approval, blocked | Planned (DXP-286)     | Not tenable           |
| Allowance and limits          | Planned (DXP-362/363) | Not tenable           |
| Refusal codes                 | Today                 | Not tenable           |

The demo's answers show reasoning and tool calls so one page covers every part. A dashboard build must read
well with text alone: the work line and `Work` render only when a step arrived.

## The conversation

### Empty conversation

- **Signal:** no messages. Not a stream state.
- **Copy:** "What are you working on?", "The assistant reads your account. It never changes anything.", "The assistant reads your account. It never changes anything without asking.", "The assistant reads your account. It makes safe changes itself and asks before risky ones."
- **Behavior:** the description is the promise of the picked permission level. Six starter cards each put
  their prompt in the composer to edit and send; they do not send. While a daily limit holds, no starters
  show.
- **Checks:** picking a starter fills the field and keeps focus able to reach Send; at the daily limit, no
  starter renders.

### An answer that streams

- **Scenario:** Read the account
- **Signal:** `text` today. Reasoning is playground only, and the tool call is planned (DXP-286).
- **Copy:** "Thinking…", "Running ", "Thought for ", "ran "
- **Behavior:** `Message.Pending` reads "Thinking…" and pulses from the send until the answer ends. While a
  step runs, before or after text, the work line ("Running get_account_overview…" or "Thinking…") stands in
  for it, so only one marker shows. Each step's line is its own element, so a translated page survives the
  swap. `Work` stays closed; once the answer ends, its line sums up the work, such
  as "Thought for 1 second, ran 1 tool". An answer that ends on reasoning, or has reasoning and no text,
  still sums up its reasoning time and ends as done. The tool name in the line has `translate="no"`. `Chat.Root`
  announces "Answering…" and then "Answer ended.".
- **Checks:** exactly one pulsing marker at a time; the work trigger has `aria-expanded="false"` while it
  streams; under reduced motion nothing animates.

### A text-only answer, as the dashboard sends it

- **Signal:** `textDelta`, a pause while server tools run, `paragraphBreak`, more text, `done`. Today.
- **Behavior:** no `Work` renders. The pause keeps `Message.Pending` under the first paragraph. The starter
  "Why are requests to my endpoint failing?" streams this shape.
- **Checks:** no element with `data-slot~=work` in the answer.

### A tool call that fails

- **Scenario:** A tool call fails
- **Signal:** `tool-end` with `failed: true`. Planned (DXP-286).
- **Copy:** "failed"
- **Behavior:** the work line adds "1 failed". Inside `Work`, the row reads "Ran `get_usage`", and `ToolCall`
  shows its state word, Failed, in the danger color, with the error as its result. The answer goes on.
- **Checks:** the tool trigger's accessible name includes "Failed".

### The connection drops

- **Scenario:** The connection drops
- **Signal:** the stream throws. On the dashboard, also a stream that ends before `done` or sends nothing
  for 45 seconds. Today. A dashboard `respond` turns those two into a throw: it returns only on wire
  `done`, and its 45-second timer restarts on every raw event, keepalives included. A gateway `respond`
  returns on `[DONE]` or on the end of the SSE body.
- **Copy:** "The answer stopped partway", "The assistant couldn't answer", "Retry to ask again."
- **Behavior:** the answer keeps its text and ends as failed, under an alert with `role="alert"`. With no
  visible text, the title is "The assistant couldn't answer". An answer that ends with no visible text, no
  reasoning, and no request also counts as failed, and offers nothing to copy. Retry streams a new answer from the same messages, and focus moves to the field.
- **Checks:** running tools read "Interrupted"; the work line counts them as interrupted.

### Stop

- **Signal:** the person presses Stop. On the dashboard, the abort reaches the server only when the request
  sends `x-ngrok-cancelable-rpc: 1`. Today.
- **Copy:** "You stopped this answer.", "interrupted"
- **Behavior:** the answer keeps its text; running tools end as interrupted. Events after the abort are
  ignored. A new message sent mid-answer stops it the same way.
- **Checks:** after Stop, no event changes the answer.

### Retry

- **Signal:** the person presses Retry. A retry is a new request with the same history. Today.
- **Behavior:** Retry shows on the last answer only, and not while it streams. It cancels any stream in
  flight. One retry sends nothing: see [Read only blocks a change](#read-only-blocks-a-change).
- **Checks:** the retried request's messages end with the same message as before: the user's question, or
  the approved request whose write it retries.

### New chat

- **Signal:** the person presses New chat. Not a stream state.
- **Behavior:** drops every message and the stream in flight, and empties the composer. The account's
  allowance and daily limit stay.
- **Checks:** after New chat at the daily limit, the composer stays locked and no starters show.

## Changes and approvals

The server decides. The client only reports the permission level and the person's decision. Connect cannot
send on an open stream, so a decision goes in a new request, after the turn ends.

### Ask before a change

- **Scenario:** Ask before a change
- **Signal:** `approval` as the last answer event. Planned (DXP-286).
- **Copy:** "Needs your approval", "Approve", "Deny", "You approved this change.", "You didn't approve this change, so nothing changed."
- **Behavior:** the card shows once the turn ends, never while it streams: the change, its risk with a
  warning icon, and Approve and Deny. Approve streams a new answer that makes the change as its own tool
  call. Deny changes nothing. Either way the card becomes one line, and focus moves to the field. A new
  message that skips the decision counts as denied.
- **Checks:** no Approve button while the answer streams; a denied or skipped id never runs on the server.

### Auto asks before a risky change

- **Scenario:** Auto asks before a risky change
- **Signal:** `approval`, as above, sent in Auto because the server judged the change risky. Planned
  (DXP-286).
- **Behavior:** the same as [Ask before a change](#ask-before-a-change).

### Auto makes a safe change

- **Scenario:** Auto makes a safe change
- **Signal:** `tool-start` and `tool-end` for the write, then text. Planned (DXP-286).
- **Behavior:** no card. The write shows as a tool row. A retry of the turn says the change is already live,
  and never runs it twice.
- **Checks:** two retries in a row run the write once.

### Read only blocks a change

- **Scenario:** Read only blocks a change
- **Signal:** `blocked` as the last answer event. Planned (DXP-286).
- **Copy:** "Read only can't make changes", "Switch to Ask for approval, and the assistant asks before it makes this change.", "Switch to Ask for approval"
- **Behavior:** the button shows once the turn ends. It sets the level to Ask for approval and asks again.
  In the scenario, the change was blocked at the question: the switch sends a new request, focus moves to
  the field, and the new answer asks for approval. A change can also be blocked at its approval: it was
  proposed in Ask, and the person switched the picker to Read only before pressing Approve. Then the switch
  sends nothing: the approval returns to pending, the answers before it stay, and focus moves to Approve.
- **Checks:** in the scenario, the switch calls `respond` once more, with Ask. When blocked at an approval,
  focus is on Approve and `respond` was not called again.

## Limits and allowance

All of this is planned in DXP-362 and DXP-363. Limits belong to the account, not to one answer, so a new
conversation keeps them.

### Near the daily limit

- **Scenario:** Near the daily limit, Pay-as-you-go
- **Scenario:** Near the daily limit, Free
- **Signal:** `allowance` after the answer, with a fifth or less left.
- **Copy:** "left today", "You've used most of today's assistant allowance"
- **Behavior:** a muted line above the composer. Free and Hobbyist read "N messages left today"; the paid
  plans read the qualitative sentence, with no number. It sits in a `role="status"` region that stays mounted, so a screen reader announces it, and the
  field's `aria-describedby` points at it. It lifts at 00:00 UTC.
- **Checks:** the status region exists before the warning arrives.

### Daily limit

- **Scenario:** Daily limit, Pay-as-you-go
- **Scenario:** Daily limit, Free or Hobbyist
- **Scenario:** Daily limit, contract
- **Signal:** `ResourceExhausted` with the daily limit; `respond` throws `ChatLimitError`.
- **Copy:** "You've used today's assistant messages", "You've used today's assistant allowance", "Upgrade your plan", "contact us", "To raise your limit, contact your ngrok account manager.", "No answer: this message came after the day's assistant allowance ran out."
- **Behavior:** the answer keeps no text, work, or card. The composer and Send lock. A warning notice above
  the composer names the reset as a local date and time ("on Dec 12 at 1:00 AM") and the plan's action. If
  the field had focus, the notice takes it, so Tab reaches its link next. The lock lifts at the reset time.
- **Checks:** focus is on the notice; on Free, Hobbyist, and Pay-as-you-go, Tab reaches the plan's link (the
  contract notice has none); New chat keeps the lock.

### Burst limit

- **Scenario:** Burst limit
- **Signal:** `ResourceExhausted` with the burst limit (10 turns a minute).
- **Copy:** "Wait a moment and try again", "You sent several messages in the last minute."
- **Behavior:** an alert under the answer, and Retry. The composer stays open.

## Refusals

The dashboard refuses a message with an RPC error whose `x-ngrok-error-code` header holds the code. Today.
`respond` reads the header once and throws `ChatRefusalError`; the answer ends as failed and keeps the code
in `refusal`. No notice shows the server's message. Retry shows only after a restart or a generic failure,
because every other refusal comes back on retry.

### Plan without the assistant

- **Scenario:** Plan without the assistant
- **Signal:** `AI_ASSISTANT_ENTITLEMENT_DENIED`
- **Copy:** "Your plan doesn't include the assistant", "Upgrade your plan"

### Unpaid account

- **Scenario:** Unpaid account
- **Signal:** `AI_ASSISTANT_UNPAID_ACCOUNT_DENIED`
- **Copy:** "This account is suspended for non-payment", "Pay the outstanding bill"

### Suspended account

- **Scenario:** Suspended account
- **Signal:** `AI_ASSISTANT_SUSPENDED_ACCOUNT_DENIED`
- **Copy:** "This account is suspended", "support@ngrok.com"

### Impersonating a user

- **Scenario:** Impersonating a user
- **Signal:** `AI_ASSISTANT_IMPERSONATION_DENIED`
- **Copy:** "The assistant isn't available while you impersonate a user"

### Conversation from another account

- **Scenario:** Conversation from another account
- **Signal:** `AI_ASSISTANT_CONVERSATION_ACCOUNT_CONFLICT`
- **Copy:** "This conversation belongs to another account", "Start a new conversation"
- **Behavior:** the button starts a new conversation and focuses the field. The dashboard may instead reload
  into the current account and show nothing.

### Conversation too long

- **Scenario:** Conversation too long
- **Signal:** `SHIP_CHATBOT_CONVERSATION_HISTORY_TOO_LONG`
- **Copy:** "This conversation is too long for the assistant", "Start a new conversation to keep going."
- **Behavior:** offers Start a new conversation, and no Retry.

### Answer ran out of time

- **Scenario:** Answer ran out of time
- **Signal:** `SHIP_CHATBOT_ANSWER_TIME_LIMIT_EXCEEDED`
- **Copy:** "The assistant ran out of time", "Ask a narrower question."

### Assistant restarted

- **Scenario:** Assistant restarted
- **Signal:** `SHIP_CHATBOT_RESTART_IN_PROGRESS`
- **Copy:** "The assistant restarted before it finished", "Retry to get the full answer."
- **Behavior:** the only refusal that offers Retry. In the demo, a retry of the same message answers, as
  after a real restart.

## Not tenable

No stream sends these, and no ticket plans them. Do not design for them.

- Approving or denying while the answer streams: Connect cannot send on an open stream.
- Resuming an answer after a reload or a dropped connection.
- Reasoning in the dashboard assistant.
- An allowance kept per answer: it belongs to the account.
- Tool calls, approvals, limits, or refusal codes in the AI Gateway playground.
- Showing the server's error message to the person.
