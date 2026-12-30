"use client";

import { CaretRightBoldIcon } from "@ngrok/mantle-icons/CaretRightBold";
import { CheckBoldIcon } from "@ngrok/mantle-icons/CheckBold";
import type { ComponentProps, KeyboardEvent, MouseEvent, ReactNode } from "react";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import invariant from "tiny-invariant";
import { disabledItemGuard } from "../../behaviors/compose-handlers.js";
import { swallowOutsideClick } from "../../behaviors/swallow-outside-click.js";
import { useControllableState } from "../../behaviors/use-controllable-state.js";
import {
	focusOnOpen,
	focusWithoutScroll,
	isMenuKey,
	isRtl,
	syncModal,
	useItemBehavior,
	useMenu,
	useMenuKeyboard,
	useMenuTrigger,
	useSubmenu,
	useSubmenuPath,
	useSubmenuTrigger,
	withHandlers,
} from "../../behaviors/use-menu.js";
import type { MenuLevel, MenuState, ModalBoundary } from "../../behaviors/use-menu.js";
import { useCallbackRef } from "../../hooks/use-callback-ref.js";
import type { WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { Align, Side } from "../../utils/float/position.js";
import {
	floatClassName,
	hasPopoverApi,
	useFloat,
	useOpenedOnce,
	useReconcileOnTriggerChange,
} from "../../utils/float/use-float.js";
import type { OutsideHandlers } from "../../utils/float/use-float.js";
import { LayerContainerContext } from "../../utils/layer-container/layer-container.js";
import { observeScrollEdges } from "../../utils/scroll-edges.js";
import { Icon } from "../icon/icon.js";
import { ItemIcon } from "../icon/item-icon.js";
import { Separator } from "../separator/separator.js";
import { Slot, SlotLabel, useSlotContent } from "../slot/slot.js";

/** The root menu's state, with the props that only the root takes. */
type RootState = MenuState & {
	modal: boolean;
	dir: "ltr" | "rtl" | undefined;
};

const RootContext = createContext<RootState | null>(null);

function useRootState(part: string): RootState {
	const state = useContext(RootContext);
	invariant(
		state != null,
		`\`DropdownMenu.${part}\` must be rendered inside \`DropdownMenu.Root\`.`,
	);
	return state;
}

const MenuLevelContext = createContext<MenuLevel | null>(null);

/**
 * Finds, from the trigger, the element that `Content` places against and sizes
 * `width="trigger"` by. Internal: `SplitButton` anchors its menu to the whole
 * split button with it.
 *
 * Why a function of the trigger, not a ref: the float reads its anchor when
 * the trigger attaches, which can be while a parent's ref is still detached.
 */
const ContentAnchorContext = createContext<((trigger: HTMLElement) => HTMLElement | null) | null>(
	null,
);

function useMenuLevel(part: string): MenuLevel {
	const level = useContext(MenuLevelContext);
	invariant(
		level != null,
		`\`DropdownMenu.${part}\` must be rendered inside \`DropdownMenu.Content\`.`,
	);
	return level;
}

const SubContext = createContext<MenuState | null>(null);

function useSubState(part: string): MenuState {
	const state = useContext(SubContext);
	invariant(
		state != null,
		`\`DropdownMenu.${part}\` must be rendered inside \`DropdownMenu.Sub\`.`,
	);
	return state;
}

type RadioGroupState = {
	value: string | undefined;
	setValue: (value: string) => void;
};

const RadioGroupContext = createContext<RadioGroupState | null>(null);

/**
 * A menu of options or actions, triggered by a button.
 * This is the root, stateful component that manages the open/closed state of the dropdown menu.
 *
 * `DropdownMenu.Content` and `DropdownMenu.SubContent` are native
 * `popover="manual"` elements in the browser's top layer, placed by a script
 * next to their trigger, so no `overflow` or `z-index` clips them. Each portals into the
 * overlay or float that holds it, else into `document.body`, and closes when an
 * overlay that does not hold it opens. A float opened from an item, such as a
 * `Popover`, portals into the menu.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenuroot
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item>Edit</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Root = ({
	children,
	defaultOpen = false,
	dir,
	modal = false,
	onOpenChange,
	open: openProp,
}: {
	children?: ReactNode;
	/** The open state, for a controlled menu. Pair it with `onOpenChange`. */
	open?: boolean;
	/**
	 * The open state on the first render, for an uncontrolled menu.
	 * @default false
	 */
	defaultOpen?: boolean;
	/** Runs when the menu opens or closes. */
	onOpenChange?: (open: boolean) => void;
	/**
	 * Whether the page behind the open menu is inert: it does not scroll, take
	 * focus, take pointer input, or reach a screen reader. By default the page
	 * stays live, as with a native popover and the WAI-ARIA menu button pattern.
	 * A press that ends outside still closes the menu, and its primary click
	 * (left button, no Ctrl) does not activate what is under it.
	 *
	 * Radix and shadcn/ui default to a modal menu. Mantle does not: pass `modal`
	 * only when the page must not take input while the menu is open.
	 * @default false
	 */
	modal?: boolean;
	/** The reading direction. It decides which arrow key opens and closes a submenu. Defaults to the trigger's direction. */
	dir?: "ltr" | "rtl";
}) => {
	const menu = useMenu({ open: openProp, defaultOpen, onOpenChange });
	const state = useMemo<RootState>(() => ({ ...menu, modal, dir }), [dir, menu, modal]);
	return <RootContext.Provider value={state}>{children}</RootContext.Provider>;
};

/**
 * The trigger button that opens the dropdown menu.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenutrigger
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Open Menu</Button>
 *   </DropdownMenu.Trigger>
 * </DropdownMenu.Root>
 * ```
 */
const Trigger = ({
	asChild = false,
	"data-slot": dataSlot,
	disabled,
	onClick,
	onKeyDown,
	onPointerDown,
	ref,
	type,
	...props
}: ComponentProps<"button"> & WithAsChild & WithDataSlot) => {
	const state = useRootState("Trigger");
	const composedRef = useComposedRefs(ref, state.setTrigger);
	const { attributes, handlers } = useMenuTrigger({
		state,
		disabled,
		onClick,
		onKeyDown,
		onPointerDown,
	});
	const Component = asChild ? Slot : "button";
	return (
		<Component
			{...attributes}
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-trigger")}
			disabled={disabled}
			ref={composedRef}
			// Why also under `asChild`: a slotted `<button>` with no type would submit its form.
			// Why `??`: an explicit `type: undefined` must not drop the default.
			type={type ?? "button"}
			{...props}
			{...handlers}
		/>
	);
};

