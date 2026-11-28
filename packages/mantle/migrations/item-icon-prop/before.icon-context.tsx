import { DropdownMenu } from "@ngrok/mantle/dropdown-menu";
import { Icon } from "@ngrok/mantle/icon";
import { GearIcon } from "@phosphor-icons/react/Gear";
// oxlint-disable-next-line mantle/no-barrel-imports -- IconContext has no per-icon subpath
import { IconContext } from "@phosphor-icons/react";

// A provider can give every Phosphor icon below it a name or a role, and the
// rules cannot see which icons it reaches.
export const Menu = (
	<IconContext.Provider value={{ role: "img", "aria-label": "Settings" }}>
		<DropdownMenu.Content>
			{/* Skip: a Phosphor icon in a file that uses IconContext. */}
			<DropdownMenu.Item>
				<GearIcon />
				Settings
			</DropdownMenu.Item>
			{/* A bare Icon already wraps its svg in the part's Icon, so it moves. */}
			<DropdownMenu.Item>
				<Icon svg={<GearIcon />} />
				Preferences
			</DropdownMenu.Item>
			{/* Skip: a styled Icon. */}
			<DropdownMenu.Item>
				<Icon svg={<GearIcon />} className="text-muted" />
				Advanced
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</IconContext.Provider>
);
