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

// Negative: a `children` prop needs a choice, since the part renders its own `<input>`.
export function SearchChildrenProp() {
	return <Input type="search" aria-label="Search" children={<InputCapture name="q" />} />;
}

// Negative: a second capture is not part of the pair the rewrite removes.
export function SearchTwoCaptures() {
	return (
		<Input type="search" aria-label="Search">
			<MagnifyingGlassIcon />
			<InputCapture />
			<InputCapture />
		</Input>
	);
}

// Negative: an entity after the pair would be lost.
export function SearchEntity() {
	return (
		<Input type="search" aria-label="Search">
			<MagnifyingGlassIcon />
			<InputCapture />
			&hellip;
		</Input>
	);
}

// Negative: a parameter can hand in another capture.
const defaultCapture = InputCapture;
export function SearchInjectedCapture({
	InputCapture = defaultCapture,
}: {
	InputCapture?: typeof defaultCapture;
}) {
	return (
		<Input type="search" aria-label="Search">
			<MagnifyingGlassIcon />
			<InputCapture />
		</Input>
	);
}

// Negative: with children, `Input` styles only the chrome, and `SearchInput` styles the input too.
export function SearchStyled() {
	return (
		<Input type="search" aria-label="Search" style={{ padding: 20 }}>
			<MagnifyingGlassIcon />
			<InputCapture />
		</Input>
	);
}

// A line comment before the last attribute keeps its newline.
export function SearchCommented() {
	return (
		<Input
			aria-label="Search"
			// Use the native clear button.
			type="search"
		>
			<MagnifyingGlassIcon />
			<InputCapture />
		</Input>
	);
}

// Negative: a comment before the name defeats the rename, so the site stays manual.
export const Commented = < /* units */ Input type="number" aria-label="Units" />;
