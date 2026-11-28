import { Combobox } from "@ngrok/mantle/combobox";
import { Command } from "@ngrok/mantle/command";
import { DropdownMenu as Menu } from "@ngrok/mantle/dropdown-menu";
import { Icon } from "@ngrok/mantle/icon";
import { Sidebar } from "@ngrok/mantle/sidebar";
import { Tabs } from "@ngrok/mantle/tabs";
import { Badge } from "@ngrok/mantle/badge";
import { DropdownMenu, type Sidebar as AcmeSidebar } from "@acme/ui";
import { Phosphor } from "./phosphor";
import { Link } from "react-router";
import { CaretRightIcon } from "@phosphor-icons/react/CaretRight";
import { FolderIcon } from "@phosphor-icons/react/Folder";
import { GearIcon } from "@phosphor-icons/react/Gear";
import { TrashIcon } from "@phosphor-icons/react/Trash";

declare const label: string;
declare const props: { value: string };
declare const linked: boolean;

// An icon child on its own line moves to the prop.
export const SidebarItem = (
	<Sidebar.ItemButton icon={<GearIcon />} current>
		Settings
	</Sidebar.ItemButton>
);

export const SidebarDisclosure = (
	<Sidebar.DisclosureTrigger icon={<FolderIcon weight="fill" />}>
		Projects
	</Sidebar.DisclosureTrigger>
);

// An `asChild` part takes the icon from its slotted child.
export const SidebarLink = (
	<Sidebar.ItemButton icon={<GearIcon />} asChild>
		<Link to="/settings">Settings</Link>
	</Sidebar.ItemButton>
);

// The aliased import matches. The space after the icon goes with it.
export const MenuItems = (
	<Menu.Content>
		<Menu.Item icon={<GearIcon className="size-4" weight="bold" />} onSelect={() => {}}>
			Settings
		</Menu.Item>
		<Menu.CheckboxItem icon={<Phosphor.GearIcon />} checked>
			Show grid
		</Menu.CheckboxItem>
		<Menu.RadioItem icon={<GearIcon />} value="a">
			{label}
		</Menu.RadioItem>
		<Menu.SubTrigger icon={<FolderIcon />}>Move to</Menu.SubTrigger>
		<Menu.Item icon={<TrashIcon />} asChild={true}>
			<Link to="/trash">Trash</Link>
		</Menu.Item>
	</Menu.Content>
);

// A `{" "}` after the icon goes too.
export const CommandItem = (
	<Command.Item icon={<GearIcon />} value="settings">
		Settings
	</Command.Item>
);

// A bare mantle `Icon` gives up its svg.
export const ComboboxItem = (
	<Combobox.Item icon={<GearIcon />} value="settings">
		Settings
	</Combobox.Item>
);

// An `Icon` with another prop moves whole.
export const TabsTrigger = (
	<Tabs.Trigger icon={<Icon svg={<GearIcon />} className="text-danger-600" />} value="settings">
		Settings
	</Tabs.Trigger>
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

// Skip: the icon sits inside a wrapper of your own.
export const Wrapped = (
	<Combobox.Item value="settings">
		<span className="flex gap-2">
			<GearIcon />
			Settings
		</span>
	</Combobox.Item>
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