/**
 * A group container for organizing related dropdown menu items.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenugroup
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Group>
 *       <DropdownMenu.Label>Account</DropdownMenu.Label>
 *       <DropdownMenu.Item>Profile</DropdownMenu.Item>
 *     </DropdownMenu.Group>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Group = ({
	asChild = false,
	"data-slot": dataSlot,
	className,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-group")}
			role="group"
			className={cx("between:mbe-px", className)}
			{...props}
		/>
	);
};

/**
 * A submenu container for creating nested dropdown menus.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenusub
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Sub>
 *       <DropdownMenu.SubTrigger>More options</DropdownMenu.SubTrigger>
 *       <DropdownMenu.SubContent>
 *         <DropdownMenu.Item>Archive</DropdownMenu.Item>
 *       </DropdownMenu.SubContent>
 *     </DropdownMenu.Sub>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Sub = ({
	children,
	defaultOpen = false,
	onOpenChange,
	open: openProp,
}: {
	children?: ReactNode;
	/** The open state, for a controlled submenu. Pair it with `onOpenChange`. */
	open?: boolean;
	/**
	 * The open state on the first render, for an uncontrolled submenu.
	 * @default false
	 */
	defaultOpen?: boolean;
	/** Runs when the submenu opens or closes. */
	onOpenChange?: (open: boolean) => void;
}) => {
	const root = useRootState("Sub");
	const parentSub = useContext(SubContext);
	const parentOpen = root.open && (parentSub?.open ?? true);
	const state = useSubmenu({ parentOpen, open: openProp, defaultOpen, onOpenChange });
	return <SubContext.Provider value={state}>{children}</SubContext.Provider>;
};

/**
 * A radio group container for exclusive selection within the dropdown menu.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenuradiogroup
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.RadioGroup value={value} onValueChange={setValue}>
 *       <DropdownMenu.RadioItem value="option1">Option 1</DropdownMenu.RadioItem>
 *       <DropdownMenu.RadioItem value="option2">Option 2</DropdownMenu.RadioItem>
 *     </DropdownMenu.RadioGroup>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const RadioGroup = ({
	asChild = false,
	"data-slot": dataSlot,
	className,
	defaultValue,
	onValueChange,
	value: valueProp,
	...props
}: Omit<ComponentProps<"div">, "defaultValue"> &
	WithAsChild &
	WithDataSlot & {
		/** The value of the checked item, for a controlled group. Pair it with `onValueChange`. */
		value?: string;
		/** The value of the checked item on the first render, for an uncontrolled group. */
		defaultValue?: string;
		/** Runs when the user checks another item. */
		onValueChange?: (value: string) => void;
	}) => {
	const [value, setValueNow] = useControllableState<string | undefined>({
		value: valueProp,
		defaultValue,
		onChange: (next) => {
			if (next !== undefined) {
				onValueChange?.(next);
			}
		},
	});
	// Why stable: the state goes in a context, and a new setter on each render would re-render every item.
	const setValue = useCallbackRef(setValueNow);
	const state = useMemo<RadioGroupState>(() => ({ value, setValue }), [setValue, value]);
	const Component = asChild ? Slot : "div";
	return (
		<RadioGroupContext.Provider value={state}>
			<Component
				data-slot={joinDataSlot(dataSlot, "dropdown-menu-radio-group")}
				role="group"
				className={cx("between:mbe-px", className)}
				{...props}
			/>
		</RadioGroupContext.Provider>
	);
};

/** The props every menu panel takes. */
type MenuPanelProps = ComponentProps<"div"> &
	OutsideHandlers &
	WithAsChild &
	WithDataSlot & {
		/**
		 * Whether ArrowDown on the last item moves to the first, and ArrowUp on the first moves to the last.
		 * @default true
		 */
		loop?: boolean;
		/** Runs on Escape while the menu is the top float. Call `event.preventDefault()` to keep it open. */
		onEscapeKeyDown?: (event: globalThis.KeyboardEvent) => void;
	};

const panelClassName =
	"border-popover bg-popover flex flex-col min-w-32 max-h-(--available-height) rounded-md border shadow-xl outline-hidden font-sans";

/**
 * How the element that scrolls a menu's items scrolls. Why `scroll-py-6`: a
 * focused item scrolls clear of the 1.5rem `scroll-cue-y` fade at each edge.
 */
const scrollClassName =
	"scrollbar-none [&::-webkit-scrollbar]:hidden min-h-0 overflow-auto overscroll-none scroll-py-6 p-1.25 between:mbe-px";

/**
 * Puts a menu panel's items in an element that scrolls them, with the
 * `scroll-cue-y` fade at each edge that has more items past it. Why the
 * offsets: sticky offsets start inside the padding, so the cue moves out by
 * the 1.25 padding to meet the edge. Why not under `asChild`: a custom panel
 * can render items of its own beside its children, so the panel scrolls
 * itself, with no cue.
 */
const renderScroller = (items: ReactNode) => (
	<div
		ref={observeScrollEdges}
		data-slot="dropdown-menu-viewport"
		className={cx("scroll-cue-y before:-top-1.25 after:-bottom-1.25", scrollClassName)}
	>
		{items}
	</div>
);

type DropdownMenuContentProps = MenuPanelProps & {
	/**
	 * The side of the trigger the menu prefers. It flips to the opposite side when only that side has room.
	 * @default "bottom"
	 */
	side?: Side;
	/**
	 * How the menu lines up with the trigger along `side`.
	 * @default "center"
	 */
	align?: Align;
	/**
	 * The gap between the trigger and the menu, in pixels.
	 * @default 8
	 */
	sideOffset?: number;
	/** Whether the menu matches the width of the trigger or uses the intrinsic width of its items. */
	width?: "trigger" | "content";
	/**
	 * Runs as the menu closes, before focus returns to the trigger. Call
	 * `event.preventDefault()` to move focus yourself.
	 */
	onCloseAutoFocus?: (event: Event) => void;
};

