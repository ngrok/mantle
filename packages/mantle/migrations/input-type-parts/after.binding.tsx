import { Input, NumberInput } from "@ngrok/mantle/input";
import { Component } from "react";

// Negative: a class expression named `SearchInput` would render itself, so the search site stays manual.
export const Page = class SearchInput extends Component {
	render() {
		return <Input type="search" aria-label="Search" />;
	}
};

// The number field still migrates.
export function Replicas() {
	return <NumberInput aria-label="Replicas" />;
}
