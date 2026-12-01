import { Combobox } from "@ngrok/mantle/combobox";
import { Command } from "@ngrok/mantle/command";
import { DropdownMenu as Menu } from "@ngrok/mantle/dropdown-menu";
import { Icon, Icon as Glyph } from "@ngrok/mantle/icon";
import { MultiSelect, MultiSelect as Picker } from "@ngrok/mantle/multi-select";
import { Sidebar } from "@ngrok/mantle/sidebar";
import { Tabs } from "@ngrok/mantle/tabs";
import { Badge } from "@ngrok/mantle/badge";
import { DropdownMenu, type Sidebar as AcmeSidebar } from "@acme/ui";
import { MultiSelect as AcmeMultiSelect } from "@acme/ui";
import { StatusIcon as AcmeStatusIcon } from "@acme/icons";
// oxlint-disable-next-line mantle/no-barrel-imports -- pins a namespace import of the Phosphor barrel
import * as Phosphor from "@phosphor-icons/react";
import { Link } from "react-router";
import { CaretRightIcon } from "@phosphor-icons/react/CaretRight";
import { FolderIcon } from "@phosphor-icons/react/Folder";
import { ImageIcon } from "@phosphor-icons/react/Image";
import { GearIcon } from "@phosphor-icons/react/Gear";
import { TrashIcon } from "@phosphor-icons/react/Trash";
import { BellIcon as Alerts } from "@phosphor-icons/react/Bell";
import { XIcon } from "@phosphor-icons/react/X";
import { VideoIcon as video } from "@phosphor-icons/react/Video";
// oxlint-disable-next-line mantle/no-barrel-imports -- pins a dist/csr per-icon path
import { HouseIcon } from "@phosphor-icons/react/dist/csr/House";
// oxlint-disable-next-line mantle/no-barrel-imports -- pins a dist/ssr per-icon path
import { UserIcon } from "@phosphor-icons/react/dist/ssr/User";
/* oxlint-disable mantle/no-barrel-imports, no-unused-vars, no-import-type-side-effects --
these imports pin type-only bindings that a rule must not read as a component. */
import type { StarIcon } from "@phosphor-icons/react";
import { type HeartIcon } from "@phosphor-icons/react/Heart";
/* oxlint-enable mantle/no-barrel-imports, no-unused-vars, no-import-type-side-effects */

declare const label: string;
declare const props: { value: string };
declare const linked: boolean;
declare const iconProps: { className?: string };

// An icon child on its own line moves to the prop.
export const SidebarItem = (
	<Sidebar.ItemButton current>
		<GearIcon />
		Settings
	</Sidebar.ItemButton>
);

export const SidebarDisclosure = (
	<Sidebar.DisclosureTrigger>
		<FolderIcon weight="fill" />
		Projects
	</Sidebar.DisclosureTrigger>
);

// An `asChild` part takes the icon from its slotted child.
export const SidebarLink = (
	<Sidebar.ItemButton asChild>
		<Link to="/settings">
			<GearIcon />
			Settings
		</Link>
	</Sidebar.ItemButton>
);

// The aliased import matches. The space after the icon goes with it.
export const MenuItems = (
	<Menu.Content>
		<Menu.Item onSelect={() => {}}>
			<GearIcon className="size-4" weight="bold" /> Settings
		</Menu.Item>
		<Menu.CheckboxItem checked>
			<Phosphor.GearIcon />
			Show grid
		</Menu.CheckboxItem>
		<Menu.RadioItem value="a">
			<GearIcon />
			{label} options
		</Menu.RadioItem>
		<Menu.SubTrigger>
			<FolderIcon />
			Move to
		</Menu.SubTrigger>
		<Menu.Item asChild={true}>
			<Link to="/trash">
				<TrashIcon />
				Trash
			</Link>
		</Menu.Item>
	</Menu.Content>
);

// A `{" "}` after the icon goes too.
export const CommandItem = (
	<Command.Item value="settings">
		<GearIcon />{" "}
		Settings
	</Command.Item>
);

// A bare mantle `Icon` gives up its svg.
export const ComboboxItem = (
	<Combobox.Item value="settings">
		<Icon svg={<GearIcon />} />
		Settings
	</Combobox.Item>
);

export const MultiSelectItem = (
	<MultiSelect.Item value="settings">
		<GearIcon />
		Settings
	</MultiSelect.Item>
);

// An aliased import still matches.
export const AliasedMultiSelectItem = (
	<Picker.Item value="settings">
		<GearIcon />
		Settings
	</Picker.Item>
);

// Skip: a MultiSelect from another library.
export const OtherMultiSelectItem = (
	<AcmeMultiSelect.Item value="settings">
		<GearIcon />
		Settings
	</AcmeMultiSelect.Item>
);

// Skip: an icon with its own size. The part's `size-5` class would beat it.
export const SizedIcon = (
	<MultiSelect.Item value="settings">
		<GearIcon size={32} />
		Settings
	</MultiSelect.Item>
);

export const TabsTrigger = (
	<Tabs.Trigger value="settings">
		<GearIcon />
		Settings
	</Tabs.Trigger>
);