/**
 * The container for the dropdown menu content.
 *
 * `DropdownMenu.Content` and `DropdownMenu.SubContent` are native
 * `popover="manual"` elements in the browser's top layer, placed by a script
 * next to their trigger, so no `overflow` or `z-index` clips them. Each portals into the
 * overlay or float that holds it, else into `document.body`, and closes when an
 * overlay that does not hold it opens. A float opened from an item, such as a
 * `Popover`, portals into the menu.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-open` | present while open | Presence-only. Whether the menu is open. |
 * | `data-side` | `"top"` \| `"right"` \| `"bottom"` \| `"left"` | The side the menu is on after it flips. |
 * | `data-overflow-top` | present while scrolled down | Presence-only. On the `dropdown-menu-viewport` scroller, without `asChild`. The first item sits past the top edge, so `scroll-cue-y` shows a fade there. |
 * | `data-overflow-bottom` | present while more is below | Presence-only. On the `dropdown-menu-viewport` scroller, without `asChild`. The last item sits past the bottom edge, so `scroll-cue-y` shows a fade there. |
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenucontent
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item>Item 1</DropdownMenu.Item>
 *     <DropdownMenu.Item>Item 2</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Content = (props: DropdownMenuContentProps) => {
	const state = useRootState("Content");
	return useOpenedOnce(state.open) ? <MountedContent {...props} /> : null;
};

/** `DropdownMenu.Content` after its first open, when it holds the float. */
const MountedContent = ({
	align = "center",
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	loop = true,
	onClick,
	onCloseAutoFocus,
	onEscapeKeyDown,
	onFocusOutside,
	onInteractOutside,
	onKeyDown,
	onPointerDownOutside,
	ref,
	side = "bottom",
	sideOffset = 8,
	width,
	...props
}: DropdownMenuContentProps) => {
	const state = useRootState("Content");
	const anchorOf = useContext(ContentAnchorContext);
	const menuRef = useRef<HTMLElement | null>(null);
	const { isInSubmenuPath, setSubmenuPath, clearSubmenuPath } = useSubmenuPath();
	/** How the last outside interaction left focus: where it landed (`keep`), or back to the trigger (`restore`). */
	const outsideFocus = useRef<"keep" | "restore" | null>(null);
	const outsideRightClick = useRef(false);
	const modalBoundary = useRef<ModalBoundary>({ shown: null, held: null });
	const [menu, setMenu] = useState<HTMLElement | null>(null);
	const { onMenuKeyDown, isTyping, resetTyping } = useMenuKeyboard(loop);
	const { portalTarget, floatingRef, reconcile } = useFloat({
		open: state.open,
		onDismiss: (reason, outside) => {
			// Why: in a modal menu the page is inert, so an outside press puts focus
			// nowhere and it returns to the trigger. A right click, or any outside
			// interaction with a menu that is not modal, leaves focus where it lands.
			outsideFocus.current = null;
			if (reason === "outside") {
				outsideFocus.current = !state.modal || outsideRightClick.current ? "keep" : "restore";
				// Why: the primary press that closes the menu must not also activate
				// what is under it, as with the pickers. A focus move that closes it
				// does not count. A modal menu's inert page takes no click.
				const press = outside?.detail.originalEvent;
				if (!state.modal && press instanceof MouseEvent && press.button === 0 && !press.ctrlKey) {
					// Why the check at the click: a controlled menu can refuse to close,
					// and then the click lands.
					swallowOutsideClick(() => !menuRef.current?.hasAttribute("data-open"));
				}
			}
			state.setOpen(false);
		},
		getAnchor: () => {
			const trigger = state.triggerRef.current;
			return trigger == null ? null : (anchorOf?.(trigger) ?? trigger);
		},
		getInsideElements: () => [state.triggerRef.current],
		dismissOnOutside: true,
		dismissWhenCovered: true,
		side,
		align,
		sideOffset,
		dir: state.dir,
		onEscapeKeyDown,
		onFocusOutside,
		onInteractOutside,
		onPointerDownOutside: (event) => {
			const { button, ctrlKey } = event.detail.originalEvent;
			outsideRightClick.current = button === 2 || (button === 0 && ctrlKey);
			onPointerDownOutside?.(event);
		},
		onShow: (floating) => {
			outsideFocus.current = null;
			modalBoundary.current.shown = floating;
			syncModal(modalBoundary.current, { modal: state.modal, trigger: state.triggerRef.current });
			focusOnOpen(floating, state.takeOpenFocus());
		},
		onHide: (floating, focusWasInside) => {
			resetTyping();
			modalBoundary.current.shown = null;
			syncModal(modalBoundary.current, { modal: state.modal, trigger: state.triggerRef.current });
			const event = new Event("mantle.dropdown-menu.closeAutoFocus", { cancelable: true });
			onCloseAutoFocus?.(event);
			if (event.defaultPrevented) {
				const activeElement = floating.ownerDocument.activeElement;
				if (activeElement instanceof HTMLElement && floating.contains(activeElement)) {
					activeElement.blur();
				}
				return;
			}
			const trigger = state.triggerRef.current;
			if (outsideFocus.current === "restore") {
				// Why the next task: the press on the inert page moves focus to the
				// body after this runs, as the default action of its mousedown.
				const document = floating.ownerDocument;
				setTimeout(() => {
					if (document.activeElement == null || document.activeElement === document.body) {
						focusWithoutScroll(trigger);
					}
				});
			} else if (focusWasInside && outsideFocus.current !== "keep") {
				focusWithoutScroll(trigger);
			}
		},
	});
	// Why after each render: `modal` or the trigger element can change while the
	// menu is open. A render that changes neither costs two comparisons.
	useEffect(() => {
		syncModal(modalBoundary.current, { modal: state.modal, trigger: state.triggerRef.current });
	});
	// Why: a custom trigger can replace its own element with no render here.
	// Why a stable callback: the listener stays in place across updates, so a
	// trigger that a rerender replaces finds it when its ref attaches.
	const onTriggerChange = useCallbackRef(() => {
		reconcile();
		syncModal(modalBoundary.current, { modal: state.modal, trigger: state.triggerRef.current });
	});
	useReconcileOnTriggerChange(state.onTriggerChangeRef, onTriggerChange);
	const menuElementRef = useCallback((element: HTMLElement | null) => {
		menuRef.current = element;
		setMenu(element);
	}, []);
	const composedRef = useComposedRefs(ref, floatingRef, menuElementRef);
	const { setOpen } = state;
	const level = useMemo<MenuLevel>(
		() => ({
			menuRef,
			closeAll: () => setOpen(false),
			isInSubmenuPath,
			setSubmenuPath,
			clearSubmenuPath,
			isTyping,
		}),
		[clearSubmenuPath, isInSubmenuPath, isTyping, setOpen, setSubmenuPath],
	);
	// Why the layer container: a float opened from an item, such as a popover,
	// portals into the menu, so it is inside the menu's inert boundary, outside
	// press check, and focus. Why around the element: under `asChild`, a custom
	// component can render items of its own, and they need the menu too. Why
	// the anchor reset: a `DropdownMenu` inside this menu anchors to its own trigger.
	const renderLevel = (inner: ReactNode) => (
		<LayerContainerContext.Provider value={menu}>
			<MenuLevelContext.Provider value={level}>
				<ContentAnchorContext.Provider value={null}>{inner}</ContentAnchorContext.Provider>
			</MenuLevelContext.Provider>
		</LayerContainerContext.Provider>
	);
	const Component = asChild ? Slot : "div";

	return (
		portalTarget != null &&
		createPortal(
			renderLevel(
				<Component
					id={state.contentId}
					popover={hasPopoverApi ? "manual" : undefined}
					role="menu"
					aria-labelledby={state.triggerId}
					aria-orientation="vertical"
					tabIndex={-1}
					dir={state.dir}
					data-slot={joinDataSlot(dataSlot, "dropdown-menu-content")}
					data-open={state.open ? "" : undefined}
					inert={!state.open}
					className={cx(
						floatClassName,
						panelClassName,
						asChild && scrollClassName,
						width === "trigger" && "w-(--anchor-width)",
						className,
					)}
					ref={composedRef}
					{...props}
					{...disabledItemGuard(props)}
					onClick={(event: MouseEvent<HTMLDivElement>) => {
						// Why: a click in the menu must not reach a clickable parent of the trigger.
						event.stopPropagation();
						onClick?.(event);
					}}
					onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
						onKeyDown?.(event);
						if (!event.defaultPrevented) {
							onMenuKeyDown(event);
						}
					}}
				>
					{asChild ? children : renderScroller(children)}
				</Component>,
			),
			portalTarget,
		)
	);
};

