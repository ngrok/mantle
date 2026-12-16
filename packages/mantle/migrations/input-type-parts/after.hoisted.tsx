import { Input, SearchInput, Input as Looped, InputCapture } from "@ngrok/mantle/input";
import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";

function CustomCapture() {
	return <input aria-label="Custom" />;
}

// Negative: a `var` in a nested block covers the whole function, so the capture is not mantle's.
export function SearchHoistedCapture() {
	{
		var InputCapture = CustomCapture;
	}
	return (
		<Input type="search" aria-label="Search">
			<MagnifyingGlassIcon />
			<InputCapture />
		</Input>
	);
}

// Negative: a `var` in a `for` head covers the whole function.
export function Loop({ items }: { items: Array<() => null> }) {
	for (var Looped of items) {
		Looped();
	}
	return <Looped type="number" aria-label="Count" />;
}

// The plain search field still migrates.
export function Search() {
	return <SearchInput aria-label="Search" />;
}

export const Imported = [Looped, InputCapture];
