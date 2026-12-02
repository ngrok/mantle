import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Button } from "../button/button.js";
import { Slot } from "../slot/index.js";
import type { SandbarActionsProps, SandbarDiscardButtonProps } from "./sandbar.js";

/**
 * The action-button row. A plain flex container, deliberately not
 * `role="toolbar"`, which the ARIA APG reserves for 3+ controls with roving
 * tab stops.
 *
 * Data attributes:
 *
 * | Data Attribute | Value                | Description                                                       |
 * | -------------- | -------------------- | ----------------------------------------------------------------- |
 * | `data-slot`    | `"sandbar-actions"`  | Stable styling hook. Survives `className` overrides and `asChild`. |
 *
 * @see https://mantle.ngrok.com/components/feedback/sandbar#sandbaractions
 *
 * @example
 * ```tsx
 * <Sandbar.Root open={isDirty} handleRef={sandbarHandle}>
 *   <Sandbar.Message>You have unsaved changes</Sandbar.Message>
 *   <Sandbar.Actions>
 *     <Sandbar.DiscardButton onClick={reset}>Discard</Sandbar.DiscardButton>
 *     <Sandbar.SaveButton onClick={save} isLoading={isPending}>Save</Sandbar.SaveButton>
 *   </Sandbar.Actions>
 * </Sandbar.Root>
 * ```
 */
const Actions = ({ asChild, className, "data-slot": dataSlot, ...props }: SandbarActionsProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			className={cx("flex flex-wrap items-center justify-center gap-2", className)}
			{...props}
			data-slot={joinDataSlot(dataSlot, "sandbar-actions")}
		/>
	);
};

/**
 * The secondary (discard/reset) action. A mantle `Button` defaulting to
 * `appearance="outlined" intent="neutral"`. Discard is destructive-ish: for
 * large forms, consider confirming before discarding.
 *
 * Data attributes:
 *
 * | Data Attribute    | Value                      | Description                                                                                      |
 * | ----------------- | -------------------------- | -------------------------------------------------------------------------------------------------- |
 * | `data-slot`       | `"sandbar-discard-button button"` | Stable styling hook, joined ahead of `Button`'s own `button`. |
 * | `data-appearance` | the resolved `appearance`  | Stamped by `Button`.                                                                             |
 * | `data-intent`     | the resolved `intent`      | Stamped by `Button`.                                                                             |
 * | `data-size`       | the resolved `size`        | Stamped by `Button`; absent for `appearance="link"`.                                             |
 * | `data-loading`    | present when `isLoading`   | Stamped by `Button`. Presence-only, never `"false"`.                                             |
 *
 * @see https://mantle.ngrok.com/components/feedback/sandbar#sandbardiscardbutton
 *
 * @example
 * ```tsx
 * <Sandbar.Root open={isDirty} handleRef={sandbarHandle}>
 *   <Sandbar.Message>You have unsaved changes</Sandbar.Message>
 *   <Sandbar.Actions>
 *     <Sandbar.DiscardButton onClick={reset}>Discard</Sandbar.DiscardButton>
 *     <Sandbar.SaveButton onClick={save} isLoading={isPending}>Save</Sandbar.SaveButton>
 *   </Sandbar.Actions>
 * </Sandbar.Root>
 * ```
 */
const DiscardButton = ({
	appearance = "outlined",
	children,
	"data-slot": dataSlot,
	intent = "neutral",
	...props
}: SandbarDiscardButtonProps) => {
	return (
		<Button
			appearance={appearance}
			intent={intent}
			{...props}
			data-slot={joinDataSlot(dataSlot, "sandbar-discard-button")}
		>
			{children}
		</Button>
	);
};

export {
	//,
	Actions,
	DiscardButton,
};
