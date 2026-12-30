import { isValidElement } from "react";

/**
 * `type="button"` for the native `<button>` host of an `asChild` option, or the one a function child returns, that sets no `type`.
 * Why: the closed list stays in the form, and a hidden submit button still
 * takes the form's implicit submission.
 */
const optionButtonProps = ({
	asChild,
	children,
}: {
	asChild: boolean;
	children: unknown;
}): { type: "button" } | undefined =>
	asChild &&
	isValidElement<{ type?: string }>(children) &&
	children.type === "button" &&
	children.props.type == null
		? { type: "button" }
		: undefined;

export {
	//,
	optionButtonProps,
};
