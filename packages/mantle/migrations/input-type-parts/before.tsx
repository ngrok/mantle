import { Input, InputCapture } from "@ngrok/mantle/input";
import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
import { useState } from "react";

export function SearchSelfClosing({
	query,
	onQuery,
}: {
	query: string;
	onQuery: (value: string) => void;
}) {
	return (
		<Input
			type="search"
			aria-label="Search endpoints"
			value={query}
			onChange={(event) => onQuery(event.target.value)}
		/>
	);
}

export function SearchSingleQuoted() {
	return <Input type='search' aria-label="Search" />;
}

export function SearchExpression() {
	return <Input type={"search"} aria-label="Search" />;
}

export function SearchWithIcon() {
	return <Input type="search" aria-label="Search instances" className="max-w-md">
		<MagnifyingGlassIcon />
		<InputCapture />
	</Input>;
}

export function Replicas() {
	const [replicas, setReplicas] = useState(1);
	return (
		<Input
			type="number"
			min={1}
			value={replicas}
			onChange={(event) => setReplicas(Number(event.target.value))}
		/>
	);
}

// Negative: the capture carries its own props, so the site stays manual.
export function SearchCaptureProps() {
	return (
		<Input className="h-11">
			<MagnifyingGlassIcon />
			<InputCapture type="search" aria-label="Search scopes" />
		</Input>
	);
}

// Negative: a child other than the icon and a bare capture.
export function SearchWithHint() {
	return (
		<Input type="search" aria-label="Search">
			<MagnifyingGlassIcon />
			<InputCapture />
			<span>/</span>
		</Input>
	);
}

// Negative: a spread can set the type.
export function SearchSpread(props: { type: "search" }) {
	return <Input aria-label="Search" type="search" {...props} />;
}

// Negative: a text field keeps `Input`.
export function Email() {
	return <Input type="email" aria-label="Email" />;
}

// Negative: a parameter shadows the import.
export function Shadowed({ Input }: { Input: (props: { type: string }) => null }) {
	return <Input type="search" />;
}
