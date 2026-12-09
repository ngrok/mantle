import { CaretRightIcon } from "@ngrok/mantle-icons/CaretRight";
import type { ComponentProps, ReactNode } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Icon } from "../icon/icon.js";
import { Skeleton } from "../skeleton/skeleton.js";
import { Slot } from "../slot/index.js";
import { overrideSlotChild, useSlotChild } from "../slot/slot.js";

/**
 * The breadcrumb landmark. Renders a `<nav>` with a default
 * `aria-label="Breadcrumb"` per the WAI-ARIA breadcrumb pattern. Pass your
 * own `aria-label` to override it (e.g. for localization or when a page has
 * multiple breadcrumb trails). Carries no visual styling. Its one layout class
 * is `min-w-0`: inside a flex row such as `AppLayout.Header` the landmark must
 * shrink below the trail's width, or `Breadcrumb.List` never scrolls and the
 * crumbs push their siblings out of the row.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb#breadcrumbroot
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Page>ep_2h8…</Breadcrumb.Page>
 * 		</Breadcrumb.Item>
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
const Root = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"nav"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "nav";

	return (
		<Comp
			key="breadcrumb"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb")}
			aria-label="Breadcrumb"
			className={cx("min-w-0", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * A single crumb. Renders an `<li>` (`role="listitem"`) that lays out its
 * content (a `Breadcrumb.Link`, a `Breadcrumb.Label`, or a `Breadcrumb.Page`)
 * inline.
 *
 * The crumb never shrinks (`shrink-0`). A squeezed crumb would break its own
 * label across two lines, so a trail too wide for its container scrolls in
 * `Breadcrumb.List` instead.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb#breadcrumbitem
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Page>ep_2h8…</Breadcrumb.Page>
 * 		</Breadcrumb.Item>
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
const Item = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"li"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "li";

	return (
		<Comp
			key="breadcrumb-item"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-item")}
			className={cx("inline-flex shrink-0 items-center gap-1.5", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * A link to an ancestor page in the hierarchy. Renders an `<a>` by default.
 * The component is router-agnostic: use `asChild` to compose the styling
 * onto your app router's link (e.g. react-router's `<Link>`) so client-side
 * navigation kicks in.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Page>ep_2h8…</Breadcrumb.Page>
 * 		</Breadcrumb.Item>
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 *
 * @example
 * ```tsx
 * <Breadcrumb.Link asChild>
 * 	<Link to={href("/endpoints")}>Endpoints</Link>
 * </Breadcrumb.Link>
 * ```
 */
