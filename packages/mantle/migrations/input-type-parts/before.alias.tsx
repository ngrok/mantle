import { Input as Field, Input as TextField } from "@ngrok/mantle/input";
import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
import { Input as OtherInput } from "other-ui";
import type { ReactNode } from "react";

declare function preview(node: ReactNode): void;

// An aliased import migrates, and the parts are added once for both aliases.
export function Replicas() {
	return <Field type="number" min={1} aria-label="Replicas" />;
}

export function Search() {
	return <TextField type="search" aria-label="Search" />;
}

// Only the outer field loses its type; the nested native input keeps it.
export function Limit() {
	return <Field type="number" aria-label="Limit" onFocus={() => preview(<input type="number" />)} />;
}

// Negative: a text field keeps the alias.
export function Email() {
	return <Field type="email" aria-label="Email" />;
}

// Negative: another library's `Input` keeps its type.
export function Foreign() {
	return <OtherInput type="number" />;
}

// Negative: a local `InputCapture` is not the one `SearchInput` renders, so the
// site stays manual.
const InputCapture = () => null;

export function SearchWithLocalCapture() {
	return (
		<TextField type="search" aria-label="Search">
			<MagnifyingGlassIcon />
			<InputCapture />
		</TextField>
	);
}

// Only the outer field migrates; the nested compound field keeps its type.
export function NestedCompound() {
	return (
		<TextField
			type="search"
			aria-label="Search"
			onFocus={() =>
				preview(
					<Field type="number">
						<InputCapture name="port" />
					</Field>,
				)
			}
		/>
	);
}

// Negative: a site in a prop of a field that does not migrate stays manual.
export function NestedInPlainField() {
	return (
		<Field
			aria-label="Name"
			onFocus={() => preview(<TextField type="search" aria-label="Search" />)}
		/>
	);
}
