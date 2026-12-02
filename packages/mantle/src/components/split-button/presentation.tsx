import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import * as DropdownMenu from "../dropdown-menu/dropdown-menu-parts.js";

/**
 * A standard item in the split button dropdown menu that can be selected or
 * activated.
 *
 * @see https://mantle.ngrok.com/components/actions/split-button#splitbuttonmenuitem
 *
 * @example
 * ```tsx
 * <SplitButton.Root>
 *   <SplitButton.PrimaryAction icon={<CopyIcon />} onClick={copyMarkdownPage}>
 *     Copy page
 *   </SplitButton.PrimaryAction>
 *   <SplitButton.MenuTrigger label="Open doc actions menu" />
 *   <SplitButton.MenuContent>
 *     <SplitButton.MenuItem onClick={copyMarkdownPage}>
 *       Copy page
 *       <Icon svg={<CopyIcon />} />
 *     </SplitButton.MenuItem>
 *     <SplitButton.MenuItem asChild onClick={copyMarkdownPage}>
 *       <a href={markdownUrl} target="_blank" rel="noopener noreferrer">
 *         View as Markdown
 *         <Icon svg={<FileTextIcon />} />
 *       </a>
 *     </SplitButton.MenuItem>
 *   </SplitButton.MenuContent>
 * </SplitButton.Root>
 * ```
 */
const MenuItem = ({
	className,
	"data-slot": dataSlot,
	...props
}: ComponentProps<typeof DropdownMenu.Item>) => {
	return (
		<DropdownMenu.Item
			className={cx("gap-2", className)}
			data-slot={joinDataSlot(dataSlot, "split-button-menu-item")}
			{...props}
		/>
	);
};

export {
	//,
	MenuItem,
};
