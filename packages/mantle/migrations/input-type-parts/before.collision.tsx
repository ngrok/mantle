import { Input } from "@ngrok/mantle/input";
import { InputCapture } from "@ngrok/mantle/input";
import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";

// Negative: the file defines its own `SearchInput`, so the search sites stay manual.
function SearchInput() {
	return null;
}

export function Search() {
	return <Input type="search" aria-label="Search" />;
}

export function SearchWithIcon() {
	return (
		<Input type="search" aria-label="Search">
			<MagnifyingGlassIcon />
			<InputCapture />
		</Input>
	);
}

// The number field still migrates.
export function Replicas() {
	return <Input type="number" aria-label="Replicas" />;
}

export { SearchInput };
