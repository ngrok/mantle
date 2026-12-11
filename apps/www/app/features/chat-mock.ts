import { type ChatEvent, ChatLimitError, type ChatPlan, type Respond } from "~/features/chat";

/** A tool call the mock streams, with the result it returns. */
type MockTool = { name: string; args: unknown; result: unknown; failed?: boolean };

/** A question that only reads the account, so every permission level answers it the same. */
type ReadScenario = {
	kind: "read";
	match: RegExp;
	reasoning: string;
	tool: MockTool;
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
			args: { endpoint: "https://nimble-otter-1423.ngrok.app" },
			result: { endpoint: "https://nimble-otter-1423.ngrok.app", policy: null },
		},
		plan: `\`https://nimble-otter-1423.ngrok.app\` has no Traffic Policy, so anyone can reach every path. This policy allows only requests to \`/api/*\` from \`203.0.113.0/24\`, and denies the rest:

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
\`\`\``,
		change: "Apply this Traffic Policy to https://nimble-otter-1423.ngrok.app",
		risk: "It applies to live traffic at once. A request from another IP, or to another path, gets a 403.",
		write: {
			name: "update_traffic_policy",
			args: { endpoint: "https://nimble-otter-1423.ngrok.app", actions: ["restrict-ips", "deny"] },
			result: { endpoint: "https://nimble-otter-1423.ngrok.app", updated: true },
		},
		done: "Done. The policy is live on `https://nimble-otter-1423.ngrok.app`.",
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
		reasoning:
			"Requests fail. List the recent errors, find the endpoint they hit, then read what the error code means.",
		tool: {
			name: "list_recent_errors",
			args: { since: "1h" },
			result: [
				{ endpoint: "https://nimble-otter-1423.ngrok.app", code: "ERR_NGROK_8012", count: 212 },
			],
		},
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
 * approvals it already ran, so a retry never runs a change twice, and when the
 * burst limit lifts.
 */
const server = { applied: new Set<string>(), burstUntil: new Map<string, number>() };

/** Waits like a network chunk, and rejects when the request aborts. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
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
	const asked = messages.findLast((message) => message.from === "user");
	const question = asked?.text ?? "";
	const plan = planIn(question);
	const nearLimit = /near the daily limit/i.test(question);
	const scenario = nearLimit
		? agentStatus
		: (scenarios.find((candidate) => candidate.match.test(question)) ?? overview);
	const drops = /disconnect/i.test(question);

	// Why a window per message: the burst limit counts the last minute, so a retry after it answers.
	if (asked != null && !nearLimit && /burst limit/i.test(question)) {
		const until = server.burstUntil.get(asked.id) ?? Date.now() + 60_000;
		server.burstUntil.set(asked.id, until);
		if (Date.now() < until) {
			await wait(400, signal);
			throw new ChatLimitError({ type: "burst" });
		}
	}
	if (!nearLimit && /daily limit/i.test(question)) {
		await wait(400, signal);
		const now = new Date();
		// Why the next UTC midnight: the allowance is per UTC day.
		const resetsAt = new Date(
			Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
		);
		throw new ChatLimitError({ type: "daily", plan, resetsAt });
	}

	// Why: the messages end with an answer only after the person approves its change.
	const approved = messages.at(-1);
	if (
		scenario.kind === "change" &&
		approved?.from === "assistant" &&
		approved.request?.type === "approval"
	) {
		// Why: the server checks the level when it runs the change, not when it asked.
		if (permission === "read-only") {
			yield { type: "blocked", change: scenario.change };
			return;
		}
		if (server.applied.has(approved.request.id)) {
			yield* say("That change is already live, so I didn't make it again.", { signal });
			return;
		}
		yield* call(scenario.write, { id: "call-2", signal });
		server.applied.add(approved.request.id);
		yield* say(scenario.done, { signal, drops });
		return;
	}

	yield* think(scenario.reasoning, signal);
	yield* call(scenario.tool, { id: "call-1", signal });

	if (scenario.kind === "read") {
		yield* say(nearLimit ? nearLimitAnswer : scenario.answer, { signal, drops });
		if (nearLimit) {
			yield { type: "allowance", allowance: lowAllowance[plan] };
		}
		return;
	}

	yield* say(scenario.plan, { signal, drops });
	if (permission === "read-only") {
		yield { type: "blocked", change: scenario.change };
	} else if (permission === "auto" && scenario.risk == null) {
		yield* call(scenario.write, { id: "call-2", signal });
		yield* say(`\n\n${scenario.done}`, { signal });
	} else {
		yield {
			type: "approval",
			id: crypto.randomUUID(),
			change: scenario.change,
			risk: scenario.risk,
		};
	}
};