/** The props every item takes. */
type ItemProps = Omit<ComponentProps<"div">, "onSelect"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * Whether the item is disabled. Keyboard focus skips it, it does not select, and
		 * it runs no click handler.
		 */
		disabled?: boolean;
		/**
		 * An icon to render before the item's text children.
		 *
		 * Pass the icon here, not as a child. Here the icon gets `size-5`,
		 * `shrink-0`, and a `gap-2` from the label, so the icons of all items line
		 * up. A child icon gets no gap on `Item` and `SubTrigger`, and the part's
		 * default size beats a size class on it.
		 *
		 * On `Item`, an `icon` that is set, even to `false`, wraps `children` in a
		 * label span. A falsy `icon` renders no icon. To show an icon only some of
		 * the time, pass `false` when it is hidden, not `undefined`: then the icon
		 * never inserts before bare text that a browser translation engine has
		 * moved.
		 *
		 * A size class on the icon element wins, as in
		 * `icon={<GearIcon className="size-4" />}`.
		 *
		 * The icon is one element: an svg, or an image-like element such as an
		 * `Avatar`. It sits in a box one line tall at the top of the row, so it
		 * centers on the first line of a label that wraps. With an icon, the
		 * row's start padding is 0.125rem less, as on `Button`.
		 */
		icon?: ReactNode;
		/** Runs when the user selects the item, by pointer or key. Call `event.preventDefault()` to keep the menu open. */
		onSelect?: (event: Event) => void;
		/** The text typeahead matches. Defaults to the item's text, without the text inside its `icon`. */
		textValue?: string;
	};

/**
 * Props for `DropdownMenu.SubTrigger`.
 */
type DropdownMenuSubTriggerProps = Omit<ItemProps, "onSelect"> & {
	/** Adds left padding, to line up with items that have an icon. */
	inset?: boolean;
};

