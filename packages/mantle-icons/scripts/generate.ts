/**
 * Writes one module for each icon and weight to `dist/icons/`, such as
 * `CheckBold.js` with its `CheckBold.d.ts`, from the paths in `vendor/`.
 *
 * Why one module for each weight: a bundle then holds only the weights a page
 * renders, with no table of every weight and no lookup at render time.
 */
import fs from "node:fs";
import path from "node:path";

import { WEIGHTS, type Weight } from "./weights.ts";

/** Captures the `d` and the optional `opacity` of each `<path>` in a vendored icon. */
const PATH_RE = /<path d="([^"]*)"(?: opacity="([^"]*)")?\/>/g;

const packageDir = path.resolve(import.meta.dirname, "..");
const outDir = path.join(packageDir, "dist", "icons");

/** The export name suffix of a weight: none for regular, `Bold` for bold. */
const suffix = (weight: Weight) =>
	weight === "regular" ? "" : `${weight[0]?.toUpperCase()}${weight.slice(1)}`;

/** The `jsx()` calls that render the paths of one icon weight. */
const pathsCode = (svg: string) => {
	const paths = [...svg.matchAll(PATH_RE)].map(([, d, opacity]) =>
		opacity == null
			? `jsx("path", { d: ${JSON.stringify(d)} })`
			: `jsx("path", { d: ${JSON.stringify(d)}, opacity: ${JSON.stringify(opacity)} })`,
	);
	return paths.length === 1
		? `/* @__PURE__ */ ${paths[0]}`
		: `/* @__PURE__ */ jsxs(Fragment, { children: [${paths.join(", ")}] })`;
};

/** Whether `value` maps each icon name to its SVG children. */
const isSvgRecord = (value: unknown): value is Record<string, string> =>
	typeof value === "object" &&
	value != null &&
	!Array.isArray(value) &&
	Object.values(value).every((svg) => typeof svg === "string");

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
let count = 0;
for (const weight of WEIGHTS) {
	const icons: unknown = JSON.parse(
		fs.readFileSync(path.join(packageDir, "vendor", `${weight}.json`), "utf8"),
	);
	if (!isSvgRecord(icons)) {
		throw new Error(`vendor/${weight}.json is not a JSON object of SVG strings`);
	}
	for (const [name, svg] of Object.entries(icons)) {
		const module = `${name}${suffix(weight)}`;
		const component = `${module}Icon`;
		const paths = pathsCode(svg);
		const runtime = paths.includes("jsxs(") ? "Fragment, jsx, jsxs" : "jsx";
		fs.writeFileSync(
			path.join(outDir, `${module}.js`),
			`import { ${runtime} } from "react/jsx-runtime";\nimport { createIcon } from "../index.js";\nconst ${component} = /* @__PURE__ */ createIcon(${paths});\nexport { ${component} };\n`,
		);
		fs.writeFileSync(
			path.join(outDir, `${module}.d.ts`),
			`import type { Icon } from "../index.js";\n/** The Phosphor \`${name}\` icon, ${weight} weight. */\ndeclare const ${component}: Icon;\nexport { ${component} };\n`,
		);
		count++;
	}
}
console.log(`Wrote ${count} icon modules to dist/icons.`);
