import mantlePackageJson from "@ngrok/mantle/package.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { loadPreviewModule, previewModules } from "./module-registry";

describe("previewModules", () => {
	it("lists every JavaScript subpath that @ngrok/mantle exports", () => {
		const jsSubpaths = Object.entries(mantlePackageJson.exports)
			.filter(
				([, target]) =>
					typeof target === "object" && "import" in target && target.import.endsWith(".js"),
			)
			.map(([subpath]) => `@ngrok/mantle/${subpath.slice(2)}`);
		const registered = Object.keys(previewModules).filter((key) =>
			key.startsWith("@ngrok/mantle/"),
		);
		expect(registered.toSorted()).toEqual(jsSubpaths.toSorted());
	});
});

describe("loadPreviewModule", () => {
	it("loads an icon subpath, at each weight", async () => {
		expect(await loadPreviewModule("@ngrok/mantle-icons/Trash")).toHaveProperty("TrashIcon");
		expect(await loadPreviewModule("@ngrok/mantle-icons/TrashBold")).toHaveProperty(
			"TrashBoldIcon",
		);
		expect(await loadPreviewModule("@ngrok/mantle-icons/NoSuchIcon")).toBeNull();
	});

	it("returns null for a module the preview does not bundle", async () => {
		expect(await loadPreviewModule("lodash")).toBeNull();
	});

	it("does not read a registry key from the object prototype", async () => {
		expect(await loadPreviewModule("toString")).toBeNull();
	});
});