/** The icon, the label span, and the caret of a sub-menu trigger. */
function renderSubTriggerContent({ icon }: { icon: ReactNode }) {
	return (label: ReactNode) => (
		<>
			<ItemIcon icon={icon} slot="dropdown-menu-sub-trigger-icon" label={label} />
			{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<SlotLabel data-slot="dropdown-menu-sub-trigger-label" className="contents">
				{label}
			</SlotLabel>
			<span className="absolute right-2 flex items-center">
				<Icon svg={<CaretRightBoldIcon />} className="size-4 rtl:rotate-180" />
			</span>
		</>
	);
}
/**
 * A trigger for a dropdown menu sub-menu. It opens the submenu on hover, or on
 * ArrowRight or Enter.
 *
 * **Structure.** `icon` renders first. `children` render inside a
 * `<span data-slot="dropdown-menu-sub-trigger-label">`. The caret is a permanent element
 * sibling, so without the span a bare text label is never a lone child: a
 * browser translation engine reparents that text node, and the removal React
 * runs when the label changes shape or goes away throws. The span is
 * `display: contents`, so the icon and the label stay flex items of the item and
 * keep its `gap`.
 *
 * **Icons.** Pass the icon through `icon`, not as a child. A child icon still
 * renders, but it is a grandchild, so a `[&>svg]` class of your own does not
 * reach it. Match the part's own variant instead:
 * `[&>[data-slot=dropdown-menu-sub-trigger-label]>svg]:size-4`. A `[&_svg]` class
 * or a class on a child icon loses to the default, which is more specific.
 *
 * **`asChild`.** The part merges onto your single child as the item element. The icon,
 * the label span, and the caret move inside it, so the guarantee above holds on both paths.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"dropdown-menu-sub-trigger"` | On the item element. |
 * | `data-slot` | `"dropdown-menu-sub-trigger-label"` | On the `<span>` wrapping `children`. |
 * | `data-slot` | `"dropdown-menu-sub-trigger-icon item-icon"` | Only with a truthy `icon`. The box one line tall around the icon, before the label. |
 * | `data-text-value` | the `textValue` prop | The text type-ahead matches. Omitted when unset. |
 * | `data-highlighted` | present while focused | Presence-only. The item has focus, from the keyboard or the pointer. |
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenusubtrigger
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Sub>
 *       <DropdownMenu.SubTrigger>Share</DropdownMenu.SubTrigger>
 *       <DropdownMenu.SubContent>
 *         <DropdownMenu.Item>Copy link</DropdownMenu.Item>
 *       </DropdownMenu.SubContent>
 *     </DropdownMenu.Sub>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const SubTrigger = ({
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	disabled,
	icon,
	inset,
	onBlur,
	onClick,
	onFocus,
	onKeyDown,
	onPointerDown,
	onPointerLeave,
	onPointerMove,
	onPointerUp,
	ref,
	textValue,
	...props
}: DropdownMenuSubTriggerProps) => {
	const root = useRootState("SubTrigger");
	const sub = useSubState("SubTrigger");
	const level = useMenuLevel("SubTrigger");
	const composedRef = useComposedRefs(ref, sub.setTrigger);
	const { attributes, handlers: submenuHandlers } = useSubmenuTrigger({
		dir: root.dir,
		sub,
		level,
		disabled,
		onClick,
		onKeyDown,
		onPointerMove,
		onPointerLeave,
	});
	const behavior = useItemBehavior({
		level,
		disabled,
		onSelect: undefined,
		selectCloses: false,
	});
	const Component = asChild ? Slot : "div";
	const renderContent = renderSubTriggerContent({ icon });

	const slotted = useSlotContent(children, renderContent, {
		enabled: asChild,
		followAsChild: icon !== undefined,
	});
	return (
		<Component
			role="menuitem"
			{...attributes}
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-sub-trigger")}
			data-text-value={textValue}
			className={cx(
				"relative flex cursor-pointer select-none items-center rounded-md py-1.5 pl-2 pr-9 text-sm outline-hidden",
				"data-highlighted:bg-active-menu-item aria-expanded:bg-active-menu-item",
				"aria-disabled:cursor-default aria-disabled:opacity-50",
				// Why slot-scoped: the label span makes a consumer's svg a grandchild, so
				// a bare `[&>svg]` matches nothing. A `[&_svg]` would also resize the
				// indicator this part renders.
				"[&>[data-slot=dropdown-menu-sub-trigger-label]>svg]:size-5 [&_svg]:shrink-0",
				// Why only with an icon: a gap would also space the children of a
				// trigger that passes several and sets no gap of its own.
				Boolean(icon) && "gap-2",
				// Why 0.125rem less: as on `Button`, the glyph has its own inset, so it lines up with the text of a row with no icon.
				Boolean(icon) && !inset && "pl-1.5",
				inset && "pl-8",
				className,
			)}
			ref={composedRef}
			{...props}
			{...withHandlers(behavior, {
				onBlur,
				onFocus,
				onPointerDown,
				onPointerUp,
				...submenuHandlers,
			})}
		>
			{asChild ? slotted : renderContent(children)}
		</Component>
	);
};

/**
 * The content container for a dropdown menu sub-menu.
 *
 * `DropdownMenu.Content` and `DropdownMenu.SubContent` are native
 * `popover="manual"` elements in the browser's top layer, placed by a script
 * next to their trigger, so no `overflow` or `z-index` clips them. Each portals into the
 * overlay or float that holds it, else into `document.body`, and closes when an
 * overlay that does not hold it opens. A float opened from an item, such as a
 * `Popover`, portals into the menu.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-overflow-top` | present while scrolled down | Presence-only. On the `dropdown-menu-viewport` scroller, without `asChild`. The first item sits past the top edge, so `scroll-cue-y` shows a fade there. |
 * | `data-overflow-bottom` | present while more is below | Presence-only. On the `dropdown-menu-viewport` scroller, without `asChild`. The last item sits past the bottom edge, so `scroll-cue-y` shows a fade there. |
 * | `data-open` | present while open | Presence-only. Whether the submenu is open. |
 * | `data-side` | `"left"` \| `"right"` | The side of the sub-trigger the submenu is on after it flips. |
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenusubcontent
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Sub>
 *       <DropdownMenu.SubTrigger>Export</DropdownMenu.SubTrigger>
 *       <DropdownMenu.SubContent>
 *         <DropdownMenu.Item>Export as PDF</DropdownMenu.Item>
 *         <DropdownMenu.Item>Export as CSV</DropdownMenu.Item>
 *       </DropdownMenu.SubContent>
 *     </DropdownMenu.Sub>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const SubContent = (props: DropdownMenuSubContentProps) => {
	const root = useRootState("SubContent");
	const sub = useSubState("SubContent");
	// Why here: a misplaced submenu panel fails on the closed render, not on the first open.
	useMenuLevel("SubContent");
	return useOpenedOnce(root.open && sub.open) ? <MountedSubContent {...props} /> : null;
};

type DropdownMenuSubContentProps = MenuPanelProps & {
	/**
	 * Which edge of the submenu lines up with the sub-trigger: its top edge (`start`) or its bottom edge (`end`).
	 * @default "start"
	 */
	align?: "start" | "end";
	/**
	 * The gap between the sub-trigger and the submenu, in pixels.
	 * @default 2
	 */
	sideOffset?: number;
};

