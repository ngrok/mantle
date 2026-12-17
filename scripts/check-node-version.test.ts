import { describe, expect, it } from "vitest";

import { nodeVersionProblems } from "./check-node-version.ts";

const nvmrc = "26.15.0";

describe("nodeVersionProblems", () => {
	it("accepts a default that matches .nvmrc, quoted or not", () => {
		const text =
			'ARG NODE_VERSION=26.15.0\nARG NODE_VERSION="26.15.0"\nFROM node:${NODE_VERSION}-slim';

		expect(nodeVersionProblems({ file: "Dockerfile", text, nvmrc })).toEqual([]);
	});

	it("reports a missing or stale default on its line", () => {
		const text =
			"# Node\nARG NODE_VERSION\nARG NODE_VERSION=26.1.0\nFROM node:${NODE_VERSION}-slim";

		expect(nodeVersionProblems({ file: "a/Dockerfile", text, nvmrc })).toEqual([
			"a/Dockerfile:2: add a NODE_VERSION default 26.15.0 from .nvmrc.",
			"a/Dockerfile:3: replace the default 26.1.0 with 26.15.0 from .nvmrc.",
		]);
	});

	it("reads indented, tab-separated, lowercase, and multi-argument declarations", () => {
		const text =
			"  ARG NODE_VERSION=26.1.0\narg\tNODE_VERSION\nARG FLAVOR=slim NODE_VERSION=26.2.0 OS=linux\nARG node_version=1";

		expect(nodeVersionProblems({ file: "Dockerfile", text, nvmrc })).toEqual([
			"Dockerfile:1: replace the default 26.1.0 with 26.15.0 from .nvmrc.",
			"Dockerfile:2: add a NODE_VERSION default 26.15.0 from .nvmrc.",
			"Dockerfile:3: replace the default 26.2.0 with 26.15.0 from .nvmrc.",
		]);
	});

	it("skips an ARG inside a stage, which FROM cannot read", () => {
		const text =
			"ARG NODE_VERSION=26.15.0\nFROM node:${NODE_VERSION}-slim\nARG NODE_VERSION\nARG NODE_VERSION=1";

		expect(nodeVersionProblems({ file: "Dockerfile", text, nvmrc })).toEqual([]);
	});

	it("reports a base image that reads NODE_VERSION with no global declaration", () => {
		const text = "FROM debian AS tools\nARG NODE_VERSION=26.15.0\nFROM node:${NODE_VERSION}-slim";

		expect(nodeVersionProblems({ file: "Dockerfile", text, nvmrc })).toEqual([
			"Dockerfile:3: declare ARG NODE_VERSION=26.15.0 from .nvmrc above.",
		]);
	});

	it("skips other arguments that share the prefix", () => {
		const text = "ARG NODE_VERSION_MAJOR\nARG NODE_ENV=production";

		expect(nodeVersionProblems({ file: "Dockerfile", text, nvmrc })).toEqual([]);
	});
});
