import { DropdownMenu } from "@ngrok/mantle/dropdown-menu";
import { Icon } from "@ngrok/mantle/icon";
import { GearIcon } from "@phosphor-icons/react/Gear";
// oxlint-disable-next-line mantle/no-barrel-imports -- Why: Phosphor exports IconContext from this path too
import { IconContext } from "@phosphor-icons/react/dist/lib/context";

// The same check holds when IconContext comes from Phosphor's context path.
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