/** `DropdownMenu.SubContent` after its first open, when it holds the float. */
const MountedSubContent = ({
	align = "start",
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	loop = true,
	onClick,
	onEscapeKeyDown,
	onFocusOutside,
	onInteractOutside,
	onKeyDown,
	onPointerDownOutside,
	ref,
	sideOffset = 2,
	...props
}: DropdownMenuSubContentProps) => {
	const root = useRootState("SubContent");
	const sub = useSubState("SubContent");
	const parent = useMenuLevel("SubContent");
	const menuRef = useRef<HTMLElement | null>(null);
	const { isInSubmenuPath, setSubmenuPath, clearSubmenuPath } = useSubmenuPath();
	const [menu, setMenu] = useState<HTMLElement | null>(null);
	const { onMenuKeyDown, isTyping, resetTyping } = useMenuKeyboard(loop);
	const trigger = sub.triggerRef.current;
	// Why the trigger's direction: the keyboard opens the submenu with the arrow
	// key of the menu's direction, so the submenu opens on that side too.
	const opensLeft = sub.open && trigger != null ? isRtl(trigger, root.dir) : root.dir === "rtl";
	const { portalTarget, floatingRef, reconcile } = useFloat({
		open: root.open && sub.open,
		onDismiss: (reason) => {
			// Why: Escape in a submenu closes the whole menu, as a native menu does.
			if (reason === "escape") {
				parent.closeAll();
			} else {
				sub.setOpen(false);
			}
		},
		getAnchor: () => sub.triggerRef.current,
		getInsideElements: () => [sub.triggerRef.current],
		dismissOnOutside: true,
		dismissWhenCovered: true,
		overlapAnchor: true,
		side: opensLeft ? "left" : "right",
		align,
		sideOffset,
		dir: root.dir,
		onEscapeKeyDown,
		onFocusOutside,
		onInteractOutside,
		onPointerDownOutside,
		onShow: (floating) => {
			const focus = sub.takeOpenFocus();
			if (focus !== "menu") {
				focusOnOpen(floating, focus);
			}
		},
		onHide: (_floating, focusWasInside) => {
			resetTyping();
			if (focusWasInside) {
				focusWithoutScroll(sub.triggerRef.current);
			}
		},
	});
	const menuElementRef = useCallback((element: HTMLElement | null) => {
		menuRef.current = element;
		setMenu(element);
	}, []);
	const composedRef = useComposedRefs(ref, floatingRef, menuElementRef);
	const { closeAll } = parent;
	const level = useMemo<MenuLevel>(
		() => ({ menuRef, closeAll, isInSubmenuPath, setSubmenuPath, clearSubmenuPath, isTyping }),
		[clearSubmenuPath, closeAll, isInSubmenuPath, isTyping, setSubmenuPath],
	);
	useReconcileOnTriggerChange(sub.onTriggerChangeRef, reconcile);
	// Why around the element: see `Content`.
	const renderLevel = (inner: ReactNode) => (
		<LayerContainerContext.Provider value={menu}>
			<MenuLevelContext.Provider value={level}>{inner}</MenuLevelContext.Provider>
		</LayerContainerContext.Provider>
	);
	const Component = asChild ? Slot : "div";

	return (
		portalTarget != null &&
		createPortal(
			renderLevel(
				<Component
					id={sub.contentId}
					popover={hasPopoverApi ? "manual" : undefined}
					role="menu"
					aria-labelledby={sub.triggerId}
					aria-orientation="vertical"
					tabIndex={-1}
					dir={root.dir}
					data-slot={joinDataSlot(dataSlot, "dropdown-menu-sub-content")}
					data-open={sub.open ? "" : undefined}
					inert={!sub.open}
					className={cx(floatClassName, panelClassName, asChild && scrollClassName, className)}
					ref={composedRef}
					{...props}
					{...disabledItemGuard(props)}
					onClick={(event: MouseEvent<HTMLDivElement>) => {
						event.stopPropagation();
						onClick?.(event);
					}}
					onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
						onKeyDown?.(event);
						if (event.defaultPrevented) {
							return;
						}
						const closeKey = isRtl(event.currentTarget, root.dir) ? "ArrowRight" : "ArrowLeft";
						if (event.key === closeKey && isMenuKey(event.currentTarget, event.target)) {
							event.preventDefault();
							sub.setOpen(false);
							focusWithoutScroll(sub.triggerRef.current);
							return;
						}
						onMenuKeyDown(event);
					}}
				>
					{asChild ? children : renderScroller(children)}
				</Component>,
			),
			portalTarget,
		)
	);
};

/**
 * The children of an item. With an `icon`, the icon and a label span around the
 * label, inside the slotted child under `asChild`. Without one, `children` as given.
 */
function useItemContent({
	asChild,
	children,
	icon,
}: {
	asChild: boolean;
	children: ReactNode;
	icon: ReactNode;
}): ReactNode {
	const render = (label: ReactNode) => (
		<>
			<ItemIcon icon={icon} slot="dropdown-menu-item-icon" label={label} />
			{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<SlotLabel data-slot="dropdown-menu-item-label" className="contents">
				{label}
			</SlotLabel>
		</>
	);
	const slotted = useSlotContent(children, render, {
		enabled: asChild && icon !== undefined,
		followAsChild: true,
	});
	// Why pass through: a slotted child can take a function child, its own
	// `asChild`, or no children, and a rewrite breaks each of them. Why
	// `undefined` only: an icon that toggles through `false` keeps the label
	// span, so a translated label does not move into a new parent.
	if (icon === undefined) {
		return children;
	}
	return asChild ? slotted : render(children);
}

/**
 * An item in the dropdown menu.
 *
 * **Structure.** Without `icon`, `children` render as you pass them. With `icon`,
 * the icon renders first and `children` render inside a
 * `<span data-slot="dropdown-menu-item-label">`. Without the span, a browser
 * translation engine reparents the bare text beside the icon, and a later change
 * to the label throws. The span is `display: contents`, so the icon and the
 * label stay flex items of the item.
 *
 * **Icons.** Pass the icon through `icon`, not as a child. With `icon` set, a
 * child icon is a grandchild, so a `[&>svg]` class of your own does not reach it.
 * Match the part's own variant instead:
 * `[&>[data-slot=dropdown-menu-item-label]>svg]:size-4`.
 *
 * **`asChild`.** The part merges onto your single child as the item element. With
 * `icon`, the icon and the label span move inside it, so the guarantee above holds
 * on both paths. Without `icon`, the part leaves the child's own children alone.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"dropdown-menu-item"` | On the item element. |
 * | `data-slot` | `"dropdown-menu-item-label"` | On the `<span>` wrapping `children`. Only with `icon`. |
 * | `data-slot` | `"dropdown-menu-item-icon item-icon"` | Only with a truthy `icon`. The box one line tall around the icon, before the label. |
 * | `data-text-value` | the `textValue` prop | The text type-ahead matches. Omitted when unset. |
 * | `data-highlighted` | present while focused | Presence-only. The item has focus, from the keyboard or the pointer. |
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenuitem
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item onSelect={() => duplicate()}>Duplicate</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Item = ({
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	disabled,
	icon,
	inset,
	onBlur,
	onClick,
	onFocus,
	onKeyDown,
	onPointerDown,
	onPointerLeave,
	onPointerMove,
	onPointerUp,
	onSelect,
	textValue,
	...props
}: ItemProps & {
	/** Adds left padding, to line up with items that have an icon. */
	inset?: boolean;
}) => {
	const level = useMenuLevel("Item");
	const behavior = useItemBehavior({ level, disabled, onSelect });
	const Component = asChild ? Slot : "div";
	const hasIcon = icon !== undefined;
	const content = useItemContent({ asChild, children, icon });
	return (
		<Component
			role="menuitem"
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-item")}
			data-text-value={textValue}
			className={cx(
				"relative flex cursor-pointer select-none items-center rounded-md px-2 py-1.5 text-strong text-sm font-normal outline-hidden transition-colors",
				"data-highlighted:bg-active-menu-item",
				"aria-disabled:cursor-default aria-disabled:opacity-50",
				"[&_svg]:shrink-0",
				!hasIcon && "[&>svg]:size-5",
				// Why slot-scoped with an icon: a bare `[&>svg]` would beat a size class
				// on `icon`, and the label span holds a consumer's own svg.
				hasIcon && "[&>[data-slot=dropdown-menu-item-label]>svg]:size-5 gap-2",
				// Why 0.125rem less: as on `Button`, the glyph has its own inset, so it lines up with the text of a row with no icon.
				Boolean(icon) && !inset && "ps-1.5",
				inset && "pl-8",
				className,
			)}
			{...props}
			{...withHandlers(behavior, {
				onBlur,
				onClick,
				onFocus,
				onKeyDown,
				onPointerDown,
				onPointerLeave,
				onPointerMove,
				onPointerUp,
			})}
		>
			{content}
		</Component>
	);
};

