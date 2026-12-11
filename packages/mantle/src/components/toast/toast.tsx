"use client";

import { CheckCircleFillIcon } from "@ngrok/mantle-icons/CheckCircleFill";
import { InfoFillIcon } from "@ngrok/mantle-icons/InfoFill";
import { WarningDiamondFillIcon } from "@ngrok/mantle-icons/WarningDiamondFill";
import { WarningFillIcon } from "@ngrok/mantle-icons/WarningFill";
import {
	type ComponentProps,
	type Context,
	type MouseEvent,
	type ReactNode,
	createContext,
	useContext,
	useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useIsHydrated } from "../../hooks/use-is-hydrated.js";
import type { WithAsChild } from "../../types/as-child.js";
import type { WithStyleProps } from "../../types/with-style-props.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Icon as IconComponent } from "../icon/icon.js";
import type { SvgOnlyProps } from "../icon/svg-only.js";
import { Slot } from "../slot/index.js";
import { canUseDOM } from "../browser-only/can-use-dom.js";
import { OverlayPrompt } from "../overlay-prompt/overlay-prompt.js";
import type * as Stack from "./toast-stack.js";
import {
	dismissToast,
	getToasts,
	nextGeneratedToastId,
	subscribeToToasts,
	upsertToast,
} from "./toast-store.js";

/** Where the `Toaster` shows its toasts on the screen. */
type ToastPosition =
	| "top-left"
	| "top-center"
	| "top-right"
	| "bottom-left"
	| "bottom-center"
	| "bottom-right";

type ToasterProps = WithStyleProps & {
	/**
	 * The accessible name of the notifications landmark. The name ends with the
	 * `alt+T` hotkey that moves focus to the toasts.
	 * @default "Notifications"
	 */
	containerAriaLabel?: string;
	/**
	 * The text direction of the toasts. `"auto"` and `undefined` follow the page.
	 */
	dir?: "ltr" | "rtl" | "auto";
	/**
	 * Where the toasts show on the screen.
	 * @default "top-center"
	 */
	position?: ToastPosition;
	/**
	 * Time in milliseconds that should elapse before automatically dismissing toasts.
	 * When set here, this will be the default duration for all toasts.
	 * A value `<= 0` or `Number.POSITIVE_INFINITY` keeps toasts open until the user dismisses them.
	 * @default 4000
	 */
	duration_ms?: number;
};

/**
 * Resolves a `duration_ms` option to the time a toast stays open. A value
 * `<= 0` keeps a toast open until the user dismisses it, so it becomes
 * `Number.POSITIVE_INFINITY`. `NaN`, such as from a failed number parse, is
 * no value, so the `Toaster`'s duration applies. Every other value passes
 * through unchanged.
 *
 * @example
 * ```ts
 * resolveToastDuration(0); // Number.POSITIVE_INFINITY
 * resolveToastDuration(5000); // 5000
 * resolveToastDuration(undefined); // undefined
 * resolveToastDuration(Number.NaN); // undefined
 * ```
 */
function resolveToastDuration(duration_ms: number | undefined) {
	if (duration_ms == null || Number.isNaN(duration_ms)) {
		return undefined;
	}
	return duration_ms <= 0 ? Number.POSITIVE_INFINITY : duration_ms;
}

/**
 * The stack module once its chunk loads. Until then, the toasts wait in the
 * store, and the `Toaster` renders the empty landmark.
 */
let stack: typeof Stack | undefined;
let isLoadingStack = false;
const stackListeners = new Set<() => void>();

/**
 * Starts the stack chunk load, once. When it loads, each mounted `Toaster`
 * renders the toasts in the store.
 *
 * @example
 * ```ts
 * void loadStack(); // the first call starts the load; later calls do nothing
 * ```
 */
