import { DropdownMenu } from "@ngrok/mantle/dropdown-menu";
import { Icon } from "@ngrok/mantle/icon";
import { GearIcon } from "@phosphor-icons/react/Gear";
// oxlint-disable-next-line mantle/no-barrel-imports -- Why: the file reads IconContext from the namespace
import * as Phosphor from "@phosphor-icons/react";

const { IconContext } = Phosphor;

// The same check holds when the file destructures IconContext from the namespace.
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
