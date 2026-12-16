import { Input, SearchInput } from "@ngrok/mantle/input";

// Negative: an enum already names `NumberInput`, so the number site stays manual.
export enum NumberInput {
	Code,
}

export function Replicas() {
	return <Input type="number" aria-label="Replicas" />;
}

// The search field still migrates.
export function Search() {
	return <SearchInput aria-label="Search" />;
}
