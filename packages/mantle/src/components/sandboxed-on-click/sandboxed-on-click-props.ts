import type { HTMLAttributes, MouseEventHandler } from "react";
import { stopClick, stopClickKeepDefault } from "./sandboxed-click.js";

type BaseProps = {
	/**
	 * Whether the click keeps its default behavior. When `false`, the `onClick`
	 * handler calls `event.preventDefault()`; propagation stops either way.
	 *
	 * Set it to `true` for links or buttons that must navigate or run an action
	 * on click. With the default, a native link inside does not navigate. A
	 * router `Link` still navigates: its own click handler runs first.
	 *
	 * @default false
	 */
	allowClickEventDefault?: boolean;
};

type EventProps = BaseProps & {
	/**
	 * The click event handler.
	 */
	onClick?: MouseEventHandler<HTMLElement>;
};

/**
 * Props for the sandboxed onClick container. Spread this on the element you want
 * to prevent the click event from bubbling out of.
 *
 * If the element already has a role, take only `onClick`: `role="presentation"`
 * on a `<td>` removes the cell from the table.
 *
 * @see https://mantle.ngrok.com/components/primitives/sandboxed-on-click
 */
const sandboxedOnClickProps = ({ allowClickEventDefault = false, onClick }: EventProps = {}) => {
	const stop = allowClickEventDefault ? stopClickKeepDefault : stopClick;
	return {
		/**
		 * Marking an element with the role presentation indicates to assistive
		 * technology that this element should be ignored; it exists to support the
		 * web application and is not meant for humans to interact with directly.
		 *
		 * @see https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/blob/65be35b0f6c6cf8b79e9a748cb657a64b78c6535/docs/rules/no-noninteractive-element-interactions.md#case-this-element-is-catching-bubbled-events-from-elements-that-it-contains
		 * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles/presentation_role
		 */
		role: "presentation",
		/**
		 * Without `onClick`, a server component can pass the stop handler by reference.
		 * With `onClick`, spread the composed handler in a client component.
		 */
		onClick:
			onClick == null
				? stop
				: (event) => {
						stop(event);
						onClick(event);
					},
	} as const satisfies HTMLAttributes<HTMLElement>;
};

export { sandboxedOnClickProps };

export type { BaseProps };
