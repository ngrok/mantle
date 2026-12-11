import {
	type ChatEvent,
	ChatLimitError,
	type ChatPlan,
	type ChatRefusal,
	ChatRefusalError,
	type Respond,
} from "~/features/chat";

/** A tool call the mock streams, with the result it returns. */
type MockTool = { name: string; args: unknown; result: unknown; failed?: boolean };

/** A question that only reads the account, so every permission level answers it the same. */
type ReadScenario = {
	kind: "read";
	match: RegExp;
	/** `null` for an answer the dashboard can stream today: text only, with no reasoning. */
	reasoning: string | null;
	/**
	 * `null` for a dashboard answer: its tools run on the server and show only as
	 * a pause between two paragraphs.
	 */
	tool: MockTool | null;
	answer: string;
};

/** A request to change the account, so the permission level decides what happens. */
type ChangeScenario = {
	kind: "change";
	match: RegExp;
	reasoning: string;
	/** The read that finds what to change. */
	tool: MockTool;
	/** The text before the change runs or asks. */
	plan: string;
	/** The change in one line, for the approval request. */
	change: string;
	/** Why the change needs care. `null` marks a safe change that Auto makes itself. */
	risk: string | null;
	write: MockTool;
	/** The text after the change runs. */
	done: string;
};

const overview: ReadScenario = {
	kind: "read",
	match: /overview/i,
	reasoning:
		"The user wants an overview. Read the plan, the endpoints, the domains, and the agents, then flag what needs attention.",
	tool: {
		name: "get_account_overview",
		args: {},
		result: { plan: "Pay-as-you-go", endpoints: 5, domains: 3, agents: 2 },
	},
	answer: `You're on the **Pay-as-you-go** plan, with 5 endpoints, 3 domains, and 2 agents. Three things need your attention:

- **The agent \`orders-vm\` is offline**, so \`https://orders.internal\` serves no traffic.
- **\`billing.acme-demo.com\` has no certificate yet.** ngrok issues it once the domain's CNAME record resolves.
- **Three endpoints have no Traffic Policy**, \`https://nimble-otter-1423.ngrok.app\` among them, so anyone can reach every path.`,
};

/** Also the read behind the near-limit scenarios, so their answer matches its tool result. */
const agentStatus: ReadScenario = {
	kind: "read",
	match: /agent/i,
	reasoning: "Read each agent's session and each endpoint's status, then flag anything down.",
	tool: {
		name: "list_agents",
		args: {},
		result: [
			{ hostname: "build-box", status: "connected" },
			{ hostname: "orders-vm", status: "disconnected", last_seen: "3 hours ago" },
		],
	},
	answer: `One of your two agents is offline:

| Agent | Status | Endpoint |
| --- | --- | --- |
| \`build-box\` | Connected | \`https://nimble-otter-1423.ngrok.app\` |
| \`orders-vm\` | Offline for 3 hours | \`https://orders.internal\` |

Sign in to \`orders-vm\` and start the agent again, and \`https://orders.internal\` comes back online.`,
};

