/**
 * Flags a structural pseudo-class (`:first-child`, `:last-child`, `:nth-*`,
 * `:only-child`, `:empty`, and the `-of-type` forms) that a combinator
 * follows, such as `[&>tr:last-child>*]`. With such a selector in the
 * stylesheet, Chromium restyles the whole subtree of any element whose
 * position changes: a portal appended to `<body>` restyles the app root
 * (#1794). A structural pseudo-class in the last compound, such as
 * `[&>*:last-child]`, and one inside `:has()` are fine.
 *
 * It flags two shapes of `:has()`, the arbitrary ones and Tailwind's
 * `has-*`, `group-has-*`, `peer-has-*`, and `in-has-*` variants:
 * - A `:has()` before a combinator whose argument reaches past the anchor's
 *   children, such as `[&:has(.x)_.line]`, `group-has-[.x]:`, or
 *   `:has(> a b) .c`. Chromium checks the argument again for each node
 *   inserted anywhere under the anchor, and restyles each match of the rule
 *   under it.
 * - A `:has()` that tests a sibling, such as `:not(:has(+tr))`.
 * With such rules on the lines of a streamed code block, Chromium restyled
 * about 3,700 elements for each inserted node (#1938, #1940, #1941). A
 * `:has()` on the subject, such as `has-focus-within:`, and a `:has()` that
 * tests only a chain of children, such as `group-has-[>input:checked]:`, are
 * fine: Chromium checks those only when a child of the anchor changes.
 * The cost grows with the number of elements the rule styles. When the rule
 * styles one element, such as one panel, disable the rule for the line and
 * say why.
 *
 * It also flags two shapes whose subject has no class, id, attribute, or
 * tag, such as `*` or `:not(.x)`. Chromium tries such a rule on each element.
 * - A sibling combinator anywhere, such as `[&+*]` or `[&>tr+tr>*]`. When
 *   all of the selector after the combinator is universal, as in `[&+*]`,
 *   Chromium marks each parent on the page, and an insert restyles the next
 *   sibling's subtree (the OtpInput overlay restyled 4,662 elements, #1825).
 * - Only attributes as anchors, such as `[data-state] > *` in a stylesheet:
 *   no class, id, or tag limits it to mantle's parts.
 * The check reads a combinator inside a one-selector `:is()`, as CSS nesting
 * writes it, and composes the arbitrary variants of one class.
 *
 * Scope: every static string in a file, so a class list in a `cx()` call, a
 * `className`, or a variants object is covered. Only Tailwind arbitrary
 * variants (`[&…]:`) and the `group-*` and `peer-*` structural variants can
 * match, so other strings do not.
 * `scripts/check-css-selectors.ts` applies the same check to stylesheets.
 *
 * @example
 * // ❌ Incorrect
 * cx("[&>tr:last-child>*]:border-b");
 * cx("group-first:hidden");
 * cx("[&+*]:ml-2");
 * cx("[&:has([data-slot=x])_.line]:pr-4");
 * cx("group-has-data-open:block");
 *
 * // ✅ Correct
 * cx("group-has-[>input:checked]:block");
 * cx("[&>tr>*]:border-b");
 * cx("[&>*:last-child]:border-b");
 * cx("has-focus-within:border-accent-600");
 * cx("[&+[data-slot=x]]:ml-2");
 */

/** @import { ReportTarget, Rule } from "../../packages/oxlint-plugin/src/types.ts" */

/**
 * A variant that a class must fix, with each reason it needs a fix.
 *
 * @typedef {object} VariantReport
 * @property {string} variant The variant, such as `[&>tr:last-child>*]`.
 * @property {boolean} [structural] A structural pseudo-class before a combinator.
 * @property {boolean} [universal] A universal subject trap.
 * @property {boolean} [has] A costly `:has()`.
 * @property {boolean} [rootState] A state of the root before a combinator.
 */

