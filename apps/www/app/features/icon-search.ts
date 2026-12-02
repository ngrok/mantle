/** What the search reads of an icon: its export name and the lowercase words that find it besides its name. */
export type IconSearchEntry = {
	name: string;
	keywords: string;
	/** The icon's categories, such as `maps & travel`. */
	categories: string[];
};

/**
 * How well one query word matches an icon, higher is better, or 0 for no
 * match. A name match beats a keyword match, so `arrow` lists the arrows
 * before the icons tagged with it.
 */
function wordScore({ word, name, keywords }: { word: string; name: string; keywords: string }) {
	if (name === word) {
		return 4;
	}
	if (name.startsWith(word)) {
		return 3;
	}
	if (name.includes(word)) {
		return 2;
	}
	// Why a leading space: a keyword matches from the start of one of its words.
	return ` ${keywords}`.includes(` ${word}`) ? 1 : 0;
}

/**
 * The names of the icons that match each word of a query, best first. A word
 * matches the export name anywhere, or a tag, a category, or the alias from
 * its start. An empty query keeps every icon in its order.
 *
 * @example
 * searchIcons(entries, "arrow left"); // ["ArrowLeft", "ArrowCircleLeft", …]
 * searchIcons(entries, "trash"); // ["Trash", "TrashSimple", …, then icons tagged "trash"]
 */
export function searchIcons(entries: readonly IconSearchEntry[], query: string): string[] {
	// Why these separators: the index splits on them, and a person types `arrow-left` from a Phosphor slug.
	const words = query
		.toLowerCase()
		.split(/[\s&-]+/)
		.filter(Boolean);
	if (words.length === 0) {
		return entries.map((entry) => entry.name);
	}
	// Why the joined words: `arrow left` must rank `ArrowLeft` above `ArrowCircleLeft`.
	const joined = words.join("");
	const ranked: Array<{ name: string; score: number }> = [];
	for (const entry of entries) {
		const name = entry.name.toLowerCase();
		let score = 0;
		for (const word of words) {
			const match = wordScore({ word, name, keywords: entry.keywords });
			if (match === 0) {
				score = 0;
				break;
			}
			score += match;
		}
		if (score > 0) {
			if (name === joined) {
				score += 10;
			} else if (name.startsWith(joined)) {
				score += 5;
			}
			ranked.push({ name: entry.name, score });
		}
	}
	// Why stable: equal scores keep the alphabetical order of the catalog.
	return ranked.toSorted((a, b) => b.score - a.score).map((entry) => entry.name);
}

/**
 * Reads the search index that `/icons/search-index.txt` serves: one line for
 * each icon, as `Name<tab>categories<tab>keywords`, with the categories
 * separated by commas.
 *
 * @example
 * parseIconSearchIndex("Acorn\tfinances,nature\tsavings nut finances nature");
 * // [{ name: "Acorn", categories: ["finances", "nature"], keywords: "savings nut finances nature" }]
 */
export function parseIconSearchIndex(text: string): IconSearchEntry[] {
	return text
		.split("\n")
		.filter(Boolean)
		.map((line) => {
			const [name = "", categories = "", keywords = ""] = line.split("\t");
			return { name, keywords, categories: categories.split(",").filter(Boolean) };
		});
}
