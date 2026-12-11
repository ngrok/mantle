import { SegmentedControl } from "@ngrok/mantle/segmented-control";
import { SegmentedControl as Segments } from "@ngrok/mantle/segmented-control";
import { Icon } from "@ngrok/mantle/icon";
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

// Moved: other spellings of the sr-only class.
export const Quotes = () => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value="list">
			<ListIcon />
			<span className='sr-only'>List</span>
		</SegmentedControl.Item>
		<SegmentedControl.Item value="grid">
			<SquaresFourIcon />
			<span className={"sr-only"}>Grid</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Untouched: a line comment in the tag.
export const Commented = () => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value="list" // keep
		>
			<ListIcon />
			<span className="sr-only">List</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Untouched: a component without an `Icon` name can be a control.
export const Component = ({ Help }: { Help: () => JSX.Element }) => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value="list">
			<Help />
			<span className="sr-only">List</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Moved: a braced single-quoted class.
export const BracedSingle = () => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value="list">
			<ListIcon />
			<span className={'sr-only'}>List</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Untouched: an intrinsic element is a control, not an icon.
export const Control = () => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value="list">
			<input type="button" value="Help" />
			<span className="sr-only">Option</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Untouched: a name over two lines.
export const Multiline = () => (
	<SegmentedControl.Root aria-label="Layout" defaultValue="list">
		<SegmentedControl.Item value="list">
			<ListIcon />
			<span className="sr-only">
				Show every endpoint in this account as a grid of cards, grouped by the region that serves it
			</span>
		</SegmentedControl.Item>
	</SegmentedControl.Root>
);

// Untouched: a `var` in a block shadows the import in the whole function.
/* oxlint-disable no-var, block-scoped-var -- the fixture pins a function-wide `var` binding. */
export function renderVarShadowed({ Other }: { Other: typeof AcmeSegmentedControl }) {
	if (Other) {
		var Segments = Other;
	}
	return (
		<Segments.Item value="list">
			<ListIcon />
			<span className="sr-only">List</span>
		</Segments.Item>
	);
}

// Untouched: a class expression's own name shadows the import in its body.
export const classShadowed = (Other: typeof AcmeSegmentedControl) =>
	class Segments {
		static Item = Other.Item;
		view() {
			return (
				<Segments.Item value="list">
					<ListIcon />
					<span className="sr-only">List</span>
				</Segments.Item>
			);
		}
	};

// Rewritten: mantle's own `Icon` is an icon too.
export const MantleIcon = () => (
	<SegmentedControl.Item value="list">
		<Icon svg={<ListIcon />} />
		<span className="sr-only">List</span>
	</SegmentedControl.Item>
);

// Untouched: an abstract class's name shadows the import in its scope.
export function renderAbstractShadowed(Other: typeof AcmeSegmentedControl) {
	abstract class Segments {
		static Item = Other.Item;
		abstract view(): JSX.Element;
	}
	return (
		<Segments.Item value="list">
			<ListIcon />
			<span className="sr-only">List</span>
		</Segments.Item>
	);
}

// Untouched: a namespace shadows the import in its body.
export namespace Legacy {
	export namespace Segments {
		export const Item = "button";
	}
	export const view = (
		<Segments.Item value="list">
			<ListIcon />
			<span className="sr-only">List</span>
		</Segments.Item>
	);
}