const STRUCTURAL =
	/:(?:first-child|last-child|only-child|first-of-type|last-of-type|only-of-type|empty|nth-(?:last-)?(?:child|of-type)\()/i;
/** The names of Tailwind's structural variants, such as `first` or `nth-3`. */
const STRUCTURAL_NAME =
	"(?:not-)?(?:first|last|only|odd|even|empty|first-of-type|last-of-type|only-of-type|nth(?:-last)?(?:-of-type)?-\\S+)";
/** A structural variant on the element itself, such as `first` or `not-last`. */
const STRUCTURAL_SELF_VARIANT = new RegExp(`^${STRUCTURAL_NAME}$`);
/** A variant that puts a structural pseudo-class on an ancestor or a sibling, such as `group-first` or `in-last`. */
const STRUCTURAL_RELATIVE_VARIANT = new RegExp(
	`^(?:group|peer|in)-${STRUCTURAL_NAME}(?:\\/\\S+)?$`,
);
/** An arbitrary `group-[…]`, `peer-[…]`, or `in-[…]` variant, with its selector. */
const RELATIVE_ARBITRARY_VARIANT = /^(?:group|peer|in)-\[(.+)\](?:\/\S+)?$/;

/** The message for a selector, with the fix it names. */
const fixHint =
	"A structural pseudo-class before a combinator makes Chromium restyle the whole subtree of an element whose position changes, such as the app root on each portal. Use a selector with no position, such as a border on each row, a data attribute that the component sets, or a structural pseudo-class in the last compound.";

/** The message for a `:has()` before a combinator or with a sibling argument. */
const hasHint =
	"A `:has()` that tests a sibling, or one before a combinator whose argument reaches past the anchor's children, makes Chromium restyle each match of the rule under the anchor for each node inserted under it, such as each line of a streamed answer. Set a data attribute from the component, test only children (`:has(> a > b)`), or put `:has()` on the subject.";

/** The message for a rule that reads a state of the root before a combinator. */
const rootStateHint =
	"A rule under a state of `:root`, `html`, or `body` restyles each element it can match when that state changes, and a `:has()` there is checked again on each DOM change. Put the state on the part that the rule styles, as a data attribute the component sets, or make the root the subject.";

/** The message for a selector whose subject has no class, id, attribute, or tag. */
const universalHint =
	"This rule's subject has no class, id, attribute, or tag, so Chromium tries it on each element. After a sibling combinator such as `+*`, an insert anywhere on the page can restyle a whole subtree. Give the subject a class or a `data-slot` attribute.";

/**
 * Replaces the argument of each `:has(…)` with nothing; a structural pseudo-class there is fine.
 *
 * @param {string} selector
 * @returns {string}
 */
function dropHasArguments(selector) {
	let result = "";
	for (let index = 0; index < selector.length; index++) {
		if (selector.startsWith(":has(", index)) {
			let depth = 0;
			let end = index + 4;
			for (; end < selector.length; end++) {
				if (selector[end] === "(") {
					depth++;
				} else if (selector[end] === ")" && --depth === 0) {
					break;
				}
			}
			result += ":has()";
			index = end;
		} else {
			result += selector[index];
		}
	}
	return result;
}

/**
 * The argument of each `:has(…)` that is not inside another `:has()`, in
 * order.
 *
 * @param {string} selector
 * @returns {string[]}
 */
function hasArguments(selector) {
	/** @type {string[]} */
	const found = [];
	for (let index = 0; index < selector.length; index++) {
		if (selector.startsWith(":has(", index)) {
			let depth = 0;
			let end = index + 4;
			for (; end < selector.length; end++) {
				if (selector[end] === "(") {
					depth++;
				} else if (selector[end] === ")" && --depth === 0) {
					break;
				}
			}
			found.push(selector.slice(index + 5, end));
			index = end;
		}
	}
	return found;
}

/**
 * Whether a `:has()` argument tests more than a chain of children, such as
 * `.x`, `> a b`, or `+ a`. Chromium checks such an argument again for each
 * node inserted anywhere under the anchor; a `> a > b` chain only when a child
 * of the anchor changes.
 *
 * @param {string} argument
 * @returns {boolean}
 */
function reachesPastChildren(argument) {
	return splitTopLevel(argument).some((part) => {
		// Why keep nested arguments: `:has(> :is(.b .c))` reaches past the children too.
		// Why drop `An+B`: the `+` of `:nth-child(2n + 1)` is no combinator.
		// Why keep `of <selector>`: it tests the anchor's descendants too.
		const chain = part
			.replace(
				/:nth-[a-z-]+\(((?:[^()]|\([^()]*\))*)\)/gi,
				/** @param {string} _ @param {string} argument */
				(_, argument) => `:nth(${argument.split(/\s+of\s+/i)[1] ?? ""})`,
			)
			.trim()
			// Why not after `)`: in `:not(.a) .b` that space is a descendant combinator.
			.replace(/\s*([>+~,(])\s*/g, "$1")
			.replace(/\s+\)/g, ")");
		return !chain.startsWith(">") || /[\s+~]/.test(chain.slice(1));
	});
}

/**
 * Empties attribute selectors and quoted strings, whose text is not a pseudo-class.
 *
 * @param {string} selector
 * @returns {string}
 */
function dropAttributes(selector) {
	let result = "";
	let depth = 0;
	/** @type {string | null} */
	let quote = null;
	let escaped = false;
	for (const char of selector) {
		if (escaped || char === "\\") {
			// Why: an escaped character, such as `\]` or `\+`, is not syntax.
			escaped = !escaped;
			result += depth === 0 ? char : "";
		} else if (quote != null) {
			if (char === quote) {
				quote = null;
				result += depth === 0 ? char : "";
			}
		} else if (char === '"' || char === "'") {
			quote = char;
			result += depth === 0 ? char : "";
		} else if (char === "[") {
			result += depth === 0 ? char : "";
			depth++;
		} else if (char === "]") {
			depth--;
			result += depth === 0 ? char : "";
		} else if (depth === 0) {
			result += char;
		}
	}
	return result;
}

/**
 * Splits at the top-level commas, outside parentheses, brackets, and quotes.
 *
 * @param {string} selector
 * @returns {string[]}
 */
export function splitTopLevel(selector) {
	/** @type {string[]} */
	const parts = [];
	let depth = 0;
	/** @type {string | null} */
	let quote = null;
	let start = 0;
	for (let index = 0; index < selector.length; index++) {
		const char = selector[index];
		if (quote != null) {
			if (char === quote) {
				quote = null;
			}
		} else if (char === '"' || char === "'") {
			quote = char;
		} else if (char === "(" || char === "[") {
			depth++;
		} else if (char === ")" || char === "]") {
			depth--;
		} else if (char === "," && depth === 0) {
			parts.push(selector.slice(start, index));
			start = index + 1;
		}
	}
	parts.push(selector.slice(start));
	return parts;
}

/**
 * The index where the last compound of a complex selector starts.
 *
 * @param {string} selector
 * @returns {number}
 */
function lastCompoundStart(selector) {
	let depth = 0;
	/** @type {string | null} */
	let quote = null;
	let start = 0;
	for (let index = 0; index < selector.length; index++) {
		const char = selector[index];
		if (quote != null) {
			if (char === quote) {
				quote = null;
			}
		} else if (char === '"' || char === "'") {
			quote = char;
		} else if (char === "(" || char === "[") {
			depth++;
		} else if (char === ")" || char === "]") {
			depth--;
		} else if (depth === 0 && /[\s>+~]/.test(selector.charAt(index))) {
			start = index + 1;
		}
	}
	return start;
}

/**
 * The compounds of a complex selector and the combinator before each one
 * after the first: `>`, `+`, `~`, or `" "` for a descendant.
 *
 * @example
 * splitCompounds("tr + tr>*"); // => { compounds: ["tr", "tr", "*"], combinators: ["+", ">"] }
 *
 * @param {string} selector
 * @returns {{ compounds: string[], combinators: string[] }}
 */
function splitCompounds(selector) {
	/** @type {string[]} */
	const compounds = [];
	/** @type {string[]} */
	const combinators = [];
	let depth = 0;
	let current = "";
	/** @type {string | null} */
	let pending = null;
	let escaped = false;
	for (const char of selector.trim()) {
		if (!escaped && depth === 0 && /[\s>+~]/.test(char)) {
			if (current !== "") {
				compounds.push(current);
				current = "";
				pending = char.trim() === "" ? " " : char;
			} else if (char.trim() !== "") {
				pending = char;
			}
			continue;
		}
		if (current === "" && pending != null) {
			combinators.push(pending);
			pending = null;
		}
		if (escaped) {
			escaped = false;
		} else if (char === "\\") {
			escaped = true;
		} else if (char === "(" || char === "[") {
			depth++;
		} else if (char === ")" || char === "]") {
			depth--;
		}
		current += char;
	}
	compounds.push(current);
	return { compounds, combinators };
}

/**
 * Empties the argument of each `:not(…)`, and of each `:is(…)` or `:where(…)`
 * with more than one selector. Chromium files a rule with such a subject
 * under no class, id, attribute, or tag.
 *
 * @example
 * dropUnbucketedArguments(":not(.x):is(.a,.b):is(.c)"); // => ":not():is():is(.c)"
 *
 * @param {string} compound
 * @returns {string}
 */
function dropUnbucketedArguments(compound) {
	let result = "";
	for (let index = 0; index < compound.length; index++) {
		const name = /^:(not|is|where)\(/.exec(compound.slice(index))?.[1];
		if (name == null) {
			result += compound[index];
			continue;
		}
		const open = index + name.length + 1;
		let depth = 0;
		let end = open;
		for (; end < compound.length; end++) {
			if (compound[end] === "(") {
				depth++;
			} else if (compound[end] === ")" && --depth === 0) {
				break;
			}
		}
		const argument = compound.slice(open + 1, end);
		const keep = name !== "not" && splitTopLevel(argument).length === 1;
		result += `:${name}(${keep ? argument : ""})`;
		index = end;
	}
	return result;
}

/**
 * Whether a compound, with its attribute and `:has()` text emptied, names no class, id, attribute, or tag.
 *
 * @param {string} compound
 * @returns {boolean}
 */
const isUniversal = (compound) => {
	const bucketed = dropUnbucketedArguments(compound);
	return !/[.#[]/.test(bucketed) && !/^[a-z]/i.test(bucketed);
};

/**
 * Replaces a one-selector `:is(…)` or `:where(…)` that holds a combinator with
 * its argument, so a combinator that CSS nesting wraps is seen.
 *
 * @example
 * unwrapIs(":is(.a + .b) > *"); // => ".a + .b > *"
 *
 * @param {string} selector
 * @returns {string}
 */
function unwrapIs(selector) {
	let result = "";
	for (let index = 0; index < selector.length; index++) {
		const name = /^:(is|where)\(/.exec(selector.slice(index))?.[1];
		if (name == null) {
			result += selector[index];
			continue;
		}
		const open = index + name.length + 1;
		let depth = 0;
		let end = open;
		for (; end < selector.length; end++) {
			if (selector[end] === "(") {
				depth++;
			} else if (selector[end] === ")" && --depth === 0) {
				break;
			}
		}
		const argument = selector.slice(open + 1, end);
		const { compounds } = splitCompounds(dropAttributes(argument));
		const flatten = splitTopLevel(argument).length === 1 && compounds.length > 1;
		result += flatten ? unwrapIs(argument) : selector.slice(index, end + 1);
		index = end;
	}
	return result;
}

/**
 * Whether a compound anchors only on attributes: no class, id, or tag.
 *
 * @param {string} compound
 * @returns {boolean}
 */
const isAttributeOnly = (compound) =>
	!/[.#]/.test(compound) && !/^[a-z]/i.test(compound) && compound.includes("[");

/**
 * Whether a selector ends in a universal subject after a sibling combinator,
 * or after only attribute anchors. A selector with one compound is fine.
 *
 * @example
 * hasUniversalSubjectTrap(".a + *"); // => true
 * hasUniversalSubjectTrap(".a + :not(.x)"); // => true
 * hasUniversalSubjectTrap(".a>tr+tr>*"); // => true
 * hasUniversalSubjectTrap("[data-state] > *"); // => true
 * hasUniversalSubjectTrap(".a > *"); // => false
 * hasUniversalSubjectTrap(".a + [data-slot=x]"); // => false
 *
 * @param {string} selector
 * @returns {boolean}
 */
export function hasUniversalSubjectTrap(selector) {
	// Why `&` counts as a class: Tailwind puts the utility's class there.
	for (const part of splitTopLevel(unwrapIs(dropHasArguments(selector.replaceAll("&", ".x"))))) {
		const { compounds, combinators } = splitCompounds(dropAttributes(part));
		const subject = compounds.at(-1) ?? "";
		if (compounds.length < 2 || !isUniversal(subject)) {
			continue;
		}
		const anchors = compounds.slice(0, -1);
		if (
			combinators.some((combinator) => combinator === "+" || combinator === "~") ||
			(anchors.some(isAttributeOnly) &&
				anchors.every((compound) => isAttributeOnly(compound) || isUniversal(compound)))
		) {
			return true;
		}
	}
	return false;
}

/**
 * Whether a selector has a structural pseudo-class that a combinator follows,
 * outside `:has()`. It checks the arguments of `:is()`, `:where()`, and
 * `:not()` the same way.
 *
 * @example
 * hasStructuralCombinator(".a>tr:last-child>*"); // => true
 * hasStructuralCombinator(".a>tr:not(:has(+tr))>*"); // => false
 * hasStructuralCombinator(".a>*:last-child"); // => false
 *
 * @param {string} selector
 * @returns {boolean}
 */
export function hasStructuralCombinator(selector) {
	for (const part of splitTopLevel(dropHasArguments(dropAttributes(selector)))) {
		const trimmed = part.trim();
		if (STRUCTURAL.test(trimmed.slice(0, lastCompoundStart(trimmed)))) {
			return true;
		}
		for (const match of trimmed.matchAll(/:(?:is|where|not|matches)\(/g)) {
			let depth = 0;
			let end = match.index + match[0].length - 1;
			const open = end;
			for (; end < trimmed.length; end++) {
				if (trimmed[end] === "(") {
					depth++;
				} else if (trimmed[end] === ")" && --depth === 0) {
					break;
				}
			}
			if (hasStructuralCombinator(trimmed.slice(open + 1, end))) {
				return true;
			}
		}
	}
	return false;
}

/**
 * Whether a selector has a `:has()` that tests a sibling, or a `:has()` that
 * a combinator follows and whose argument reaches past the anchor's
 * children. It checks the arguments of `:is()`, `:where()`, and `:not()` the
 * same way.
 *
 * @example
 * hasCostlyHas(".a:has(.b) .c"); // => true
 * hasCostlyHas(".a:has(> .b .c) .d"); // => true
 * hasCostlyHas(".a > tr:not(:has(+tr)) > *"); // => true
 * hasCostlyHas(".a:has(> input:checked) .c"); // => false
 * hasCostlyHas(".a:has(.b)"); // => false
 *
 * @param {string} selector
 * @returns {boolean}
 */
export function hasCostlyHas(selector) {
	// Why: an escaped character, such as `\+` or `\(` in a class name, is not syntax, and CSS reads `:HAS(` as `:has(`.
	const normalized = dropAttributes(selector)
		.replace(/\\./g, "e")
		.replace(/:[a-z-]+\(/gi, (name) => name.toLowerCase());
	for (const part of splitTopLevel(normalized)) {
		const trimmed = part.trim();
		/** @param {string} argument */
		const testsSibling = (argument) =>
			splitTopLevel(argument).some((alternative) => /^\s*[+~]/.test(alternative));
		if (hasArguments(trimmed).some(testsSibling)) {
			return true;
		}
		const outer = dropHasArguments(trimmed);
		const anchors = outer.slice(0, lastCompoundStart(outer)).split(":has(").length - 1;
		if (hasArguments(trimmed).slice(0, anchors).some(reachesPastChildren)) {
			return true;
		}
		// Why the original text: an emptied `:has()` argument would lose its child-chain exemption.
		for (const match of trimmed.matchAll(/:(?:is|where|not|matches)\(/g)) {
			let depth = 0;
			let end = match.index + match[0].length - 1;
			const open = end;
			for (; end < trimmed.length; end++) {
				if (trimmed[end] === "(") {
					depth++;
				} else if (trimmed[end] === ")" && --depth === 0) {
					break;
				}
			}
			if (hasCostlyHas(trimmed.slice(open + 1, end))) {
				return true;
			}
		}
	}
	return false;
}

/**
 * A selector with its attribute values emptied, its escapes made letters, and its pseudo-class names in lower case.
 *
 * @param {string} selector
 * @returns {string}
 */
const normalizeForHas = (selector) =>
	dropAttributes(selector)
		.replace(/\\./g, "e")
		.replace(/:[a-z-]+\(/gi, (name) => name.toLowerCase());

/**
 * Whether the subject of a selector is an `:is()` or `:where()` that holds a
 * whole selector with a universal subject, as Tailwind compiles `space-*`,
 * `divide-*`, and `*:`. Chromium cannot skip such a rule by the class inside
 * it, so it tries the rule on each element of the page.
 *
 * @example
 * hasWrappedUniversalSubject(":where(.space-y-2 > :not(:last-child))"); // => true
 * hasWrappedUniversalSubject(":is(.a > *)"); // => true
 * hasWrappedUniversalSubject(":where(.between) > :where(:not(:last-child))"); // => false
 * hasWrappedUniversalSubject(":is(.a .b)"); // => false
 *
 * @param {string} selector
 * @returns {boolean}
 */
export function hasWrappedUniversalSubject(selector) {
	return splitTopLevel(dropAttributes(selector)).some((part) => {
		const subject = splitCompounds(part).compounds.at(-1) ?? "";
		const wrapped = /^:(?:is|where)\(([^]*)\)(?:::?[\w-]+)*$/i.exec(subject)?.[1];
		if (wrapped == null) {
			return false;
		}
		return splitTopLevel(wrapped).some((inner) => {
			const { compounds } = splitCompounds(dropHasArguments(inner));
			return compounds.length > 1 && isUniversal(compounds.at(-1) ?? "");
		});
	});
}

/** The message for a selector whose whole selector sits in the subject's `:is()` or `:where()`. */
const wrappedHint =
	"This rule wraps a whole selector with a universal subject in `:is()` or `:where()`, as Tailwind's `space-*`, `divide-*`, and `*:` do, so Chromium tries it on each element of the page. Use mantle's `between:` variant or `[&>*]:`, which keep the class outside.";

/**
 * Whether a selector reads a state of `:root`, `html`, or `body`, such as an
 * attribute, a `:not()`, or a `:has()`, before a combinator. A change of that
 * state restyles each element the rule can match: Chromium invalidates an
 * attribute by its name, and checks a `:has()` on the root again for each DOM
 * change on the page.
 *
 * @example
 * hasRootStateAnchor(":root:not([data-x]) .a"); // => true
 * hasRootStateAnchor("html:has(dialog[open]) body"); // => true
 * hasRootStateAnchor(":root[data-x]::view-transition-old(root)"); // => false
 * hasRootStateAnchor(":root:active-view-transition .a"); // => false
 *
 * @param {string} selector
 * @returns {boolean}
 */
export function hasRootStateAnchor(selector) {
	// Why theme state passes: a theme change restyles the whole page through the
	// color tokens on the root, so a rule under it adds no style pass.
	let themeless = selector.replace(
		/\[\s*data-(?:applied-)?theme\s*(?:[~|^$*]?=[^\]]*)?\]|\.(?:dark|light)(?![\w-])/g,
		"",
	);
	for (let previous = ""; previous !== themeless;) {
		previous = themeless;
		themeless = themeless.replace(/:(?:not|is|where)\(\s*(?:,\s*)*\)/g, "");
	}
	return splitTopLevel(normalizeForHas(themeless)).some(rootStateIn);
}

/**
 * Whether a selector reads a root state before its subject: in a compound
 * before a combinator, or in a `:not()`, `:is()`, or `:where()` of any compound,
 * as `.a:not(html[data-x] *)` does.
 *
 * @param {string} selector
 * @returns {boolean}
 */
function rootStateIn(selector) {
	const { compounds } = splitCompounds(selector.trim());
	return (
		compounds.slice(0, -1).some(anchorsRootState) ||
		compounds.some((compound) =>
			wrappers(compound, "not|is|where").some(({ args }) => args.some(rootStateIn)),
		)
	);
}

/** A root element in a compound, but not a class or id named after one, such as `.html`. */
const ROOT = /:root(?![\w-])|(?<![\w.#:-])(?:html|body)(?![\w-])/i;

/** A state test: an attribute, a class, a `:not()`, or a `:has()`. */
const STATE = /[[.]|:not\(|:has\(/;

/**
 * Whether a compound before a combinator reads a root state: the root and a
 * state in any order (`.x:root`), a root in an `:is()` or `:where()` beside the
 * state (`:is(html, body)[x]`, as CSS nesting resolves `html, body { &[x] … }`),
 * a state in a wrapper beside the root (`:root:where([x])`), or a root state
 * inside a wrapper. A root in a `:not()` (`.a:not(body)`) is not an anchor.
 *
 * @param {string} compound
 * @returns {boolean}
 */
function anchorsRootState(compound) {
	const found = wrappers(compound, "is|where");
	let outside = compound;
	for (const { text } of found) {
		outside = outside.replace(text, "");
	}
	let positive = outside;
	for (const { text } of wrappers(outside, "not")) {
		positive = positive.replace(text, "");
	}
	/** @param {string} argument */
	const isRootOnly = (argument) => {
		const parts = splitCompounds(argument).compounds;
		return parts.length === 1 && ROOT.test(parts[0] ?? "") && !STATE.test(parts[0] ?? "");
	};
	const rooted = ROOT.test(positive) || found.some(({ args }) => args.some(isRootOnly));
	const state =
		STATE.test(outside) ||
		found.some(({ args }) =>
			args.some((argument) => !isRootOnly(argument) && STATE.test(argument)),
		);
	return (
		(rooted && state) ||
		found.some(({ args }) =>
			args.some((argument) => splitCompounds(argument).compounds.some(anchorsRootState)),
		)
	);
}

/**
 * Each pseudo-class that `names` lists in a compound, with its whole text and
 * its arguments, nested parentheses kept whole.
 *
 * @param {string} compound
 * @param {string} names
 * @returns {{ text: string, args: string[] }[]}
 */
function wrappers(compound, names) {
	/** @type {{ text: string, args: string[] }[]} */
	const found = [];
	const pattern = new RegExp(`^:(?:${names})\\(`, "i");
	for (let index = 0; index < compound.length; index++) {
		const name = pattern.exec(compound.slice(index))?.[0];
		if (name == null) {
			continue;
		}
		const open = index + name.length - 1;
		let depth = 0;
		let end = open;
		for (; end < compound.length; end++) {
			if (compound[end] === "(") {
				depth++;
			} else if (compound[end] === ")" && --depth === 0) {
				break;
			}
		}
		found.push({
			text: compound.slice(index, end + 1),
			args: splitTopLevel(compound.slice(open + 1, end)),
		});
		index = end;
	}
	return found;
}

/**
 * The variants of one Tailwind class that put a structural pseudo-class before
 * a combinator: an arbitrary variant such as `[&>tr:last-child>*]`, a
 * `group-first` or `in-[tr:last-child]` variant, or a structural variant that
 * a combinator variant follows, such as `first:*:`. Tailwind applies the
 * variants from left to right, so a later variant wraps an earlier one.
 *
 * @example
 * structuralVariants("md:[&>tr:last-child>*]:border-b"); // => ["[&>tr:last-child>*]"]
 * structuralVariants("first:*:p-2"); // => ["*"]
 *
 * @param {string} token
 * @returns {string[]}
 */
export function structuralVariants(token) {
	return classifyVariants(token).map(({ variant }) => variant);
}

/**
 * The variants that `structuralVariants` returns, each with the fixes it needs:
 * `structural` for a structural pseudo-class before a combinator, `universal`
 * for a universal subject trap in the selector the arbitrary variants build.
 *
 * @example
 * classifyVariants("[&+tr]:[&>*]:p-2"); // => [{ variant: "[&>*]", structural: false, universal: true }]
 *
 * @param {string} token
 * @returns {VariantReport[]}
 */
function classifyVariants(token) {
	/** @type {VariantReport[]} */
	const found = [];
	let depth = 0;
	let start = 0;
	let structuralBefore = false;
	// Why compose: `[&+tr]:[&>*]:` builds `.x+tr>*`, a trap that neither variant shows alone.
	let composed = "&";
	// Why apart from `composed`: it also reads the `has-*` and `*` variants, and only for `:has()`.
	let hasComposed = "&";
	/**
	 * The root-state reports, merged into `found` by variant at the end.
	 *
	 * @type {VariantReport[]}
	 */
	const pending = [];
	/**
	 * Reports a root state that `next` adds to the selector so far.
	 *
	 * @param {string} variant
	 * @param {string} next
	 */
	const pageWide = (variant, next) => {
		const rootState =
			!hasRootStateAnchor(hasComposed.replaceAll("&", ".x")) &&
			hasRootStateAnchor(next.replaceAll("&", ".x"));
		if (rootState) {
			pending.push({ variant, rootState });
		}
	};
	/**
	 * @param {string} variant
	 * @param {string} selector
	 */
	const addHas = (variant, selector) => {
		const next = selector.replaceAll("&", hasComposed);
		if (!hasCostlyHas(hasComposed) && hasCostlyHas(next)) {
			found.push({ variant, structural: false, universal: false, has: true });
		}
		pageWide(variant, next);
		hasComposed = next;
	};
	/** @type {string | null} */
	let quote = null;
	for (let index = 0; index < token.length; index++) {
		const char = token[index];
		// Why: a `(` or `:` in a quoted attribute value is text, not syntax.
		if (quote != null) {
			if (char === "\\") {
				index++;
			} else if (char === quote) {
				quote = null;
			}
		} else if (char === "'" || char === '"') {
			quote = char;
		} else if (char === "[" || char === "(") {
			depth++;
		} else if (char === "]" || char === ")") {
			depth--;
		} else if (char === ":" && depth === 0) {
			const variant = token.slice(start, index);
			start = index + 1;
			const relative = RELATIVE_ARBITRARY_VARIANT.exec(variant);
			const hasArbitrary = /^(not-)?has-\[(.+)\]$/.exec(variant);
			const relativeHas = /^(?:not-)?(group|peer|in)-(not-)?has-(?:\[(.+)\]|[^/]+)(?:\/\S+)?$/.exec(
				variant,
			);
			if (hasArbitrary != null) {
				const argument = (hasArbitrary[2] ?? "").replace(/(?<!\\)_/g, " ");
				addHas(
					variant,
					hasArbitrary[1] == null ? `&:has(${argument})` : `&:not(:has(${argument}))`,
				);
			} else if (/^(?:not-)?has-/.test(variant)) {
				addHas(variant, "&:has(.x)");
			} else if (relativeHas != null) {
				// Why `.x` for a named variant: `group-has-checked` tests any descendant.
				const argument = (relativeHas[3] ?? ".x").replace(/(?<!\\)_/g, " ");
				const test = relativeHas[2] == null ? `:has(${argument})` : `:not(:has(${argument}))`;
				const relation = `.g${test} ${relativeHas[1] === "peer" ? "~ " : ""}&`;
				addHas(variant, relation);
				// Why: a peer's `~` before a later `>*` is the universal-subject trap.
				composed = relation.replace("&", composed);
			} else if (variant === "marker" || variant === "selection") {
				// Why: Tailwind emits `& *::marker` beside `&::marker`, so the rule reaches the descendants.
				addHas(variant, "& *");
			} else if (variant === "*" || variant === "**" || variant === "between") {
				// Why `between`: mantle's variant styles the children too (`mantle.css`).
				addHas(variant, variant === "**" ? "& *" : "& > *");
			} else if (
				variant.startsWith("[") &&
				variant.endsWith("]") &&
				!variant.includes("&") &&
				!variant.startsWith("[@")
			) {
				// Why not `[@…]`: a feature query, such as `@supports`, holds no selector.
				// Why: an arbitrary variant with no `&` still compiles, with the selector on the element.
				addHas(variant, `&:is(${variant.slice(1, -1).replace(/(?<!\\)_/g, " ")})`);
			} else if (/^not-in-\[.+\]$/.test(variant)) {
				// Why: Tailwind compiles `not-in-[x]:` to `&:not(:where(x) *)`, so a `:has()` in `x` tests each descendant.
				addHas(variant, `&:not(:where(${variant.slice(8, -1).replace(/(?<!\\)_/g, " ")}) *)`);
			} else if (relative != null || /^not-\[.+\]$/.test(variant)) {
				// Why: `group-[…]`, `peer-[…]`, `in-[…]`, and `not-[…]` can hold a `:has()` too.
				const inner = (relative?.[1] ?? variant.slice(5, -1)).replace(/(?<!\\)_/g, " ");
				const anchor = inner.includes("&") ? inner.replaceAll("&", ".g") : `.g:is(${inner})`;
				// Why an `if` chain: a lookup with a `string` key gives a type that can be `undefined`.
				let relation = `${anchor} ~ &`;
				if (relative == null) {
					relation = `&:not(${inner})`;
				} else if (variant.startsWith("in-")) {
					relation = `:where(${inner}) &`;
				} else if (variant.startsWith("group-")) {
					relation = `${anchor} &`;
				}
				addHas(variant, relation);
			}
			if (variant.startsWith("[") && variant.endsWith("]") && variant.includes("&")) {
				// Why the swap: Tailwind reads `_` as a space in an arbitrary value.
				const selector = variant.slice(1, -1).replace(/(?<!\\)_/g, " ");
				const selfStart = lastCompoundStart(selector);
				const addsCombinator = selector.indexOf("&") < selfStart;
				composed = selector.replaceAll("&", composed);
				const structural =
					hasStructuralCombinator(selector) || (structuralBefore && addsCombinator);
				const universal =
					hasUniversalSubjectTrap(composed) ||
					hasWrappedUniversalSubject(composed.replaceAll("&", ".x"));
				const hasNext = selector.replaceAll("&", hasComposed);
				const has = !hasCostlyHas(hasComposed) && hasCostlyHas(hasNext);
				pageWide(variant, hasNext);
				hasComposed = hasNext;
				if (structural || universal || has) {
					found.push({ variant, structural, universal, has });
				}
				const self = dropHasArguments(dropAttributes(selector.slice(selfStart)));
				structuralBefore = (structuralBefore && !addsCombinator) || STRUCTURAL.test(self);
			} else if (relative != null) {
				// Why `structuralBefore` stays: the relative selector goes in front, so the element's own compound stays last.
				if (STRUCTURAL.test(dropHasArguments(dropAttributes(relative[1] ?? "")))) {
					found.push({ variant, structural: true, universal: false });
				}
			} else if (STRUCTURAL_RELATIVE_VARIANT.test(variant)) {
				found.push({ variant, structural: true, universal: false });
				structuralBefore = false;
			} else if (variant === "*" || variant === "**") {
				if (structuralBefore) {
					found.push({ variant, structural: true, universal: false });
				}
				structuralBefore = false;
			} else if (
				STRUCTURAL_SELF_VARIANT.test(variant) ||
				(/^not-\[.+\]$/.test(variant) && STRUCTURAL.test(dropAttributes(variant.slice(5, -1))))
			) {
				structuralBefore = true;
			}
		}
	}
	/** @type {VariantReport[]} */
	const merged = [];
	for (const entry of [...found, ...pending]) {
		const same = merged.find((item) => item.variant === entry.variant);
		if (same == null) {
			merged.push({ structural: false, universal: false, ...entry });
		} else {
			for (const key of /** @type {const} */ (["structural", "universal", "has", "rootState"])) {
				same[key] = same[key] === true || entry[key] === true;
			}
		}
	}
	return merged;
}

/** @type {Rule} */
const noStructuralCombinator = {
	meta: {},
	create(context) {
		/**
		 * @param {ReportTarget} node
		 * @param {string} value
		 */
		function check(node, value) {
			for (const token of value.split(/\s+/)) {
				for (const { variant, structural, universal, has, rootState } of classifyVariants(token)) {
					const hint = [
						structural && fixHint,
						universal && universalHint,
						has && hasHint,
						rootState && rootStateHint,
					]
						.filter(Boolean)
						.join(" ");
					context.report({ message: `\`${variant}\` in \`${token}\`: ${hint}`, node });
				}
			}
		}
		return {
			Literal(node) {
				if (typeof node.value === "string") {
					check(node, node.value);
				}
			},
			TemplateElement(node) {
				check(node, node.value.raw);
			},
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: {
		"no-structural-combinator": noStructuralCombinator,
	},
};

export {
	//,
	fixHint,
	hasHint,
	rootStateHint,
	universalHint,
	wrappedHint,
};
export default plugin;