async function loadStack(): Promise<void> {
	if (stack != null || isLoadingStack) {
		return;
	}
	isLoadingStack = true;
	try {
		stack = await import("./toast-stack.js");
	} catch (error) {
		// Why no rethrow: a chunk that fails to load must not crash the page. The toasts
		// stay in the store, and the next `makeToast` call tries again; a browser that caches failed module fetches fails it again.
		isLoadingStack = false;
		reportError(error);
		return;
	}
	for (const listener of stackListeners) {
		listener();
	}
}

/**
 * Subscribes a `Toaster` to the stack load. Returns the function that
 * removes the subscription.
 */
function subscribeToStack(onLoad: () => void): () => void {
	stackListeners.add(onLoad);
	// Why the store: a `makeToast` from another copy of this module fills the shared store, and this copy must load its own stack to show it.
	const unsubscribe = subscribeToToasts(() => void loadStack());
	// Why now too: another copy can fill the store before this `Toaster` mounts.
	if (getToasts().length > 0) {
		void loadStack();
	}
	// Why idle: the stack chunk stays off the critical path. A `makeToast` call
	// that comes first starts the load sooner. Why here and not in an effect:
	// the `Toaster` then has no effect, so it does not make the page start React.
	const cancelIdleLoad = onIdle(() => void loadStack());
	return () => {
		unsubscribe();
		stackListeners.delete(onLoad);
		// Why last: a `requestIdleCallback` shim with no `cancelIdleCallback` throws
		// here, and the subscriptions above must still go.
		cancelIdleLoad();
	};
}

/** Runs `callback` when the browser is idle. Returns the function that cancels it. */
function onIdle(callback: () => void): () => void {
	if (typeof requestIdleCallback === "function") {
		const handle = requestIdleCallback(callback);
		return () => cancelIdleCallback(handle);
	}
	// Why the fallback: Safari has no `requestIdleCallback`.
	const handle = setTimeout(callback, 0);
	return () => clearTimeout(handle);
}

/** The stack module, or `undefined` until it loads. */
function getStack(): typeof Stack | undefined {
	return stack;
}

/**
 * A container for displaying all toasts.
 *
 * Only one `<Toaster />` should be rendered in an app a time, preferably at the
 * root level of the app.
 *
 * The toasts render in a container on `<body>`. The code that stacks, times,
 * and swipes the toasts loads in its own chunk when the browser is idle after
 * hydration, or on the first `makeToast` call if that comes first. While a modal `Dialog`,
 * `AlertDialog`, or `Sheet` is open, the container moves into it, so the toasts
 * paint above the dialog and stay usable.
 *
 * The stack shows the newest toast in front and up to two behind it. It
 * expands while the mouse pointer or keyboard focus is in the stack. Each
 * toast's timer pauses then too, and while a press holds or the page is hidden. A swipe toward the
 * nearest screen edge dismisses a toast. `alt+T` moves focus to the toasts,
 * and `Escape` collapses them.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-react-aria-top-layer` | `""` | On the notifications landmark, so a React Aria modal leaves it in the accessibility tree. |
 * | `data-slot` | `"toaster"` | On the `<ol>` that holds the toasts. |
 * | `data-expanded` | `""` | On the list, while the stack spreads out. |
 * | `data-closing` | `""` | On a toast's `<li>`, during its exit. |
 * | `data-swiped` | `""` | On a toast's `<li>`, once a swipe dismissed it. |
 *
 * @see https://mantle.ngrok.com/components/feedback/toast#toaster
 *
 * @example
 * ```tsx
 * <Toaster
 *   position="top-right"
 *   duration_ms={5000}
 * />
 * ```
 */
