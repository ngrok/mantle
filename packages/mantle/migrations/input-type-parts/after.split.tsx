import type { InputProps } from "@ngrok/mantle/input";
import { Input as Field, NumberInput, SearchInput } from "@ngrok/mantle/input";
import { Input as TextField } from "@ngrok/mantle/input";
import { Input as Picked } from "@ngrok/mantle/input";

export type Props = InputProps;

// The parts go on the first value import, once.
export function Replicas() {
	return <NumberInput aria-label="Replicas" />;
}

export function Search() {
	return <SearchInput aria-label="Search" />;
}

// Negative: a destructured `var` covers the whole function and shadows the import.
export function Card(props: { Local: () => null }) {
	{
		var { Local: Picked } = props;
	}
	return <Picked type="number" aria-label="Count" />;
}

export const Plain = Picked;

export const Aliases = [Field, TextField];