/** The starters, in the order the mock matches them. A question that matches none gets the overview. */
const scenarios: ReadonlyArray<ReadScenario | ChangeScenario> = [
	overview,
	{
		kind: "change",
		match: /lock down/i,
		reasoning:
			"Read the endpoint's Traffic Policy, then write rules that allow /api/* from 203.0.113.0/24 and deny the rest.",
		tool: {
			name: "get_traffic_policy",
			args: { endpoint: "https://api.acme-demo.ngrok.app" },
			result: {
				endpoint: "https://api.acme-demo.ngrok.app",
				policy: { on_http_request: [{ actions: [{ type: "forward-internal" }] }] },
			},
		},
		plan: `\`https://api.acme-demo.ngrok.app\` forwards every request to \`https://orders.internal\`, so anyone can reach every path. This policy keeps that route, allows only requests to \`/api/*\` from \`203.0.113.0/24\`, and denies the rest:

\`\`\`yaml
on_http_request:
  - actions:
      - type: restrict-ips
        config:
          enforce: true
          allow:
            - 203.0.113.0/24
  - expressions:
      - "!req.url.path.startsWith('/api/')"
    actions:
      - type: deny
        config:
          status_code: 403
  - actions:
      - type: forward-internal
        config:
          url: https://orders.internal
\`\`\``,
		change: "Apply this Traffic Policy to https://api.acme-demo.ngrok.app",
		risk: "It applies to live traffic at once. A request from another IP, or to another path, gets a 403.",
		write: {
			name: "update_traffic_policy",
			args: {
				endpoint: "https://api.acme-demo.ngrok.app",
				actions: ["restrict-ips", "deny", "forward-internal"],
			},
			result: { endpoint: "https://api.acme-demo.ngrok.app", updated: true },
		},
		done: "Done. The policy is live on `https://api.acme-demo.ngrok.app`.",
	},
	{
		kind: "read",
		match: /plan limits/i,
		reasoning: "Read this billing period's usage, and compare each meter with its limit.",
		tool: {
			name: "get_usage",
			args: { period: "current" },
			result: { error: "permission_denied", message: "Only account admins can view billing." },
			failed: true,
		},
		answer:
			"I can't read your usage: your role can't view billing, so ngrok refused the request. Ask an account admin to check **Billing**, or to give your role access to it.",
	},
	{
		kind: "read",
		match: /failing/i,
		// Why no reasoning and no tool: this is what the dashboard assistant streams today.
		reasoning: null,
		tool: null,
		answer: `Requests to \`https://nimble-otter-1423.ngrok.app\` fail with **ERR_NGROK_8012**, 212 times in the last hour.

The agent is online, but it can't reach your app at \`localhost:3000\`. Your app has stopped, or it listens on another port. Check that it answers:

\`\`\`sh
curl http://localhost:3000
\`\`\`

If it listens on another port, start the agent with that port instead.`,
	},
	agentStatus,
	{
		kind: "change",
		match: /domain/i,
		reasoning:
			"Check for a reserved domain that points at the app. If there is none, reserve one, then show how to start the agent on it.",
		tool: {
			name: "list_domains",
			args: {},
			result: ["api.acme-demo.ngrok.app", "checkout.acme-demo.com", "billing.acme-demo.com"],
		},
		plan: "None of your domains serves your app on port 3000. A reserved domain keeps one URL each time you start ngrok, so I can reserve `app.acme-demo.ngrok.app` for it.",
		change: "Reserve app.acme-demo.ngrok.app",
		risk: null,
		write: {
			name: "reserve_domain",
			args: { domain: "app.acme-demo.ngrok.app" },
			result: { id: "rd_31xK", domain: "app.acme-demo.ngrok.app" },
		},
		done: `Done. \`app.acme-demo.ngrok.app\` is yours. Start the agent on it:

\`\`\`sh
ngrok http 3000 --url https://app.acme-demo.ngrok.app
\`\`\``,
	},
];

/** A short answer for the near-limit scenarios, which names no plan, so the plan-specific warning under it stands alone. */
const nearLimitAnswer =
	"Your endpoints are online, apart from `https://orders.internal`: its agent, `orders-vm`, has been offline for 3 hours.";

/**
 * The refusal scenarios, as a dashboard stream sends them: an RPC error with
 * an `x-ngrok-error-code`. Each matches the words of its prompt.
 */
const refusals: ReadonlyArray<{ match: RegExp; refusal: ChatRefusal }> = [
	{ match: /without the assistant/i, refusal: "AI_ASSISTANT_ENTITLEMENT_DENIED" },
	{ match: /unpaid/i, refusal: "AI_ASSISTANT_UNPAID_ACCOUNT_DENIED" },
	{ match: /suspended/i, refusal: "AI_ASSISTANT_SUSPENDED_ACCOUNT_DENIED" },
	{ match: /impersonat/i, refusal: "AI_ASSISTANT_IMPERSONATION_DENIED" },
	{ match: /another account/i, refusal: "AI_ASSISTANT_CONVERSATION_ACCOUNT_CONFLICT" },
	{ match: /too long/i, refusal: "SHIP_CHATBOT_CONVERSATION_HISTORY_TOO_LONG" },
	{ match: /out of time/i, refusal: "SHIP_CHATBOT_ANSWER_TIME_LIMIT_EXCEEDED" },
	{ match: /restarts/i, refusal: "SHIP_CHATBOT_RESTART_IN_PROGRESS" },
];

/** The plan a limit scenario names, or Pay-as-you-go when it names none. */
function planIn(question: string): ChatPlan {
	if (/hobbyist/i.test(question)) {
		return "hobbyist";
	}
	if (/free/i.test(question)) {
		return "free";
	}
	return /contract/i.test(question) ? "contract" : "paygo";
}