const Toaster = ({
	//,
	className,
	containerAriaLabel = "Notifications",
	dir,
	duration_ms = 4000,
	position = "top-center",
	style,
}: ToasterProps) => {
	const isHydrated = useIsHydrated();
	const loadedStack = useSyncExternalStore(subscribeToStack, getStack, getStack);

	if (!isHydrated) {
		return null;
	}

	// Why `<body>`: the toasts stay out of the stacking context of the place
	// that renders the `Toaster`. Why `OverlayPrompt`: an open modal dialog makes
	// the rest of the page inert, so the toasts move into it.
	// Why the landmark before the chunk: assistive technology finds it from
	// hydration on, and a live region announces only what changes after it exists.
	return createPortal(
		<OverlayPrompt>
			<section
				aria-label={`${containerAriaLabel} alt+T`}
				aria-live="polite"
				// Why: React Aria keeps an element with this marker out of the `aria-hidden` that its modals put on the page.
				data-react-aria-top-layer=""
				aria-relevant="additions text"
				aria-atomic="false"
				tabIndex={-1}
			>
				{loadedStack != null && (
					<loadedStack.ToastStack
						className={cx("toaster pointer-events-auto", className)}
						dir={dir}
						duration={resolveToastDuration(duration_ms)}
						position={position}
						style={style}
					/>
				)}
			</section>
		</OverlayPrompt>,
		document.body,
	);
};

type MakeToastOptions = {
	/**
	 * Time in milliseconds that should elapse before automatically closing the toast.
	 * Defaults to the `<Toaster />`'s `duration_ms` when omitted.
	 *
	 * You can keep the toast open until manually dismissed by passing a value <= 0 or Number.POSITIVE_INFINITY
	 */
	duration_ms?: number;
	/**
	 * An optional custom ID for this toast. When omitted, the toast gets a unique generated ID.
	 * A later call with the same ID changes the toast in place.
	 */
	id?: string;
};

/**
 * Create a toast. Pass a `<Toast.Root>` component, or any element of your own,
 * as the `children` to render inside the `<Toaster />` section. Returns the
 * toast's ID, which `dismissToast` takes.
 *
 * A toast made before the toast code loads waits for it, and the waiting
 * toasts show in call order. This includes a toast made before hydration.
 *
 * @see https://mantle.ngrok.com/components/feedback/toast#maketoast
 *
 * @example
 * ```tsx
 * // Basic toast with auto-dismiss (default 4000ms, inherits from `<Toaster>`)
 * makeToast(
 *   <Toast.Root intent="success">
 *     <Toast.Icon />
 *     <Toast.Message>Operation completed successfully!</Toast.Message>
 *     <Toast.Action>Dismiss</Toast.Action>
 *   </Toast.Root>
 * );
 *
 * // Toast that stays open until manually dismissed
 * makeToast(
 *   <Toast.Root intent="warning">
 *     <Toast.Icon />
 *     <Toast.Message>Action required</Toast.Message>
 *     <Toast.Action>Dismiss</Toast.Action>
 *   </Toast.Root>,
 *   { duration_ms: Number.POSITIVE_INFINITY }
 * );
 * ```
 */
function makeToast(children: ReactNode, options?: MakeToastOptions) {
	// Why negative numbers: a custom ID is a string, so a generated one can never match it.
	const id = options?.id ? options.id : nextGeneratedToastId();
	// Why no store on the server: no toast renders there, and the store
	// would keep the toasts of each request.
	if (canUseDOM()) {
		upsertToast({ id, children, duration: resolveToastDuration(options?.duration_ms) });
		void loadStack();
	}
	return id;
}

const intents = [
	//,
	"danger",
	"info",
	"success",
	"warning",
] as const;

/**
 * The intent of a toast: the tone or status that the toast's color communicates.
 * There is no `"error"` intent, as `toast.error` in sonner and react-hot-toast
 * suggests: an error is `"danger"`.
 */
type ToastIntent = (typeof intents)[number];

/**
 * The ID of the toast that renders a part, which `Toast.Action` dismisses.
 *
 * Why here and not in `toast-store.ts`: a server component can import the store through
 * `dismissToast`, and React's server build has no `createContext`. Why on `globalThis`: every
 * copy of mantle (a second install, a hot reload) shares one context, as it shares the store.
 */
const TOAST_ID_CONTEXT_KEY = Symbol.for("@ngrok/mantle/toast-id-context");
// Why the assertion: `globalThis` has no type for a symbol key.
const contextHost = globalThis as typeof globalThis & {
	[TOAST_ID_CONTEXT_KEY]?: Context<string | number>;
};
const ToastIdContext = (contextHost[TOAST_ID_CONTEXT_KEY] ??= createContext<string | number>(""));

