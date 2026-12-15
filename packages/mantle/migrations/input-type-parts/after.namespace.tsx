import { Input, NumberInput } from "@ngrok/mantle/input";
import * as SearchInput from "./search";

export const Search = SearchInput;

// Negative: a namespace import already names `SearchInput`, so the search site stays manual.
export function Query() {
	return <Input type="search" aria-label="Search" />;
}

// The number field still migrates.
export function Replicas() {
	return <NumberInput aria-label="Replicas" />;
}