/**
 * An allowance under the warning line for each plan. Free and Hobbyist count
 * messages (20 and 100 a day); the paid plans run out of tokens first.
 */
const lowAllowance = {
	free: { plan: "free", remaining: 0.1, messagesLeft: 2 },
	hobbyist: { plan: "hobbyist", remaining: 0.1, messagesLeft: 10 },
	paygo: { plan: "paygo", remaining: 0.15, messagesLeft: 412 },
	contract: { plan: "contract", remaining: 0.15, messagesLeft: 1650 },
} as const satisfies Record<ChatPlan, { plan: ChatPlan; remaining: number; messagesLeft: number }>;

/**
 * What the mock server remembers between requests, as a real one does: the
 * message each proposed change answers, the messages whose change ran, so a
 * retry never runs a change twice at any level, when each daily refusal
 * lifts, and the account's burst window.
 */
const server = {
	/** Each approval id, with the message it answers and the change it proposed. */
	proposed: new Map<string, { turn: string; scenario: ChangeScenario }>(),
	/** Each message whose change runs now: the attempt's signal, and a promise that settles when it ends or aborts. */
	running: new Map<string, { signal: AbortSignal; done: Promise<undefined> }>(),
	applied: new Set<string>(),
	/** The messages that showed the daily limit, so a retry of one does not move the reset. */
	dailyMessages: new Set<string>(),
	/** The account's daily refusal, which holds for every message until it resets. */
	daily: null as { plan: ChatPlan; resetsAt: number } | null,
	burstMessages: new Set<string>(),
	burstUntil: 0,
	/** The messages a restart refused once, so a retry of one answers, as after a real restart. */
	restarted: new Set<string>(),
};

/** Starts the mock account over, as the demo's scenarios do. A new conversation keeps it. */
export function resetMockAccount() {
	server.proposed.clear();
	server.running.clear();
	server.applied.clear();
	server.dailyMessages.clear();
	server.daily = null;
	server.burstMessages.clear();
	server.burstUntil = 0;
	server.restarted.clear();
}

/**
 * Runs the change that answers message `turn`, once. Why the record right
 * before the success: a canceled request runs nothing, and a stream that
 * closes after the success never runs the change again.
 */
async function* writeOnce(
	turn: string,
	scenario: ChangeScenario,
	{ signal, drops = false }: { signal: AbortSignal; drops?: boolean },
): AsyncGenerator<ChatEvent> {
	// Why wait: a retry can start before the attempt it replaced lets go of the turn, and only
	// that attempt's outcome says whether the change ran. A canceled attempt never commits, so its
	// abort frees the turn, even when no one pulls its stream again to run its `finally`.
	for (
		let held = server.running.get(turn);
		held != null && !held.signal.aborted;
		held = server.running.get(turn)
	) {
		await until(held.done, signal);
	}
	signal.throwIfAborted();
	if (server.applied.has(turn)) {
		yield* alreadyLive(signal);
		return;
	}
	// Why the constructor: `Promise.withResolvers` is newer than mantle's Safari 16.4 floor.
	let release: ((value: undefined) => void) | undefined;
	const claim = {
		signal,
		done: new Promise<undefined>((resolve) => {
			release = resolve;
			signal.addEventListener("abort", () => resolve(undefined), { once: true });
		}),
	};
	server.running.set(turn, claim);
	try {
		const { write } = scenario;
		yield { type: "tool-start", id: "call-2", name: write.name, args: write.args };
		await wait(700, signal);
		// Why the check: a request canceled during the call never commits the change.
		signal.throwIfAborted();
		server.applied.add(turn);
	} finally {
		// Why the check: a retry can hold the turn by now, once this attempt aborted.
		if (server.running.get(turn) === claim) {
			server.running.delete(turn);
		}
		release?.(undefined);
	}
	yield { type: "tool-end", id: "call-2", result: scenario.write.result };
	yield* say(scenario.done, { signal, drops });
}

/** Says a change already ran, in place of running it again. */
function alreadyLive(signal: AbortSignal): AsyncGenerator<ChatEvent> {
	return say("That change is already live, so I didn't make it again.", { signal });
}