/** The check this part shows while checked, with the icon and the label span beside it. */
function renderCheckContent({
	slot,
	checked,
	icon,
}: {
	slot: string;
	checked: boolean;
	icon: ReactNode;
}) {
	return (label: ReactNode) => (
		<>
			{/* Why `self-start` and `min-h-lh`: as with `ItemIcon`, the check centers on the label's first line when the label wraps. */}
			<span className="absolute right-2 flex min-h-lh items-center self-start">
				{checked && <Icon svg={<CheckBoldIcon />} className="size-4 text-accent-600" />}
			</span>
			<ItemIcon icon={icon} slot={`${slot}-icon`} label={label} />
			{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<SlotLabel data-slot={`${slot}-label`} className="contents">
				{label}
			</SlotLabel>
		</>
	);
}

/**
 * Props for `DropdownMenu.CheckboxItem`.
 */
type DropdownMenuCheckboxItemProps = ItemProps & {
	/** The checked state, for a controlled item. Pair it with `onCheckedChange`. */
	checked?: boolean | "indeterminate";
	/** The checked state on the first render, for an uncontrolled item. */
	defaultChecked?: boolean | "indeterminate";
	/** Runs when the user checks or unchecks the item. */
	onCheckedChange?: (checked: boolean) => void;
};

/**
 * A menu item with a checkbox that can be controlled or uncontrolled.
 *
 * **Structure.** `icon` renders first. `children` render inside a
 * `<span data-slot="dropdown-menu-checkbox-item-label">`. The check indicator is a permanent element
 * sibling, so without the span a bare text label is never a lone child: a
 * browser translation engine reparents that text node, and the removal React
 * runs when the label changes shape or goes away throws. The span is
 * `display: contents`, so the icon and the label stay flex items of the item and
 * keep its `gap`.
 *
 * **Icons.** Pass the icon through `icon`, not as a child. A child icon still
 * renders, but it is a grandchild, so a `[&>svg]` class of your own does not
 * reach it. Match the part's own variant instead:
 * `[&>[data-slot=dropdown-menu-checkbox-item-label]>svg]:size-4`. A `[&_svg]` class
 * or a class on a child icon loses to the default, which is more specific.
 *
 * **`asChild`.** The part merges onto your single child as the item element. The icon,
 * the label span, and the indicator move inside it, so the guarantee above holds on both paths.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"dropdown-menu-checkbox-item"` | On the item element. |
 * | `data-slot` | `"dropdown-menu-checkbox-item-label"` | On the `<span>` wrapping `children`. |
 * | `data-slot` | `"dropdown-menu-checkbox-item-icon item-icon"` | Only with a truthy `icon`. The box one line tall around the icon, before the label. |
 * | `data-text-value` | the `textValue` prop | The text type-ahead matches. Omitted when unset. |
 * | `data-highlighted` | present while focused | Presence-only. The item has focus, from the keyboard or the pointer. |
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenucheckboxitem
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.CheckboxItem checked={checked} onCheckedChange={setChecked}>
 *       Show notifications
 *     </DropdownMenu.CheckboxItem>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const CheckboxItem = ({
	asChild = false,
	checked: checkedProp,
	children,
	className,
	"data-slot": dataSlot,
	defaultChecked = false,
	disabled,
	icon,
	onBlur,
	onCheckedChange,
	onClick,
	onFocus,
	onKeyDown,
	onPointerDown,
	onPointerLeave,
	onPointerMove,
	onPointerUp,
	onSelect,
	textValue,
	...props
}: DropdownMenuCheckboxItemProps) => {
	const level = useMenuLevel("CheckboxItem");
	const [checked, setChecked] = useControllableState<boolean | "indeterminate">({
		value: checkedProp,
		defaultValue: defaultChecked,
		onChange: (next) => {
			if (next !== "indeterminate") {
				onCheckedChange?.(next);
			}
		},
	});
	const behavior = useItemBehavior({
		level,
		disabled,
		onSelect,
		afterSelect: () => setChecked(checked === "indeterminate" ? true : !checked),
	});
	const Component = asChild ? Slot : "div";
	const renderContent = renderCheckContent({
		slot: "dropdown-menu-checkbox-item",
		checked: checked !== false,
		icon,
	});
	const ariaChecked = checked === "indeterminate" ? "mixed" : checked;
	const slotted = useSlotContent(children, renderContent, {
		enabled: asChild,
		followAsChild: icon !== undefined,
	});
	return (
		<Component
			role="menuitemcheckbox"
			aria-checked={ariaChecked}
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-checkbox-item")}
			data-text-value={textValue}
			className={cx(
				"text-strong aria-disabled:pointer-events-none aria-disabled:opacity-50 relative flex cursor-pointer select-none items-center gap-2 rounded-md py-1.5 pl-2 pr-9 text-sm font-normal outline-hidden",
				"data-highlighted:bg-active-menu-item",
				"aria-checked:bg-selected-menu-item",
				"data-highlighted:aria-checked:bg-active-selected-menu-item!",
				// Why slot-scoped: the label span makes a consumer's svg a grandchild, so
				// a bare `[&>svg]` matches nothing. A `[&_svg]` would also resize the
				// indicator this part renders.
				"[&>[data-slot=dropdown-menu-checkbox-item-label]>svg]:size-5 [&_svg]:shrink-0",
				// Why 0.125rem less: as on `Button`, the glyph has its own inset, so it lines up with the text of a row with no icon.
				Boolean(icon) && "pl-1.5",
				className,
			)}
			{...props}
			{...withHandlers(behavior, {
				onBlur,
				onClick,
				onFocus,
				onKeyDown,
				onPointerDown,
				onPointerLeave,
				onPointerMove,
				onPointerUp,
			})}
		>
			{asChild ? slotted : renderContent(children)}
		</Component>
	);
};

/**
 * Props for `DropdownMenu.RadioItem`.
 */
type DropdownMenuRadioItemProps = ItemProps & {
	/** The value the group takes when the user checks this item. */
	value: string;
	/** Rendered as the item's `name` attribute. */
	name?: string;
};

/**
 * A menu item with a radio button that can be controlled or uncontrolled.
 * Used within a RadioGroup to create a set of mutually exclusive options.
 *
 * **Structure.** `icon` renders first. `children` render inside a
 * `<span data-slot="dropdown-menu-radio-item-label">`. The check indicator is a permanent element
 * sibling, so without the span a bare text label is never a lone child: a
 * browser translation engine reparents that text node, and the removal React
 * runs when the label changes shape or goes away throws. The span is
 * `display: contents`, so the icon and the label stay flex items of the item and
 * keep its `gap`.
 *
 * **Icons.** Pass the icon through `icon`, not as a child. A child icon still
 * renders, but it is a grandchild, so a `[&>svg]` class of your own does not
 * reach it. Match the part's own variant instead:
 * `[&>[data-slot=dropdown-menu-radio-item-label]>svg]:size-4`. A `[&_svg]` class
 * or a class on a child icon loses to the default, which is more specific.
 *
 * **`asChild`.** The part merges onto your single child as the item element. The icon,
 * the label span, and the indicator move inside it, so the guarantee above holds on both paths.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"dropdown-menu-radio-item"` | On the item element. |
 * | `data-slot` | `"dropdown-menu-radio-item-label"` | On the `<span>` wrapping `children`. |
 * | `data-slot` | `"dropdown-menu-radio-item-icon item-icon"` | Only with a truthy `icon`. The box one line tall around the icon, before the label. |
 * | `data-text-value` | the `textValue` prop | The text type-ahead matches. Omitted when unset. |
 * | `data-highlighted` | present while focused | Presence-only. The item has focus, from the keyboard or the pointer. |
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenuradioitem
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.RadioGroup value={size} onValueChange={setSize}>
 *       <DropdownMenu.RadioItem value="small">Small</DropdownMenu.RadioItem>
 *       <DropdownMenu.RadioItem value="large">Large</DropdownMenu.RadioItem>
 *     </DropdownMenu.RadioGroup>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const RadioItem = ({
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	disabled,
	icon,
	onBlur,
	onClick,
	onFocus,
	onKeyDown,
	onPointerDown,
	onPointerLeave,
	onPointerMove,
	onPointerUp,
	onSelect,
	textValue,
	value,
	...props
}: DropdownMenuRadioItemProps) => {
	const group = useContext(RadioGroupContext);
	invariant(
		group != null,
		"`DropdownMenu.RadioItem` must be rendered inside `DropdownMenu.RadioGroup`.",
	);
	const level = useMenuLevel("RadioItem");
	const checked = group.value === value;
	const behavior = useItemBehavior({
		level,
		disabled,
		onSelect,
		// Why the check here: the group's setter reads the latest value, and an
		// `onSelect` that changes the value must not make this checked item select again.
		afterSelect: () => {
			if (!checked) {
				group.setValue(value);
			}
		},
	});
	const Component = asChild ? Slot : "div";
	const renderContent = renderCheckContent({ slot: "dropdown-menu-radio-item", checked, icon });
	const slotted = useSlotContent(children, renderContent, {
		enabled: asChild,
		followAsChild: icon !== undefined,
	});
	return (
		<Component
			role="menuitemradio"
			aria-checked={checked}
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-radio-item")}
			data-text-value={textValue}
			className={cx(
				"text-strong aria-disabled:pointer-events-none aria-disabled:opacity-50 relative flex cursor-pointer select-none items-center gap-2 rounded-md py-1.5 px-2 text-sm font-normal outline-none",
				"data-highlighted:bg-active-menu-item",
				// Why the end padding on each row: a row that the check reaches does not widen the menu.
				"pr-9 aria-checked:bg-selected-menu-item",
				"data-highlighted:aria-checked:bg-active-selected-menu-item!",
				// Why slot-scoped: the label span makes a consumer's svg a grandchild, so
				// a bare `[&>svg]` matches nothing. A `[&_svg]` would also resize the
				// indicator this part renders.
				"[&>[data-slot=dropdown-menu-radio-item-label]>svg]:size-5 [&_svg]:shrink-0",
				// Why 0.125rem less: as on `Button`, the glyph has its own inset, so it lines up with the text of a row with no icon.
				Boolean(icon) && "ps-1.5",
				className,
			)}
			{...props}
			{...withHandlers(behavior, {
				onBlur,
				onClick,
				onFocus,
				onKeyDown,
				onPointerDown,
				onPointerLeave,
				onPointerMove,
				onPointerUp,
			})}
		>
			{asChild ? slotted : renderContent(children)}
		</Component>
	);
};

/**
 * A label for a group of dropdown menu items.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenulabel
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Label>My Account</DropdownMenu.Label>
 *     <DropdownMenu.Item>Profile</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Label = ({
	asChild = false,
	className,
	"data-slot": dataSlot,
	inset,
	...props
}: ComponentProps<"div"> &
	WithAsChild &
	WithDataSlot & {
		/** Adds left padding, to line up with items that have an icon. */
		inset?: boolean;
	}) => {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-label")}
			className={cx("px-2 py-1.5 text-sm font-medium", inset && "pl-8", className)}
			{...props}
		/>
	);
};

