import { Input } from "@ngrok/mantle/input";
import * as SearchInput from "./search";

export const Search = SearchInput;

// Negative: a namespace import already names `SearchInput`, so the search site stays manual.
export function Query() {
	return <Input type="search" aria-label="Search" />;
}

// The number field still migrates.
export function Replicas() {
	return <Input type="number" aria-label="Replicas" />;
}
