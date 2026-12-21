import { describe, expect, test } from "vitest";
import { filterList, matchWords } from "./list-filter.js";

describe("matchWords", () => {
	test("matches a word inside the text, not only at its start", () => {
		expect(matchWords("prod-deploy-keys", "ploy")).toBe(1);
	});

	test("matches each word of the query in any order", () => {
		expect(matchWords("prod-deploy-keys", "keys prod")).toBe(1);
		expect(matchWords("prod-deploy-keys", "keys staging")).toBe(0);
	});

	test("ignores case and accents on both sides", () => {
		expect(matchWords("Café Crème", "cafe CREME")).toBe(1);
		expect(matchWords("cafe", "CAFÉ")).toBe(1);
	});

	test("matches a keyword that the text does not hold", () => {
		expect(matchWords("Production", "vault_123", ["vault_123"])).toBe(1);
	});

	test("does not join the text and a keyword into one word", () => {
		expect(matchWords("ab", "bc", ["cd"])).toBe(0);
	});
});

const renderList = () => {
	const list = document.createElement("div");
	list.innerHTML = `
		<div role="group" id="fruits">
			<div role="option" id="apple">Apple</div>
			<div role="option" id="banana">Banana</div>
		</div>
		<div role="group" id="vegetables">
			<div role="option" id="carrot">Carrot</div>
		</div>
		<div role="option" id="pinned">Pinned</div>
	`;
	return list;
};

const byId = (list: HTMLElement, id: string) => list.querySelector<HTMLElement>(`#${id}`);

describe("filterList", () => {
	const score = (option: HTMLElement) => {
		if (option.id === "pinned") {
			return null;
		}
		return matchWords(option.textContent ?? "", query);
	};
	let query = "";

	test("hides each option with no match and each group left empty", () => {
		const list = renderList();
		query = "an";
		const { count, scores } = filterList({ list, query, score, groups: '[role="group"]' });
		expect(count).toBe(1);
		expect([...scores.keys()].map((option) => option.id)).toEqual(["banana"]);
		expect(byId(list, "apple")?.hidden).toBe(true);
		expect(byId(list, "banana")?.hidden).toBe(false);
		expect(byId(list, "vegetables")?.hidden).toBe(true);
		expect(byId(list, "fruits")?.hidden).toBe(false);
		// Why: a `null` score always shows and does not count.
		expect(byId(list, "pinned")?.hidden).toBe(false);
	});

	test("shows each option and group again for an empty query", () => {
		const list = renderList();
		query = "zzz";
		filterList({ list, query, score, groups: '[role="group"]' });
		query = "";
		const { count, scores } = filterList({ list, query, score, groups: '[role="group"]' });
		expect(count).toBe(3);
		expect(scores.size).toBe(0);
		expect(list.querySelectorAll("[hidden]")).toHaveLength(0);
	});
});