/** Waits for `promise`, and rejects when the request aborts, or already has. */
function until(promise: Promise<undefined>, signal: AbortSignal): Promise<undefined> {
	return Promise.race([
		promise,
		new Promise<never>((_, reject) => {
			signal.throwIfAborted();
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });
		}),
	]);
}

/** Waits like a network chunk, and rejects when the request aborts, or already has. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(signal.reason);
			return;
		}
		const onAbort = () => {
			clearTimeout(timer);
			reject(signal.reason);
		};
		const timer = setTimeout(() => {
			signal.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		signal.addEventListener("abort", onAbort, { once: true });
	});
}

/** Splits text into word-sized deltas that keep their spaces and line breaks. */
function deltas(text: string): string[] {
	return text.match(/\S+\s*|\s+/g) ?? [];
}

async function* think(reasoning: string, signal: AbortSignal): AsyncGenerator<ChatEvent> {
	for (const text of deltas(reasoning)) {
		await wait(25, signal);
		yield { type: "reasoning", text };
	}
}

async function* call(
	tool: MockTool,
	{ id, signal }: { id: string; signal: AbortSignal },
): AsyncGenerator<ChatEvent> {
	yield { type: "tool-start", id, name: tool.name, args: tool.args };
	await wait(700, signal);
	yield { type: "tool-end", id, result: tool.result, failed: tool.failed === true };
}

/** Streams text. With `drops`, the stream throws a third of the way in, as a lost connection would. */
async function* say(
	answer: string,
	{ signal, drops = false }: { signal: AbortSignal; drops?: boolean },
): AsyncGenerator<ChatEvent> {
	const words = deltas(answer);
	for (const [index, text] of words.entries()) {
		if (drops && index === Math.floor(words.length / 3)) {
			throw new Error("The connection to the model dropped.");
		}
		await wait(30, signal);
		yield { type: "text", text };
	}
}

/**
 * A stand-in for the chat endpoint. It matches the question to a starter and
 * streams reasoning, a tool call, and a Markdown answer. A request to change
 * the account follows the permission level: Read only blocks it, Ask for
 * approval asks first, and Auto makes a safe change itself and asks before a
 * risky one. An approved change streams as a new answer. A message that
 * contains "disconnect" drops the stream partway, as a lost connection would.
 * A message that asks for a "refusal" throws `ChatRefusalError` with the code
 * its words name, as an RPC error with `x-ngrok-error-code` would.
 * The limit scenarios name what they show: "burst limit" and "daily limit"
 * refuse the message at once, and "near the daily limit" answers and then
 * reports a low allowance. Each reads the plan from "Free", "Hobbyist", or
 * "contract" in the message, and is Pay-as-you-go when none is named.
 * The real endpoint sends the messages to a model through the ngrok.ai
 * gateway, which routes the inference.
 *
 * The mock follows docs/chat-streaming.md. The dashboard assistant streams only
 * text today. Tool calls, `approval`, and `blocked` are planned in DXP-286, and
 * `allowance` and `ChatLimitError` in DXP-363. Reasoning comes from the
 * playground's providers.
 */
