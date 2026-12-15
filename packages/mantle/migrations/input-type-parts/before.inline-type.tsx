import type{ Input as T } from "@ngrok/mantle/input";
import { type Input as U, Input } from "@ngrok/mantle/input";

export type Props = [T, U];

// The part goes on the value specifier, not on a type-only import.
export function Search() {
	return <Input type="search" aria-label="Search" />;
}

export const Plain = Input;
