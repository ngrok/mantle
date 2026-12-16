import { Input as Box, NumberInput, Input as input, Input as Hoist } from "@ngrok/mantle/input";

// Negative: JSX reads a lowercase tag as a native `<input>`, not as the import.
export function Native() {
	return <input type="search" aria-label="Search" />;
}

// Negative: a `var` in a block covers the whole function and shadows the import.
export function Hoisted({ ok, Other }: { ok: boolean; Other: () => null }) {
	if (ok) {
		var Hoist = Other;
	}
	return <Hoist type="number" aria-label="Replicas" />;
}

export const Styled = input;
export const Plain = Hoist;

// The other alias still migrates.
export function Replicas() {
	return <NumberInput aria-label="Replicas" />;
}

// Negative: a text field keeps the alias.
export function Email() {
	return <Box type="email" aria-label="Email" />;
}
