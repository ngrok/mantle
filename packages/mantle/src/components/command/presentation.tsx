import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/**
 * The keyboard hint for a `Command.Item`, aligned to the end of the row. It
 * locks `translate="no"`: a translated shortcut key names the wrong key.
 *
 * @see https://mantle.ngrok.com/components/navigation/command#commandshortcut
 *
 * @example
 * ```tsx
 * <Command.DialogRoot>
 *   <Command.SearchTrigger>
 *     <button type="button">Search…</button>
 *   </Command.SearchTrigger>
 *   <Command.DialogContent>
 *     <Command.Input placeholder="Type a command or search..." />
 *     <Command.List>
 *       <Command.Empty>No results found.</Command.Empty>
 *       <Command.Group heading="Suggestions">
 *         <Command.Item>
 *           <span>Calendar</span>
 *         </Command.Item>
 *       </Command.Group>
 *       <Command.Separator />
 *       <Command.Group heading="Settings">
 *         <Command.Item>
 *           <span>Profile</span>
 *           <Command.Shortcut>⌘,</Command.Shortcut>
 *         </Command.Item>
 *       </Command.Group>
 *     </Command.List>
 *   </Command.DialogContent>
 * </Command.DialogRoot>
 * ```
 */
const CommandShortcut = ({
	"data-slot": dataSlot,
	className,
	...props
}: Omit<ComponentProps<"span">, "translate"> & WithDataSlot) => (
	<span
		data-slot={joinDataSlot(dataSlot, "command-shortcut")}
		className={cx("text-muted ml-auto text-xs tracking-widest", className)}
		{...props}
		// Why after the spread: a wider props object can still carry `translate`
		// past the type, and a translated shortcut key names the wrong key.
		translate="no"
	/>
);

export {
	//,
	CommandShortcut,
};
