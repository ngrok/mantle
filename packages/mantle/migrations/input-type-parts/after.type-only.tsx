import { Input, NumberInput, type SearchInput } from "@ngrok/mantle/input";

// Negative: a type-only import already names `SearchInput`, so the search site stays manual.
export type Search = typeof SearchInput;

export function Query() {
	return <Input type="search" aria-label="Search" />;
}

// The number field still migrates.
export function Replicas() {
	return <NumberInput aria-label="Replicas" />;
}
