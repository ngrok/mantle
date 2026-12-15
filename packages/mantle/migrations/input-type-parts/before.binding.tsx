import { Input } from "@ngrok/mantle/input";
import { Component } from "react";

// Negative: a class expression named `SearchInput` would render itself, so the search site stays manual.
export const Page = class SearchInput extends Component {
	render() {
		return <Input type="search" aria-label="Search" />;
	}
};

// The number field still migrates.
export function Replicas() {
	return <Input type="number" aria-label="Replicas" />;
}
