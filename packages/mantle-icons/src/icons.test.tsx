import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentType } from "react";
import { describe, expect, test } from "vitest";

import type { IconProps } from "./create-icon.js";

/** The weights in the order of the module suffix: none for regular. */
const WEIGHTS = ["regular", "thin", "light", "bold", "fill", "duotone"] as const;

const packageDir = path.resolve(import.meta.dirname, "..");
const iconsDir = path.join(packageDir, "dist", "icons");

/** Whether `value` maps each icon name to its SVG children. */
const isSvgRecord = (value: unknown): value is Record<string, string> =>
	typeof value === "object" &&
	value != null &&
	!Array.isArray(value) &&
	Object.values(value).every((svg) => typeof svg === "string");

/** The paths of each icon at one weight, as `@phosphor-icons/core` ships them: `<path d="…"/>`. */
const readVendored = (weight: string): Record<string, string> => {
	const icons: unknown = JSON.parse(
		fs.readFileSync(path.join(packageDir, "vendor", `${weight}.json`), "utf8"),
	);
	if (!isSvgRecord(icons)) {
		throw new Error(`vendor/${weight}.json is not a JSON object of SVG strings`);
	}
	return icons;
};

/** Whether `value` is a function component, as `createIcon` returns. */
const isIconComponent = (value: unknown): value is ComponentType<IconProps> =>
	typeof value === "function";

const importIcon = async (module: string): Promise<ComponentType<IconProps>> => {
	const exports: unknown = await import(pathToFileURL(path.join(iconsDir, `${module}.js`)).href);
	const component: unknown =
		typeof exports === "object" && exports != null
			? Reflect.get(exports, `${module}Icon`)
			: undefined;
	if (!isIconComponent(component)) {
		throw new Error(`${module}.js does not export ${module}Icon`);
	}
	return component;
};

const suffix = (weight: string) =>
	weight === "regular" ? "" : `${weight[0]?.toUpperCase()}${weight.slice(1)}`;

// Why the built modules: the test checks what ships, so `turbo.json` builds the package first.
describe("each icon module", () => {
	test("exists for every icon and weight", () => {
		const names = Object.keys(readVendored("regular"));
		expect(names).toHaveLength(1512);
		const files = new Set(fs.readdirSync(iconsDir).filter((file) => file.endsWith(".js")));
		expect(files.size).toBe(names.length * WEIGHTS.length);
	});

	// Why this markup: it is what `@phosphor-icons/react` 2.1.10 renders for an icon with no props.
	test("renders the upstream paths of each of the 9,072 icon weights", async () => {
		const mismatches: string[] = [];
		for (const weight of WEIGHTS) {
			for (const [name, paths] of Object.entries(readVendored(weight))) {
				const module = `${name}${suffix(weight)}`;
				const Icon = await importIcon(module);
				const expected = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="currentColor" viewBox="0 0 256 256">${paths.replaceAll("/>", "></path>")}</svg>`;
				if (renderToStaticMarkup(<Icon />) !== expected) {
					mismatches.push(module);
				}
			}
		}
		expect(mismatches).toEqual([]);
	}, 120_000);

	test("takes the Phosphor props and passes the svg attributes through", async () => {
		const Icon = await importIcon("XBold");
		expect(
			renderToStaticMarkup(
				<Icon alt="Close" color="red" size={24} mirrored className="size-4" aria-hidden>
					<desc>Closes the panel</desc>
				</Icon>,
			),
		).toBe(
			`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="red" viewBox="0 0 256 256" transform="scale(-1, 1)" class="size-4" aria-hidden="true"><title>Close</title><desc>Closes the panel</desc><path d="${/d="([^"]+)"/.exec(readVendored("bold").X ?? "")?.[1]}"></path></svg>`,
		);
	});
});
