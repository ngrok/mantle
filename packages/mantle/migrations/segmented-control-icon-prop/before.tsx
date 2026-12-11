import { SegmentedControl } from "@ngrok/mantle/segmented-control";
import { SegmentedControl as Segments } from "@ngrok/mantle/segmented-control";
import { ListIcon } from "@ngrok/mantle-icons/List";
import type { SegmentedControl as AcmeSegmentedControl } from "acme-ui";
import { SquaresFourIcon } from "@ngrok/mantle-icons/SquaresFour";

export const Layout = () => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list" className="w-fit">
		<SegmentedControl.Item value="list">
			<ListIcon aria-hidden className="size-5" />
			<span className="sr-only">List</span>
		</SegmentedControl.Item>
		<SegmentedControl.Item value="grid" disabled>
			<SquaresFourIcon />
			<span className="sr-only">Grid</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

export const Aliased = () => (
	<Segments.Root aria-label="Layout" defaultValue="list">
		<Segments.Item value="list">
			<ListIcon />
			<span className="sr-only">List</span>
		</Segments.Item>
	</Segments.Root>
);

// Manual: the name is an expression, and the icon is an expression.
type Option = { value: string; label: string; icon: JSX.Element };
export const Dynamic = ({ option }: { option: Option }) => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value={option.value}>
			{option.icon}
			<span className="sr-only">{option.label}</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Manual: a spread can carry icon or aria-label.
export const Spread = (props: { value: string }) => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item {...props}>
			<ListIcon />
			<span className="sr-only">List</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Untouched: a visible label beside the icon.
export const Labeled = () => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value="list">
			<ListIcon />
			<span>List</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Untouched: a shadowed name.
export function Shadowed({ SegmentedControl }: { SegmentedControl: typeof AcmeSegmentedControl }) {
	return (
		<SegmentedControl.Item value="list">
			<ListIcon />
			<span className="sr-only">List</span>
		</SegmentedControl.Item>
	);
}
