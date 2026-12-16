/**
 * Re-exports for the Query component.
 *
 * @see https://mantle.ngrok.com/components/forms/query
 */

import * as QueryParts from "./query-parts.js";

/**
 * A single-line filter field where free text and `key:value` qualifiers
 * interleave. The tokens are colored in place, and a suggestion popover
 * completes keys and values while the caret stays in the field. The grammar from
 * `@ngrok/mantle/query-filter` decides the vocabulary.
 *
 * The typed string is the only state, and the caller owns it. Inside a
 * `<form>`, Enter submits the form unless it accepts an active suggestion.
 *
 * @useWhen Filter a list with a typed query of free text and `key:value` qualifiers.
 *
 * @siblings
 * - `SearchInput`: a plain search box with no query language.
 * - `Combobox`: pick one value from a filtered list of options.
 * - `MultiSelect`: pick several values, shown as tags.
 * - `Command`: a `⌘K` palette that runs an action or navigates.
 * - `FocusShortcut`: the slash key (`/`) focuses the field from anywhere on the page.
 *
 * @do For a list in memory, filter it with `filterItemsByQuery` and the same grammar that
 * `Query.Root` takes, so the field and the list agree.
 * @do Keep the query in state or in the URL, and pass it through `value` and `onValueChange`.
 * `Query.Root` has no uncontrolled form.
 * @do For a query that a server runs, declare the grammar with `defineRemoteFilterGrammar`, leave
 * out `items`, and render the rows that the server returns. Do not pass them through
 * `filterItemsByQuery`: a remote grammar matches no item.
 * @dont Parse `key:value` qualifiers out of a plain `Input` by hand. `Query` reads them with the
 * grammar, colors them, and suggests keys and values.
 * @dont Declare the grammar inside a component. The engine caches its tables for each grammar
 * object, so declare it once as a module constant.
 * @dont Use `Query` to pick a value from a list, or to run commands. Use `Combobox`, `MultiSelect`,
 * or `Command`.
 *
 * @see https://mantle.ngrok.com/components/forms/query
 *
 * @example
 * Composition:
 * ```
 * Query.Root
 * ├── Query.Input
 * └── Query.Content
 *     ├── Query.List
 *     │   └── Query.Item
 *     ├── Query.Empty
 *     └── Query.Footer
 *         ├── Query.Legend
 *         └── Query.KeyboardHints
 * ```
 *
 * @example
 * ```tsx
 * const [query, setQuery] = useState("");
 *
 * <Query.Root grammar={projectFilterGrammar} items={projects} value={query} onValueChange={setQuery}>
 *   <Query.Input aria-label="Filter projects" placeholder="Filter projects, or type a filter like is:shared" />
 *   <Query.Content>
 *     <Query.List>{(suggestion) => <Query.Item suggestion={suggestion} />}</Query.List>
 *     <Query.Empty />
 *     <Query.Footer>
 *       <Query.Legend />
 *       <Query.KeyboardHints />
 *     </Query.Footer>
 *   </Query.Content>
 * </Query.Root>
 * ```
 */
const Query = QueryParts;

export {
	//,
	Query,
};

export type {
	//,
	QueryContentProps,
	QueryEmptyProps,
	QueryFooterProps,
	QueryInputProps,
	QueryItemProps,
	QueryKeyboardHintsProps,
	QueryLegendProps,
	QueryListProps,
	QueryRootProps,
} from "./query.js";
