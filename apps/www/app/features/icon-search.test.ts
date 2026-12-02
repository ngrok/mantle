import { describe, expect, test } from "vitest";
import { parseIconSearchIndex, searchIcons } from "./icon-search";

const entries = parseIconSearchIndex(
	[
		"Archive\toffice\tsaved archived downloaded office",
		"ArrowCircleLeft\tarrows\tdirectional pointer arrows",
		"ArrowLeft\tarrows\tdirectional pointer back arrows",
		"Barricade\tmaps & travel\tconstruction arrows maps travel",
		"CloudArrowUp\tsystem\tupload sync",
		"Trash\toffice\tgarbage remove delete",
		"TrashSimple\toffice\tgarbage remove delete",
	].join("\n"),
);

describe("searchIcons", () => {
	test("keeps every icon in catalog order for an empty query", () => {
		expect(searchIcons(entries, "  ")).toEqual(entries.map((entry) => entry.name));
	});

	test("ranks an exact name, then a name prefix, then a name substring, then a keyword", () => {
		expect(searchIcons(entries, "trash")).toEqual(["Trash", "TrashSimple"]);
		expect(searchIcons(entries, "arrow")).toEqual([
			"ArrowCircleLeft",
			"ArrowLeft",
			"CloudArrowUp",
			"Barricade",
		]);
	});

	test("needs each word to match, in a name or a keyword, and reads a dashed slug as words", () => {
		expect(searchIcons(entries, "arrow-left")).toEqual(["ArrowLeft", "ArrowCircleLeft"]);
		expect(searchIcons(entries, "cloud upload")).toEqual(["CloudArrowUp"]);
		expect(searchIcons(entries, "trash upload")).toEqual([]);
		expect(searchIcons(entries, "maps & travel")).toEqual(["Barricade"]);
	});

	test("matches a keyword only from the start of one of its words", () => {
		expect(searchIcons(entries, "load")).toEqual([]);
		expect(searchIcons(entries, "down")).toEqual(["Archive"]);
	});
});

describe("parseIconSearchIndex", () => {
	test("reads the categories as a list, and an icon with none as an empty list", () => {
		expect(parseIconSearchIndex("Acorn\tfinances,maps & travel\tnut\nBlank\t\t")).toEqual([
			{ name: "Acorn", categories: ["finances", "maps & travel"], keywords: "nut" },
			{ name: "Blank", categories: [], keywords: "" },
		]);
	});
});
