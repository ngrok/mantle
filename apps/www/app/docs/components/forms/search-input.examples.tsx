import { Field } from "@ngrok/mantle/field";
import { FocusShortcut } from "@ngrok/mantle/focus-shortcut";
import { SearchInput } from "@ngrok/mantle/input";
import { useState } from "react";

import { PreviewCanvas } from "~/components/preview-canvas";

function SearchEndpoints() {
	const [query, setQuery] = useState("");

	return (
		<SearchInput
			className="max-w-sm"
			aria-label="Search endpoints"
			placeholder="Search endpoints"
			value={query}
			onChange={(event) => setQuery(event.target.value)}
		/>
	);
}

/** The first example on the Search Input docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas>
			<SearchEndpoints />
		</PreviewCanvas>
	);
}

/** The "With a Field" example on the Search Input docs page. */
export function WithAFieldExample() {
	return (
		<PreviewCanvas>
			<Field.Item className="max-w-sm" name="search-tools">
				<Field.Label>Search tools</Field.Label>
				<Field.Control>
					<SearchInput placeholder="Search tools, teams, and tags" />
				</Field.Control>
				<Field.Description>Matches the name, the team, and each tag.</Field.Description>
			</Field.Item>
		</PreviewCanvas>
	);
}

/** The "Focus shortcut" example on the Search Input docs page. */
export function FocusShortcutExample() {
	return (
		<PreviewCanvas>
			<FocusShortcut.Root>
				<FocusShortcut.Field>
					<SearchInput className="max-w-sm" aria-label="Search models" placeholder="Search models">
						<FocusShortcut.Hint />
					</SearchInput>
				</FocusShortcut.Field>
			</FocusShortcut.Root>
		</PreviewCanvas>
	);
}
