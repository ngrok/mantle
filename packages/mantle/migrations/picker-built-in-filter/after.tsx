import { Combobox } from "@ngrok/mantle/combobox";
import { MultiSelect as Tags } from "@ngrok/mantle/multi-select";
import { Combobox as Other } from "other-library";

// A root that filters its own items, with both props: one insert.
type OwnersProps = { query: string; setQuery: (value: string) => void; owners: string[] };

export const Owners = ({ query, setQuery, owners }: OwnersProps) => (
	<Combobox.Root inputValue={query} shouldFilter={false} onInputValueChange={setQuery}>
		<Combobox.Input aria-label="Owner" />
		<Combobox.Content>
			{owners.map((owner) => (
				<Combobox.Item key={owner} value={owner} />
			))}
		</Combobox.Content>
	</Combobox.Root>
);

// An aliased MultiSelect with only onInputValueChange.
export const Fruits = ({ setQuery }: { setQuery: (value: string) => void }) => (
	<Tags.Root onInputValueChange={setQuery} shouldFilter={false}>
		<Tags.Content />
	</Tags.Root>
);

// Negative: already set.
export const Kept = ({ query }: { query: string }) => (
	<Combobox.Root inputValue={query} shouldFilter>
		<Combobox.Content />
	</Combobox.Root>
);

// Negative: no text props, so the built-in filter is right.
export const Plain = () => (
	<Combobox.Root defaultInputValue="a">
		<Combobox.Content />
	</Combobox.Root>
);

// Negative: another library's part.
export const Foreign = ({ query }: { query: string }) => <Other.Root inputValue={query} />;

// Negative: a parameter shadows the import.
export const Shadowed = ({ Combobox, query }: { Combobox: typeof Other; query: string }) => (
	<Combobox.Root inputValue={query} />
);

// Negative: a function declaration with the import's name shadows it.
export function shadowedByFunction(query: string) {
	function Combobox() {
		return <Combobox.Root inputValue={query} />;
	}
	return Combobox;
}

// Negative: a `var` in a nested block binds in the whole function, so it shadows the import.
/* oxlint-disable no-var, block-scoped-var -- Why: the fixture covers a function-scoped `var` that the codemod must skip. */
export function shadowedByVar({ query, other }: { query: string; other: boolean }) {
	if (other) {
		var Combobox = Other;
	}
	return <Combobox.Root inputValue={query} />;
}

// Negative: a `for…of` loop's `var` binds in the whole function.
export function shadowedByLoop({ query, list }: { query: string; list: (typeof Other)[] }) {
	for (var Combobox of list) {
		if (Combobox === Other) {
			break;
		}
	}
	return <Combobox.Root inputValue={query} />;
}

// Negative: a named generator expression's own name shadows the import.
export const shadowedByGenerator = function* Combobox(query: string) {
	yield <Combobox.Root inputValue={query} />;
};

// Positive: a block name in a `var` loop's body does not shadow the import outside the loop.
export function loopBody({ query, list }: { query: string; list: string[] }) {
	for (var item of list) {
		const Combobox = item;
		if (Combobox === "") {
			break;
		}
	}
	return <Combobox.Root inputValue={query} shouldFilter={false} />;
}
/* oxlint-enable no-var, block-scoped-var */