/** The intent of the nearest `Toast.Root`, which `Toast.Icon` reads. */
const ToastIntentContext = createContext<ToastIntent>("info");

/**
 * Props for `Toast.Root`. `asChild` is omitted: the root renders the intent
 * accent bar next to the label div holding `children`, so a slot would receive
 * two elements and throw.
 */
type ToastProps = ComponentProps<"div"> & {
	/**
	 * The intent of the toast: the tone or status that the toast's color communicates.
	 */
	intent: ToastIntent;
} & WithDataSlot;

/**
 * A brief message with an intent that shows the result of an action, then
 * goes away on its own. The intent is the tone or status that the toast's
 * color communicates.
 * Toasts give the user feedback without interrupting their workflow.
 *
 * **Structure.** `children` render inside a
 * `<div data-slot="toast-label">`. The intent accent bar is a permanent element
 * sibling, so without the wrapper a bare text child is never a lone child: a
 * browser translation engine reparents that text node, and the removal React
 * runs when the content changes shape or goes away throws. The wrapper is a
 * `<div>` because `Toast.Message` renders a `<p>`, which a `<span>` may not
 * contain. It is `display: contents`, so the icon, the message, and an action
 * stay flex items of the root and `Toast.Message`'s `flex-1` still resolves.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"toast"` | On the toast root. |
 * | `data-slot` | `"toast-label"` | On the `<div>` wrapping `children`, not only the message text. |
 *
 * @see https://mantle.ngrok.com/components/feedback/toast#toastroot
 *
 * @example
 * ```tsx
 * <Toast.Root intent="success">
 *   <Toast.Icon />
 *   <Toast.Message>Changes saved successfully!</Toast.Message>
 *   <Toast.Action>Undo</Toast.Action>
 * </Toast.Root>
 * ```
 */
const Root = ({
	"data-slot": dataSlot,
	children,
	className,
	intent,
	ref,
	...props
}: ToastProps) => {
	return (
		<ToastIntentContext.Provider value={intent}>
			<div
				data-slot={joinDataSlot(dataSlot, "toast")}
				className={cx(
					"relative flex items-start gap-2 text-sm font-sans",
					"p-3 pl-3.75",
					"bg-popover rounded rounded-r-[0.3125rem] border border-gray-500/35 shadow-lg",
					/**
					 * Do not apply overflow-hidden because we want the intent bar accent
					 * to overlap the toast border, else the border flows over the
					 * intent bar.
					 */
					className,
				)}
				ref={ref}
				{...props}
			>
				<IntentBarAccent intent={intent} />
				{/* Why the label div: decisions/2026-08-04-translation-safe-label-wrappers.md
				    Why a div and not a span: `Toast.Message` renders a `<p>`, which a
				    `<span>` may not contain. */}
				<div data-slot="toast-label" className="contents">
					{children}
				</div>
			</div>
		</ToastIntentContext.Provider>
	);
};

type ToastIconProps = Partial<SvgOnlyProps> & WithDataSlot;

/**
 * An icon that visually represents the intent of the toast.
 * If you do not pass an icon, the toast uses the default icon and color for the intent.
 *
 * @see https://mantle.ngrok.com/components/feedback/toast#toasticon
 *
 * @example
 * ```tsx
 * <Toast.Root intent="warning">
 *   <Toast.Icon />
 *   <Toast.Message>Warning message</Toast.Message>
 *   <Toast.Action>Dismiss</Toast.Action>
 * </Toast.Root>
 * ```
 */
const Icon = ({ "data-slot": dataSlot, className, svg, ref, ...props }: ToastIconProps) => {
	const intent = useContext(ToastIntentContext);
	const icon = intentIcons[intent];

	return (
		<IconComponent
			data-slot={joinDataSlot(dataSlot, "toast-icon")}
			className={cx(icon.className, className)}
			ref={ref}
			svg={svg ?? icon.svg}
			{...props}
		/>
	);
};