/**
 * A visual separator between dropdown menu items or groups.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenuseparator
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item>Edit</DropdownMenu.Item>
 *     <DropdownMenu.Separator />
 *     <DropdownMenu.Item>Delete</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const DropdownSeparator = ({
	"data-slot": dataSlot,
	className,
	...props
}: ComponentProps<typeof Separator> & WithDataSlot) => (
	<Separator
		data-slot={joinDataSlot(dataSlot, "dropdown-menu-separator")}
		className={cx("-mx-1.25 my-1 w-auto", className)}
		{...props}
	/>
);

/**
 * A keyboard shortcut indicator for dropdown menu items. It locks
 * `translate="no"`, because a translated key name names the wrong key.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenushortcut
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Options</Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item>
 *       Save
 *       <DropdownMenu.Shortcut>⌘S</DropdownMenu.Shortcut>
 *     </DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Shortcut = ({
	"data-slot": dataSlot,
	className,
	...props
}: Omit<ComponentProps<"span">, "translate"> & WithDataSlot) => {
	return (
		<span
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-shortcut")}
			className={cx("ml-auto text-xs tracking-widest opacity-60", className)}
			{...props}
			// Why after the spread: a wider props object can still carry `translate`
			// past the type, and a translated shortcut key names the wrong key.
			translate="no"
		/>
	);
};

export {
	//,
	Root,
	CheckboxItem,
	Content,
	ContentAnchorContext,
	Group,
	Item,
	Label,
	RadioGroup,
	RadioItem,
	DropdownSeparator,
	Shortcut,
	Sub,
	SubContent,
	SubTrigger,
	Trigger,
};