// A part slotted into an `asChild` part takes the icon. The outer part does not.
export const NestedParts = (
	<Menu.Item asChild>
		<Sidebar.ItemButton>
			<GearIcon />
			Account
		</Sidebar.ItemButton>
	</Menu.Item>
);

// Skip: a styled or named `Icon`. The part's outer `Icon` would hide its name.
export const StyledIcon = (
	<Tabs.Trigger value="settings">
		<Icon svg={<GearIcon />} className="text-danger-600" />
		Settings
	</Tabs.Trigger>
);

export const AliasedStyledIcon = (
	<Tabs.Trigger value="settings">
		<Glyph svg={<GearIcon />} className="text-danger-600" />
		Settings
	</Tabs.Trigger>
);

// Skip: an icon with its own name, role, or slot.
export const NamedIcons = (
	<Menu.Content>
		<Menu.Item>
			<GearIcon aria-label="Settings" />
			Settings
		</Menu.Item>
		<Menu.Item>
			<GearIcon aria-labelledby="settings-label" />
			Settings
		</Menu.Item>
		<Menu.Item>
			<GearIcon aria-describedby="settings-note" />
			Settings
		</Menu.Item>
		<Menu.Item>
			<GearIcon role="img" />
			Settings
		</Menu.Item>
		<Menu.Item>
			<GearIcon data-slot="settings-icon" />
			Settings
		</Menu.Item>
		<Menu.Item>
			<ImageIcon alt="Photo" />
			Photo
		</Menu.Item>
		<Menu.Item>
			<GearIcon title="Settings" />
			Settings
		</Menu.Item>
	</Menu.Content>
);

// Skip: another library's part with the same name.
export const OtherMenu = (
	<DropdownMenu.Item>
		<GearIcon />
		Settings
	</DropdownMenu.Item>
);

// Skip: a part that is not in the list.
export const MenuTrigger = (
	<Menu.Trigger>
		<GearIcon />
		Options
	</Menu.Trigger>
);

// Skip: the part already has an icon.
export const HasIcon = (
	<Tabs.Trigger value="a" icon={<FolderIcon />}>
		<GearIcon />
		Settings
	</Tabs.Trigger>
);

// Skip: the icon is not the first child.
export const TrailingIcon = (
	<Menu.SubTrigger>
		More
		<CaretRightIcon />
	</Menu.SubTrigger>
);

// Skip: a lone icon is an icon-only item.
export const IconOnly = (
	<Tabs.Trigger value="settings" aria-label="Settings">
		<GearIcon />
	</Tabs.Trigger>
);

// Skip: the first child is not an icon.
export const BadgeFirst = (
	<Command.Item value="beta">
		<Badge>Beta</Badge>
		<GearIcon />
		Settings
	</Command.Item>
);

// The export name decides, so an alias without the Icon suffix moves.
export const AliasedPhosphor = (
	<Menu.Content>
		<Menu.Item>
			<Alerts />
			Alerts
		</Menu.Item>
	</Menu.Content>
);

// Skip: an Icon whose svg has a name, which gives the row text.
export const NamedSvgInIcon = (
	<Menu.Content>
		<Menu.Item>
			<Icon svg={<GearIcon alt="Admin" />} />
			Settings
		</Menu.Item>
	</Menu.Content>
);

// Skip: an Icon around an inline svg with children, which can give the row text.
export const InlineSvgInIcon = (
	<Menu.Content>
		<Menu.Item>
			<Icon
				svg={
					<svg role="img">
						<title>Admin</title>
					</svg>
				}
			/>
			Settings
		</Menu.Item>
	</Menu.Content>
);

// Skip: an Icon whose svg is a variable, which can hold an svg with text.
const grade = <GearIcon />;
export const SvgVariable = (
	<Menu.Content>
		<Menu.Item>
			<Icon svg={grade} />
			Grade
		</Menu.Item>
	</Menu.Content>
);

// Skip: a lowercase tag is an HTML element, even when an import shares its name.
export const mediaIcons = { video };
export const NativeElement = (
	<Command.List>
		<Command.Item>
			<video width={120} src="trailer.mp4" muted />
			Trailer
		</Command.Item>
	</Command.List>
);

// A one-letter name before the Icon suffix counts too.
export const ShortName = (
	<Menu.Content>
		<Menu.Item>
			<XIcon />
			Close
		</Menu.Item>
	</Menu.Content>
);

// Phosphor's dist paths count too.
export const DistIcons = (
	<Menu.Content>
		<Menu.Item>
			<HouseIcon />
			Home
		</Menu.Item>
		<Menu.Item>
			<UserIcon />
			Profile
		</Menu.Item>
	</Menu.Content>
);

// Skip: a type-only import binds no component.
// oxlint-disable react/jsx-no-undef -- the elements read the type-only imports above.
export const TypeOnly = (
	<Menu.Content>
		<Menu.Item>
			<StarIcon />
			Favorite
		</Menu.Item>
		<Menu.Item>
			<HeartIcon />
			Like
		</Menu.Item>
	</Menu.Content>
);
// oxlint-enable react/jsx-no-undef

