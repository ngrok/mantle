"use client";

import { cloneElement } from "react";
import type { HTMLAttributes, ReactElement, ReactNode, Ref, RefCallback } from "react";
import { optionButtonProps } from "../../behaviors/option-button-props.js";
import type { OptionListbox } from "../../behaviors/use-listbox.js";
import { useStoreValue } from "../../behaviors/store.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { useSlotContent } from "./slot.js";

/** The props a function child spreads on its element: the option's final props and a callback ref. */
type OptionRenderProps = HTMLAttributes<HTMLElement> & { ref: RefCallback<HTMLElement> };

/** The state a listbox option reports to its function child. */
type OptionState = {
	/** Whether the option has virtual focus: the pointer or the arrow keys are on it. */
	highlighted: boolean;
};

/**
 * A function child of a listbox option. It gets the option's props and state
 * and returns the one element the option renders as. Spread `props` on it.
 */
type OptionRender = (
	props: OptionRenderProps,
	state: OptionState,
) => ReactElement<{ children?: ReactNode; type?: string }>;

type OptionSlotProps = HTMLAttributes<HTMLElement> & {
	id: string;
	listbox: OptionListbox;
	ref?: Ref<HTMLElement>;
	render: OptionRender;
	/** Moves the returned element's children into the option's own content, such as its label span and check. */
	renderContent?: (inner: ReactNode) => ReactNode;
	/** Whether `renderContent` goes through a chain of `asChild` hosts, as an icon and its label must. */
	followAsChild?: boolean;
};

/**
 * Renders a listbox option through its function child. Only an option with a
 * function child renders it, so only such an option subscribes to the
 * highlight; the others re-render only when their selection changes.
 *
 * Internal: `option-slot.test.ts` lists the parts that may import it.
 */
const OptionSlot = ({
	followAsChild = false,
	listbox,
	ref,
	render,
	renderContent,
	...props
}: OptionSlotProps) => {
	const highlighted = useStoreValue(listbox.getStore(), (state) => state.activeId === props.id);
	// Why a callback ref: a function child may spread the props on any element, and only a
	// callback ref fits every element's `ref` type.
	const callbackRef = useComposedRefs(ref, undefined);
	const rendered = render({ ...props, ref: callbackRef }, { highlighted });
	const buttonProps = optionButtonProps({ asChild: true, children: rendered });
	const element = buttonProps == null ? rendered : cloneElement(rendered, buttonProps);
	const slotted = useSlotContent(element, renderContent ?? ((inner) => inner), {
		enabled: renderContent != null,
		followAsChild,
	});
	return renderContent == null ? element : slotted;
};

export {
	//,
	OptionSlot,
};

export type {
	//,
	OptionRender,
	OptionRenderProps,
	OptionState,
};