export const mockRespond: Respond = async function* ({
	messages,
	permission,
	signal,
}): AsyncGenerator<ChatEvent> {
	// Why first: a canceled request changes no server state, not even the burst window.
	signal.throwIfAborted();
	// Why: a newer turn that carries a proposal as denied voids it here too, so an older copy
	// of the conversation cannot approve it later.
	for (const message of messages) {
		if (message.from === "assistant" && message.request?.type === "approval") {
			if (message.request.decision === "denied") {
				server.proposed.delete(message.request.id);
			}
		}
	}
	const asked = messages.findLast((message) => message.from === "user");
	const question = asked?.text ?? "";
	const plan = planIn(question);
	const nearLimit = /near the daily limit/i.test(question);
	const scenario = nearLimit
		? agentStatus
		: (scenarios.find((candidate) => candidate.match.test(question)) ?? overview);
	const drops = /disconnect/i.test(question);

	// Why before the limits: the server checks who may ask before it counts the message.
	const refused = /refusal/i.test(question)
		? refusals.find((candidate) => candidate.match.test(question))
		: undefined;
	const restart = refused?.refusal === "SHIP_CHATBOT_RESTART_IN_PROGRESS";
	if (refused != null && !(restart && asked != null && server.restarted.has(asked.id))) {
		await wait(400, signal);
		if (restart && asked != null) {
			server.restarted.add(asked.id);
		}
		throw new ChatRefusalError(refused.refusal);
	}
	// Why for the account: a limit holds for every message, and a retry of the message that
	// showed it answers once it lifts, so each scenario message starts its limit only once.
	// Why the records after the wait: a request canceled in flight leaves the account as it was.
	const now = new Date();
	const startsBurst =
		asked != null &&
		!nearLimit &&
		/burst limit/i.test(question) &&
		!server.burstMessages.has(asked.id);
	if (startsBurst || now.getTime() < server.burstUntil) {
		await wait(400, signal);
		if (startsBurst) {
			server.burstMessages.add(asked.id);
			server.burstUntil = now.getTime() + 60_000;
		}
		throw new ChatLimitError({ type: "burst" });
	}
	const startsDaily =
		asked != null &&
		!nearLimit &&
		/daily limit/i.test(question) &&
		!server.dailyMessages.has(asked.id);
	// Why a local copy: another request can replace the account's limit during the wait.
	const daily = startsDaily
		? {
				plan,
				resetsAt: Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
			}
		: server.daily;
	if (daily != null && now.getTime() < daily.resetsAt) {
		await wait(400, signal);
		if (startsDaily) {
			server.dailyMessages.add(asked.id);
			server.daily = daily;
		}
		throw new ChatLimitError({
			type: "daily",
			plan: daily.plan,
			resetsAt: new Date(daily.resetsAt),
		});
	}

	// Why: the messages end with an answer only after the person approves its change.
	const approved = messages.at(-1);
	if (approved?.from === "assistant") {
		const request = approved.request;
		// Why: only a change this server proposed for this message, and the person approved, runs.
		const proposal = request?.type === "approval" ? server.proposed.get(request.id) : undefined;
		if (
			asked == null ||
			request?.type !== "approval" ||
			request.decision !== "approved" ||
			proposal?.turn !== asked.id
		) {
			throw new Error("The server has no approved change with this id.");
		}
		// Why the stored change: the server runs what the person approved, not what the text says now.
		const approvedChange = proposal.scenario;
		// Why the record first: a change that already ran reports itself at any level.
		if (server.applied.has(asked.id)) {
			yield* alreadyLive(signal);
			return;
		}
		// Why the level next: the server checks it when it runs the change, not when it asked.
		if (permission === "read-only") {
			yield { type: "blocked", change: approvedChange.change };
			return;
		}
		yield* writeOnce(asked.id, approvedChange, { signal, drops });
		return;
	}

	if (scenario.reasoning != null) {
		yield* think(scenario.reasoning, signal);
	}
	if (scenario.tool != null) {
		yield* call(scenario.tool, { id: "call-1", signal });
	}

	if (scenario.kind === "read" && scenario.tool == null) {
		// Why the pause: the dashboard's tools run on the server, between two paragraphs.
		const [first = "", ...rest] = scenario.answer.split("\n\n");
		yield* say(first, { signal, drops });
		await wait(1500, signal);
		yield* say(`\n\n${rest.join("\n\n")}`, { signal });
		return;
	}
	if (scenario.kind === "read") {
		yield* say(nearLimit ? nearLimitAnswer : scenario.answer, { signal, drops });
		if (nearLimit) {
			yield { type: "allowance", allowance: lowAllowance[plan] };
		}
		return;
	}

	yield* say(scenario.plan, { signal, drops });
	if (asked == null) {
		return;
	}
	yield* say("\n\n", { signal });
	// Why first: a retry of a turn whose change ran, at any level, must not offer or run it again.
	if (server.applied.has(asked.id)) {
		yield* alreadyLive(signal);
	} else if (permission === "read-only") {
		yield { type: "blocked", change: scenario.change };
	} else if (permission === "auto" && scenario.risk == null) {
		yield* writeOnce(asked.id, scenario, { signal });
	} else {
		// Why: a request canceled at the last yield must not leave an approval on the server.
		signal.throwIfAborted();
		// Why: one live proposal for each message, so a retry voids the one it replaces, even one
		// the person denied in a history the server never received.
		for (const [stale, proposal] of server.proposed) {
			if (proposal.turn === asked.id) {
				server.proposed.delete(stale);
			}
		}
		const id = crypto.randomUUID();
		server.proposed.set(id, { turn: asked.id, scenario });
		yield { type: "approval", id, change: scenario.change, risk: scenario.risk };
	}
};