// Skip: the icon sits inside a wrapper of your own.
export const WrappedMenuItem = (
	<Menu.Item>
		<span className="flex gap-2">
			<GearIcon />
			Settings
		</span>
	</Menu.Item>
);

// Skip: a wrapper inside the slotted child keeps its icon too.
export const WrappedSlot = (
	<Menu.Item asChild>
		<a href="/settings">
			<span className="flex gap-2">
				<GearIcon />
				Settings
			</span>
		</a>
	</Menu.Item>
);

export const Wrapped = (
	<Combobox.Item value="settings">
		<span className="flex gap-2">
			<GearIcon />
			Settings
		</span>
	</Combobox.Item>
);

// A bare `Icon` under an alias without the Icon suffix gives up its svg too.
export const AliasedBareIcon = (
	<Tabs.Trigger value="folders">
		<Glyph svg={<FolderIcon />} />
		Folders
	</Tabs.Trigger>
);

// Skip: the label is only an expression. A null value would leave the part
// with no children, and the part would show its value instead.
export const ExpressionLabel = (
	<Combobox.Item value="acct_7f">
		<GearIcon />
		{label}
	</Combobox.Item>
);

// Skip: only a `{" "}` follows the icon.
export const SpaceOnlyLabel = (
	<Command.Item value="settings">
		<GearIcon />{" "}
	</Command.Item>
);

// Skip: an icon component of your own can name itself inside.
const StatusIcon = (props: { className?: string }) => (
	<svg {...props} role="img" aria-label="Unsaved changes" />
);

export const LocalIcon = (
	<Menu.Item>
		<StatusIcon />
		Save
	</Menu.Item>
);

// Skip: an icon from another package.
export const OtherPackageIcon = (
	<Menu.Item>
		<AcmeStatusIcon />
		Save
	</Menu.Item>
);

// Skip: a spread on the icon can carry `data-slot` or a name.
export const IconSpread = (
	<Menu.Item>
		<GearIcon {...iconProps} />
		Settings
	</Menu.Item>
);

// Skip: something visible comes before the icon.
export const CharacterReferenceFirst = (
	<Command.Item value="close">
		&times;
		<GearIcon />
		Close
	</Command.Item>
);

export const ExpressionFirst = (
	<Command.Item value="settings">
		{label}
		<GearIcon />
		Settings
	</Command.Item>
);

// Skip: a spread can carry `icon` or `children`.
export const Spread = (
	<Tabs.Trigger {...props}>
		<GearIcon />
		Settings
	</Tabs.Trigger>
);

// Skip: a dynamic `asChild` decides at runtime which element holds the icon.
export const DynamicAsChild = (
	<Sidebar.ItemButton asChild={linked}>
		<Link to="/settings">
			<GearIcon />
			Settings
		</Link>
	</Sidebar.ItemButton>
);

// Skip: a parameter shadows the import.
export function Shadowed({ Sidebar }: { Sidebar: typeof AcmeSidebar }) {
	return (
		<Sidebar.ItemButton>
			<GearIcon />
			Settings
		</Sidebar.ItemButton>
	);
}

declare const plugins: (typeof DropdownMenu)[];

// Skip: a `for … of` variable shadows the import.
export function LoopShadowed() {
	const items = [];
	for (const Menu of plugins) {
		items.push(
			<Menu.Item>
				<GearIcon />
				Account
			</Menu.Item>,
		);
	}
	return items;
}

// Skip: a catch clause parameter shadows the import.
export function CatchShadowed() {
	try {
		return null;
	} catch (Menu) {
		return (
			<Menu.Item>
				<GearIcon />
				Account
			</Menu.Item>
		);
	}
}

// Skip: destructured parameters shadow the import.
export const ArrayShadowed = ([Menu]: (typeof DropdownMenu)[]) => (
	<Menu.Item>
		<GearIcon />
		Account
	</Menu.Item>
);

export const RenamedShadowed = ({ menu: Menu }: { menu: typeof DropdownMenu }) => (
	<Menu.Item>
		<GearIcon />
		Account
	</Menu.Item>
);

export const DefaultShadowed = ({ Menu = DropdownMenu }: { Menu?: typeof DropdownMenu }) => (
	<Menu.Item>
		<GearIcon />
		Account
	</Menu.Item>
);

/* oxlint-disable no-var, vars-on-top, block-scoped-var -- these cases pin a
var that a rule must see from outside its block. */
// Skip: a `var` loop variable binds in the whole function, after the loop too.
export function VarLoopShadowed() {
	for (var Menu of plugins) {
		if (Menu === DropdownMenu) {
			break;
		}
	}
	return (
		<Menu.Item>
			<GearIcon />
			Account
		</Menu.Item>
	);
}

// Skip: a `var` inside a block binds in the whole function.
export function VarBlockShadowed(enabled: boolean) {
	if (enabled) {
		var Menu = DropdownMenu;
	}
	return (
		<Menu.Item>
			<GearIcon />
			Account
		</Menu.Item>
	);
}
/* oxlint-enable no-var, vars-on-top, block-scoped-var */
