import type { HTMLAttributes, MouseEvent, MouseEventHandler } from "react";
import { stopClick, stopClickKeepDefault } from "./sandboxed-click.js";

type BaseProps = {
	/**
	 * Whether the click keeps its default behavior. When `false`, the `onClick`
	 * handler calls `event.preventDefault()`; propagation stops either way.
	 *
	 * Set it to `true` for links or buttons that must navigate or run an action
	 * on click.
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

/** The hoisted sandbox handler for a click with no `onClick` to wrap. */
const sandboxHandler = (allowClickEventDefault: boolean) =>
	allowClickEventDefault ? stopClickKeepDefault : stopClick;

/**
 * Returns the hoisted handler alone, or a closure that calls it and then
 * `onClick`. Why no call at render: `onClick` and the handler can be client
 * references on a server, which only the client can call.
 */
const withSandbox = (
	onClick: MouseEventHandler<HTMLElement> | undefined,
	handler: (event: MouseEvent<HTMLElement>) => void,
) =>
	onClick
		? (event: MouseEvent<HTMLElement>) => {
				handler(event);
				onClick(event);
			}
		: handler;

/**
 * Props for the sandboxed onClick container. Spread this on the element you want
 * to prevent the click event from bubbling out of.
 *
 * If the element already has a role, take only `onClick`: `role="presentation"`
 * on a `<td>` removes the cell from the table.
 *
 * @see https://mantle.ngrok.com/components/primitives/sandboxed-on-click
 */
const sandboxedOnClickProps = ({ allowClickEventDefault = false, onClick }: EventProps = {}) =>
	({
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
		 * _Always_ stops propagation, so the click cannot bubble out of the
		 * sandboxed container. `allowClickEventDefault` lets a link or button
		 * inside the sandbox keep its own navigation or action on click.
		 *
		 * Why a reference with no `onClick`: the handler lives in a client module,
		 * so a server component can spread these props. With an `onClick`, the
		 * props hold a plain closure, so only client code can spread them.
		 */
		onClick: withSandbox(onClick, sandboxHandler(allowClickEventDefault)),
	}) as const satisfies HTMLAttributes<HTMLElement>;

export { sandboxedOnClickProps };

export type { BaseProps };