const Link = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"a"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "a";

	return (
		<Comp
			key="breadcrumb-link"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-link")}
			className={cx("hover:text-strong transition-colors", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * A crumb that is not a link: a level with no page of its own, such as a
 * section whose index URL only redirects (`Settings` in `Settings > General`).
 * Renders a `<span>` with no `aria-current` and no link semantics, so the
 * trail shows the level without offering it as a destination. Use
 * `Breadcrumb.Link` for an ancestor a user can visit and `Breadcrumb.Page`
 * for the current page.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb#breadcrumblabel
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Label>Settings</Breadcrumb.Label>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Page>General</Breadcrumb.Page>
 * 		</Breadcrumb.Item>
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
const Label = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"span"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "span";

	return (
		<Comp
			key="breadcrumb-label"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-label")}
			className={cx("text-muted", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * The current page (the last crumb in the trail). Renders a `<span>` (not a
 * link; the user is already here) with `aria-current="page"`. The ARIA is the
 * part's whole contract, so `aria-current` is always emitted and is not
 * overridable via props.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Page>ep_2h8…</Breadcrumb.Page>
 * 		</Breadcrumb.Item>
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
const Page = ({
	asChild,
	children: childrenProp,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"span"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "span";
	// Why resolve first: Flight can send a server child as a lazy node or in a
	// keyed fragment, which would not take the enforced ARIA.
	const children = useSlotChild(childrenProp, asChild === true);
	// Slot merges child props over slot props, so with asChild the enforced ARIA
	// goes on the child itself, which `useSlotChild` resolved from a Flight row.
	const content = asChild ? overrideSlotChild(children, { "aria-current": "page" }) : children;

	return (
		<Comp
			key="breadcrumb-page"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-page")}
			className={cx("text-muted", className)}
			{...props}
			aria-current="page"
		>
			{content}
		</Comp>
	);
};

/**
 * The props for `Breadcrumb.Separator`. When `asChild` is set, `children` is
 * required: the child element is what gets rendered, so an `asChild` separator
 * without children would clone the default caret icon into the list, which is
 * invalid `<ol>` content. The union makes that misuse a compile error.
 */
type BreadcrumbSeparatorProps = Omit<ComponentProps<"li">, "children"> &
	(
		| {
				asChild: true;
				children: ReactNode;
		  }
		| {
				asChild?: false | undefined;
				children?: ReactNode;
		  }
	);

/**
 * A purely visual divider between crumbs, hidden from assistive technology.
 * Renders an `<li>` with `role="presentation"` and `aria-hidden="true"`: a
 * listitem sibling of `Breadcrumb.Item` elements per the APG breadcrumb
 * pattern, so it never counts as a crumb. Children default to a size-3.5
 * caret icon (`<Icon svg={<CaretRightIcon />} className="size-3.5" />`); pass
 * your own children (e.g. a slash) to replace it. With `asChild`, children
 * are required: the child element is what renders.
 *
 * Like `Breadcrumb.Item`, the divider never shrinks (`shrink-0`), so a trail
 * too wide for its container scrolls in `Breadcrumb.List` instead.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb#breadcrumbseparator
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Page>ep_2h8…</Breadcrumb.Page>
 * 		</Breadcrumb.Item>
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
const Separator = ({
	asChild,
	children: childrenProp,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: BreadcrumbSeparatorProps & WithDataSlot) => {
	const Comp = asChild ? Slot : "li";
	// Why resolve first: Flight can send a server child as a lazy node or in a
	// keyed fragment, which would not take the enforced ARIA.
	const children = useSlotChild(childrenProp, asChild === true);
	// Slot merges child props over slot props, so with asChild the enforced ARIA
	// goes on the child itself, which `useSlotChild` resolved from a Flight row.
	const content =
		asChild && children != null
			? overrideSlotChild(children, { role: "presentation", "aria-hidden": "true" })
			: (children ?? <Icon svg={<CaretRightIcon />} className="size-3.5" />);

	return (
		<Comp
			key="breadcrumb-separator"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-separator")}
			className={cx("shrink-0", className)}
			{...props}
			role="presentation"
			aria-hidden="true"
		>
			{content}
		</Comp>
	);
};

/**
 * The props for `Breadcrumb.Skeleton`. `children` is omitted on purpose: the
 * part owns its placeholder content.
 */
type BreadcrumbSkeletonProps = Omit<ComponentProps<"li">, "children"> & {
	/**
	 * The screen-reader status announcement while the crumb loads. Set it for
	 * localization.
	 *
	 * @default "Loading breadcrumbs…"
	 */
	label?: string;
};

/**
 * A placeholder crumb for a label that is still loading. Renders one `<li>`
 * as a crumb-sized pulsing bar carrying a screen-reader-only `role="status"`
 * announcement. The bar is `w-24` by default. Pass a `w-*` utility for your
 * best-guess width, so the row's shape holds when the real crumb replaces it.
 * One skeleton usually stands in for a whole pending segment; compose several
 * with `Breadcrumb.Separator` when the segment's shape matters.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb#breadcrumbskeleton
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/apps">Apps</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Skeleton className="w-40" />
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
// Why no asChild: the part's whole value is the placeholder bar it renders;
// a swapped element would discard the announcer wired inside it.
const BreadcrumbSkeleton = ({
	className,
	"data-slot": dataSlot,
	label = "Loading breadcrumbs…",
	ref,
	...props
}: BreadcrumbSkeletonProps & WithDataSlot) => (
	// Why aria-hidden={false}: `Skeleton` hides itself by default, and the
	// `role="status"` announcer lives inside this bar.
	<Skeleton key="breadcrumb-skeleton" asChild aria-hidden={false}>
		<li
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-skeleton")}
			className={cx("w-24 shrink-0", className)}
			{...props}
		>
			<span role="status" className="sr-only">
				{label}
			</span>
		</li>
	</Skeleton>
);

export {
	//,
	Root,
	Item,
	Link,
	Label,
	Page,
	Separator,
	BreadcrumbSkeleton,
};
