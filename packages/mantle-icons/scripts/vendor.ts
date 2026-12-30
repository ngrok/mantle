/**
 * Copies the icon paths of one `@phosphor-icons/core` release into `vendor/`.
 *
 * Run it to move the fork to a new upstream release, then review the diff of
 * `vendor/` and update NOTICE.md:
 *
 * ```sh
 * node ./scripts/vendor.ts 2.1.1
 * ```
 *
 * Why a copy and not a dependency: the published package carries its own
 * paths, so a consumer installs no Phosphor package, and an upstream release
 * changes no icon until a person reviews it here.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { WEIGHTS, type Weight } from "./weights.ts";

/** Matches the root `<svg>` element of an upstream asset, to keep only its children. */
const SVG_ROOT_RE =
	/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 256 256" fill="currentColor">(.*)<\/svg>\s*$/s;

const version = process.argv[2];
if (version == null || !/^\d+\.\d+\.\d+$/.test(version)) {
	throw new Error("Usage: node ./scripts/vendor.ts <@phosphor-icons/core version>, such as 2.1.1");
}

const packageDir = path.resolve(import.meta.dirname, "..");
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "phosphor-core-"));
const tarball = execFileSync(
	"npm",
	["pack", `@phosphor-icons/core@${version}`, "--silent", "--pack-destination", workDir],
	{ encoding: "utf8" },
).trim();
execFileSync("tar", ["xzf", path.join(workDir, tarball), "-C", workDir]);
const upstream = path.join(workDir, "package");

/** An entry of the upstream icon catalog, as far as this script reads it. */
type CatalogIcon = {
	name: string;
	pascal_name: string;
	categories: string[];
	tags: string[];
	alias?: { pascal_name: string };
};

const isStringArray = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((item: unknown) => typeof item === "string");

const isCatalog = (value: unknown): value is readonly CatalogIcon[] =>
	Array.isArray(value) &&
	value.every(
		(icon: unknown) =>
			typeof icon === "object" &&
			icon != null &&
			"name" in icon &&
			typeof icon.name === "string" &&
			"pascal_name" in icon &&
			typeof icon.pascal_name === "string" &&
			"categories" in icon &&
			isStringArray(icon.categories) &&
			"tags" in icon &&
			isStringArray(icon.tags) &&
			(!("alias" in icon) ||
				(typeof icon.alias === "object" &&
					icon.alias != null &&
					"pascal_name" in icon.alias &&
					typeof icon.alias.pascal_name === "string")),
	);

const catalog: unknown = await import(pathToFileURL(path.join(upstream, "dist/index.mjs")).href);
const icons: unknown =
	typeof catalog === "object" && catalog != null ? Reflect.get(catalog, "icons") : undefined;
if (!isCatalog(icons)) {
	throw new Error(
		`@phosphor-icons/core@${version} has no icon catalog in the shape this script reads`,
	);
}

/** Reads the children of one upstream asset, such as `<path d="…"/>`. */
const readChildren = (name: string, weight: Weight) => {
	const file = weight === "regular" ? `${name}.svg` : `${name}-${weight}.svg`;
	const svg = fs.readFileSync(path.join(upstream, "assets", weight, file), "utf8");
	const children = SVG_ROOT_RE.exec(svg)?.[1];
	if (children == null) {
		throw new Error(`Unexpected root element in ${weight}/${file}`);
	}
	return children;
};

const sorted = icons.toSorted((a, b) => a.pascal_name.localeCompare(b.pascal_name, "en"));
fs.mkdirSync(path.join(packageDir, "vendor"), { recursive: true });
for (const weight of WEIGHTS) {
	const entries = sorted.map(
		(icon) => [icon.pascal_name, readChildren(icon.name, weight)] as const,
	);
	fs.writeFileSync(
		path.join(packageDir, "vendor", `${weight}.json`),
		`${JSON.stringify(Object.fromEntries(entries), null, "\t")}\n`,
	);
}
// Why a catalog: the docs site searches the icons by tag, category, and the
// upstream alias. Why no `*new*` tags: they mark an upstream release, not the icon.
const metadata = sorted.map((icon) => [
	icon.pascal_name,
	{
		categories: icon.categories,
		tags: icon.tags.filter((tag) => !tag.startsWith("*")),
		...(icon.alias == null ? {} : { alias: icon.alias.pascal_name }),
	},
]);
fs.writeFileSync(
	path.join(packageDir, "vendor", "catalog.json"),
	`${JSON.stringify(Object.fromEntries(metadata), null, "\t")}\n`,
);
fs.copyFileSync(path.join(upstream, "LICENSE"), path.join(packageDir, "vendor", "LICENSE"));
// Why the integrity: upstream tags no commit for each npm release, so the tarball hash names the source.
const integrity = `sha512-${createHash("sha512")
	.update(fs.readFileSync(path.join(workDir, tarball)))
	.digest("base64")}`;
fs.writeFileSync(
	path.join(packageDir, "vendor", "upstream.json"),
	`${JSON.stringify({ package: "@phosphor-icons/core", version, integrity, icons: icons.length }, null, "\t")}\n`,
);
fs.rmSync(workDir, { recursive: true, force: true });
console.log(`Vendored ${icons.length} icons from @phosphor-icons/core@${version}.`);
