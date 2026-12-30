import { describe, expect, it } from "vitest";

import { planChecks, tailLines } from "./check-changed.ts";

const stepNames = (files: string[], deleted: string[] = []) =>
	planChecks({ files, deleted, base: "origin/main" }).map((step) => step.name);

describe("planChecks", () => {
	it("plans nothing for files no check reads", () => {
		expect(stepNames(["apps/www/public/logo.png"])).toEqual([]);
	});

	it("formats prose and checks its links, and skips lint, typecheck, and tests", () => {
		expect(stepNames(["decisions/2026-07-04-list-family-api-design.md"])).toEqual([
			"fmt",
			"doc links",
			"prose",
		]);
	});

	it("checks the budget when an agent doc changes", () => {
		expect(stepNames(["packages/AGENTS.md"])).toEqual(["fmt", "agent docs", "doc links", "prose"]);
	});

	it("checks a changed docs page for retired names, and typechecks and tests it, which the www suite reads", () => {
		expect(stepNames(["apps/www/app/docs/components/button.mdx"])).toEqual([
			"fmt",
			"agent docs",
			"prose",
			"data attributes",
			"typecheck",
			"test",
		]);
	});

	it("typechecks and tests a change to a package manifest, which compilation reads", () => {
		expect(stepNames(["packages/mantle-vite-plugins/package.json"])).toEqual([
			"fmt",
			"typecheck",
			"test",
		]);
	});

	it("checks the agent docs when the mantle manifest changes, since its dependencies decide the library names docs may use", () => {
		expect(stepNames(["packages/mantle/package.json"])).toEqual([
			"fmt",
			"agent docs",
			"typecheck",
			"test",
		]);
	});

	it.each(["docs/motion.md", "scripts/check-agent-docs.ts"])(
		"checks the agent docs when %s changes",
		(file) => {
			expect(stepNames([file])).toContain("agent docs");
		},
	);

	it.each(["packages/mantle/src/mantle.css", "pnpm-lock.yaml", "scripts/tailwind-canonical.ts"])(
		"checks the Tailwind classes of every file when %s changes",
		(file) => {
			const tailwind = planChecks({ files: [file], deleted: [], base: "origin/main" }).find(
				(step) => step.name === "tailwind",
			);

			expect(tailwind?.args).toEqual(["./scripts/tailwind-canonical.ts"]);
		},
	);

	it("checks the selectors of every mantle stylesheet when one changes", () => {
		const step = planChecks({
			files: ["packages/mantle/src/mantle.css"],
			deleted: [],
			base: "origin/main",
		}).find((candidate) => candidate.name === "css selectors");

		expect(step?.args).toEqual(["./scripts/check-css-selectors.ts"]);
	});

	it.each([
		"packages/mantle/src/components/tabs/tabs.tsx",
		"apps/www/app/docs/components/navigation/tabs.mdx",
	])("checks every data-attribute table when %s changes", (file) => {
		expect(stepNames([file])).toContain("data attributes");
	});

	it("runs the root script tasks too for a shared tsconfig, which the scripts tsconfig extends", () => {
		expect(stepNames(["config/tsconfig/tsconfig.client-package.json"])).toEqual([
			"fmt",
			"typecheck",
			"test",
			"scripts",
		]);
	});

	it("typechecks and tests a deleted source file, and formats and lints none", () => {
		const file = "packages/mantle/src/components/button/button.tsx";

		expect(stepNames([file], [file])).toEqual(["data attributes", "typecheck", "test"]);
	});

	it("checks the budget when an agent doc is deleted", () => {
		expect(stepNames(["packages/AGENTS.md"], ["packages/AGENTS.md"])).toEqual(["agent docs"]);
	});

	it.each([
		".oxlintrc.json",
		"scripts/oxlint-plugin-mantle.js",
		"scripts/oxlint-rules/prefer-type-alias.js",
		"packages/oxlint-plugin/src/ast.ts",
	])("lints the whole repo when %s changes", (file) => {
		const lint = planChecks({ files: [file], deleted: [], base: "origin/main" }).find(
			(step) => step.name === "lint",
		);

		expect(lint?.args).toEqual(["run", "lint"]);
	});

	it("generates route types before it lints a docs site file, and not before a package file", () => {
		const names = (file: string) =>
			planChecks({ files: [file], deleted: [], base: "origin/main" })
				.map((step) => step.name)
				.filter((name) => name === "typegen" || name === "lint");

		expect(names("apps/www/app/routes/catch-all.tsx")).toEqual(["typegen", "lint"]);
		expect(names("packages/mantle/src/utils/cx/merge.ts")).toEqual(["lint"]);
	});

	it("runs the root script tasks for a changeset-only change", () => {
		expect(stepNames([".changeset/new-feature.md"])).toEqual([
			"fmt",
			"doc links",
			"prose",
			"scripts",
		]);
	});

	it("runs the root script tasks beside the package checks for a script change", () => {
		expect(stepNames(["scripts/check-changed.ts"])).toEqual([
			"fmt",
			"lint",
			"typecheck",
			"test",
			"scripts",
		]);
	});

	it("drops the test tasks and keeps typecheck when tests are off", () => {
		const steps = planChecks({
			files: ["scripts/check-changed.ts"],
			deleted: [],
			base: "origin/main",
			tests: false,
		});

		expect(steps.map((step) => step.name)).toEqual(["fmt", "lint", "typecheck", "scripts"]);
		expect(steps.at(-1)?.args).toEqual([
			"exec",
			"turbo",
			"run",
			"typecheck:scripts",
			"--filter=//",
		]);
	});

	it("lints only the code files, checks only the markdown links, and scopes turbo to packages changed since the base", () => {
		const steps = planChecks({
			files: ["packages/mantle/src/components/button/button.tsx", "README.md"],
			deleted: [],
			base: "origin/release",
		});

		expect(steps).toEqual([
			{
				name: "fmt",
				command: "pnpm",
				args: [
					"exec",
					"oxfmt",
					"--check",
					"--no-error-on-unmatched-pattern",
					"packages/mantle/src/components/button/button.tsx",
					"README.md",
				],
			},
			{
				name: "tailwind",
				command: "node",
				args: [
					"./scripts/tailwind-canonical.ts",
					"packages/mantle/src/components/button/button.tsx",
				],
			},
			{
				name: "lint",
				command: "pnpm",
				args: [
					"exec",
					"oxlint",
					"--type-aware",
					"--deny-warnings",
					"packages/mantle/src/components/button/button.tsx",
				],
			},
			{
				name: "agent docs",
				command: "node",
				args: ["./scripts/check-agent-docs.ts"],
			},
			{
				name: "doc links",
				command: "node",
				args: ["./scripts/check-doc-links.ts", "README.md"],
			},
			{
				name: "prose",
				command: "node",
				args: ["./scripts/check-prose.ts", "README.md"],
			},
			{
				name: "data attributes",
				command: "node",
				args: ["./scripts/check-data-attributes.ts"],
			},
			{
				name: "typecheck",
				command: "pnpm",
				args: ["exec", "turbo", "run", "typecheck", "--filter=...[origin/release]"],
			},
			{
				name: "test",
				command: "pnpm",
				args: ["exec", "turbo", "run", "test", "--filter=...[origin/release]"],
			},
		]);
	});
});

describe("tailLines", () => {
	it("keeps the last lines and drops the trailing newline", () => {
		expect(tailLines({ text: "a\nb\nc\n", lineCount: 2 })).toBe("b\nc");
	});
});