type ToastActionProps = ComponentProps<"button"> & WithAsChild & WithDataSlot;

/**
 * A button that dismisses the toast when clicked.
 * You can prevent the toast from being dismissed `onClick` by calling `event.preventDefault()`
 *
 * @see https://mantle.ngrok.com/components/feedback/toast#toastaction
 *
 * @example
 * ```tsx
 * <Toast.Root intent="info">
 *   <Toast.Icon />
 *   <Toast.Message>File uploaded successfully</Toast.Message>
 *   <Toast.Action>View File</Toast.Action>
 * </Toast.Root>
 * ```
 */
const Action = ({
	"data-slot": dataSlot,
	asChild,
	className,
	onClick,
	ref,
	...props
}: ToastActionProps) => {
	const toastId = useContext(ToastIdContext);

	const Component = asChild ? Slot : "button";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "toast-action")}
			className={cx(
				//,
				"shrink-0",
				// 👇 wiggle the bits so that icon buttons toast actions are aligned with the toast icon
				"data-icon-button:-mr-0.5 data-icon-button:-mt-0.5 data-icon-button:rounded-xs",
				className,
			)}
			// Why: the asChild union (Slot | "button") no longer infers a single
			// event type; React event handlers are bivariant, so pin the param.
			onClick={(event: MouseEvent<HTMLButtonElement>) => {
				onClick?.(event);
				if (event.defaultPrevented) {
					return;
				}
				dismissToast(toastId);
			}}
			ref={ref}
			{...props}
		/>
	);
};

type ToastMessageProps = ComponentProps<"p"> & WithAsChild & WithDataSlot;

/**
 * The message content of the toast.
 *
 * @see https://mantle.ngrok.com/components/feedback/toast#toastmessage
 *
 * @example
 * ```tsx
 * <Toast.Root intent="success">
 *   <Toast.Icon />
 *   <Toast.Message>Your changes have been saved</Toast.Message>
 *   <Toast.Action>Undo</Toast.Action>
 * </Toast.Root>
 * ```
 */
const Message = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ToastMessageProps) => {
	const Component = asChild ? Slot : "p";

	return (
		<Component
			//
			data-slot={joinDataSlot(dataSlot, "toast-message")}
			className={cx("text-strong flex-1 text-sm font-body", className)}
			ref={ref}
			{...props}
		/>
	);
};

export {
	//,
	dismissToast,
	makeToast,
	resolveToastDuration,
	Root,
	Action,
	Icon,
	Message,
	Toaster,
	ToastIdContext,
};

export type {
	//,
	ToasterProps,
	ToastIntent,
	ToastPosition,
};

/** The default icon and its tone class for each intent. */
const intentIcons = {
	danger: { className: "text-danger-600", svg: <WarningFillIcon /> },
	info: { className: "text-accent-600", svg: <InfoFillIcon /> },
	success: { className: "text-success-600", svg: <CheckCircleFillIcon /> },
	warning: { className: "text-warning-600", svg: <WarningDiamondFillIcon /> },
} as const satisfies Record<ToastIntent, { className: string; svg: ReactNode }>;

const intentBackgroundColor = {
	info: "bg-accent-600",
	warning: "bg-warning-600",
	success: "bg-success-600",
	danger: "bg-danger-600",
} as const satisfies Record<ToastIntent, string>;

type IntentBarAccentProps = Omit<ComponentProps<"div">, "children"> & {
	intent: ToastIntent;
};

/**
 * @private
 *
 * A colored bar that visually represents the intent of the toast.
 */
function IntentBarAccent({ className, intent, ...props }: IntentBarAccentProps) {
	return (
		<div
			aria-hidden
			className={cx(
				//
				"z-1 absolute -inset-px right-auto w-1.5 rounded-l",
				intentBackgroundColor[intent],
				className,
			)}
			{...props}
		/>
	);
}
