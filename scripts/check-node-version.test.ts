import { describe, expect, it } from "vitest";

import { nodeVersionProblems } from "./check-node-version.ts";

describe("nodeVersionProblems", () => {
	it("accepts a default that matches .nvmrc", () => {
		const text = "ARG NODE_VERSION=26.15.0\nFROM node:${NODE_VERSION}-slim AS base";

		expect(nodeVersionProblems({ file: "Dockerfile", text, nvmrc: "26.15.0" })).toEqual([]);
	});

	it("reports a missing or stale default on its line", () => {
		const text =
			"# Node\nARG NODE_VERSION\nFROM node:${NODE_VERSION}-slim\nARG NODE_VERSION=26.1.0";

		expect(nodeVersionProblems({ file: "a/Dockerfile", text, nvmrc: "26.15.0" })).toEqual([
			"a/Dockerfile:2: add a NODE_VERSION default 26.15.0 from .nvmrc.",
			"a/Dockerfile:4: replace the default 26.1.0 with 26.15.0 from .nvmrc.",
		]);
	});

	it("skips other arguments that share the prefix", () => {
		const text = "ARG NODE_VERSION_MAJOR\nARG NODE_ENV=production";

		expect(nodeVersionProblems({ file: "Dockerfile", text, nvmrc: "26.15.0" })).toEqual([]);
	});
});
