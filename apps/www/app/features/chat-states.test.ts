import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { scenarioGroups } from "./assistant-scenarios";
import { chatRefusals } from "./chat";

// Why these tests: docs/chat-states.md is the build spec that agents follow, so it must match the code.
const spec = readFileSync(new URL("../../../../docs/chat-states.md", import.meta.url), "utf8");
const view = readFileSync(new URL("./chat-view.tsx", import.meta.url), "utf8").replaceAll(
	"&apos;",
	"'",
);

const lines = (label: string) =>
	[...spec.matchAll(new RegExp(String.raw`^- \*\*${label}:\*\* (.*)$`, "gm"))].map(
		(match) => match[1] ?? "",
	);

test("each Scenarios menu entry has a state in the spec, and each named scenario exists", () => {
	const scenarios = scenarioGroups.flatMap((group) => group.scenarios.map(({ label }) => label));

	expect(lines("Scenario").toSorted()).toEqual(scenarios.toSorted());
});

test("the spec names each refusal code the chat knows, and no other", () => {
	const codes = lines("Signal").flatMap((line) =>
		[...line.matchAll(/`((?:AI_ASSISTANT|SHIP_CHATBOT)_\w+)`/g)].map((match) => match[1]),
	);

	const byName = (a = "", b = "") => a.localeCompare(b);
	expect(codes.toSorted(byName)).toEqual([...chatRefusals].toSorted(byName));
});

test("each copy string in the spec is in the chat view", () => {
	const copy = lines("Copy").flatMap((line) =>
		[...line.matchAll(/"([^"]+)"/g)].map((match) => match[1] ?? ""),
	);

	expect(copy.length).toBeGreaterThan(40);
	expect(copy.filter((text) => !view.includes(text))).toEqual([]);
});
