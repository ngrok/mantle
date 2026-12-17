#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import process from "node:process";

/** The files this check reads. */
export const dockerfile = /(?:^|\/)Dockerfile$/;

const nodeVersionArg = /^ARG NODE_VERSION(?:=(\S*))?\s*$/;

/**
 * The problems with the `NODE_VERSION` build argument of one Dockerfile.
 *
 * Why: CI passes `.nvmrc` as the argument, but a build without it, and
 * BuildKit's `InvalidDefaultArgInFrom` check, read the default. The default
 * must exist and match `.nvmrc`, so each build uses the same Node.
 *
 * @example
 * nodeVersionProblems({ file: "Dockerfile", text: "ARG NODE_VERSION=26.14.0", nvmrc: "26.15.0" });
 * // => ["Dockerfile:1: replace the default 26.14.0 with 26.15.0 from .nvmrc."]
 */
export function nodeVersionProblems({
	file,
	text,
	nvmrc,
}: {
	file: string;
	text: string;
	nvmrc: string;
}): string[] {
	return text.split("\n").flatMap((line, index) => {
		const match = nodeVersionArg.exec(line);
		if (match == null) {
			return [];
		}
		const actual = match[1] ?? "";
		if (actual === nvmrc) {
			return [];
		}
		const fix = actual === "" ? "add a NODE_VERSION default" : `replace the default ${actual} with`;
		return [`${file}:${index + 1}: ${fix} ${nvmrc} from .nvmrc.`];
	});
}

function cli(): void {
	const nvmrc = fs.readFileSync(".nvmrc", "utf8").trim();
	const files = execFileSync("git", ["ls-files", "-z", "--cached"], { encoding: "utf8" })
		.split("\0")
		.filter((file) => dockerfile.test(file) && fs.existsSync(file));
	const problems = files.flatMap((file) =>
		nodeVersionProblems({ file, text: fs.readFileSync(file, "utf8"), nvmrc }),
	);
	for (const problem of problems) {
		console.error(problem);
	}
	if (problems.length > 0) {
		process.exitCode = 1;
		return;
	}
	console.log(
		`The NODE_VERSION default of ${files.length} Dockerfile${files.length === 1 ? "" : "s"} matches .nvmrc.`,
	);
}

if (import.meta.main) {
	cli();
}
