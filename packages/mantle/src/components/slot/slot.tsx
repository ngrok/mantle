import {
	Children,
	cloneElement,
	type CSSProperties,
	Fragment,
	type HTMLAttributes,
	isValidElement,
	type ReactElement,
	type ReactNode,
	type Ref,
	type RefCallback,
	use,
} from "react";
import type { WithStyleProps } from "../../types/with-style-props.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/** The `$$typeof` of a lazy node, such as React Flight sends for a child that streams in its own row. */
const REACT_LAZY_TYPE = Symbol.for("react.lazy");

type LazyNode = { $$typeof: symbol; _payload: PromiseLike<ReactNode> };

const isLazyNode = (node: unknown): node is LazyNode =>
	typeof node === "object" &&
	node != null &&
	"$$typeof" in node &&
	node.$$typeof === REACT_LAZY_TYPE &&
	"_payload" in node &&
	typeof node._payload === "object" &&
	node._payload != null &&
	"then" in node._payload &&
	typeof node._payload.then === "function";

const isOneItemArray = (node: unknown): node is [ReactNode] =>
	Array.isArray(node) && node.length === 1;

/** A fragment with a key, which Flight makes when a keyed server component returns an array. */
const isKeyedFragment = (node: unknown): node is ReactElement<{ children?: ReactNode }> =>
	isValidElement(node) && node.type === Fragment && node.key != null;

/**
 * A child on its way to its element: `node` is the next layer to unwrap, `keys` the
 * keys of the fragments around it, and `fallback` what renders when it holds no element.
 */
type Peeled = { node: ReactNode; keys: readonly string[]; fallback: ReactNode };

/**
 * Unwraps one-item arrays and keyed fragments, and stops at a lazy node or at
 * anything else. Pure: only a hook may read a lazy node, with `use`.
 */
function peel({ node, keys, fallback }: Peeled): Peeled {
	let child = node;
	const nextKeys = [...keys];
	let nextFallback = fallback;
	for (;;) {
		if (isOneItemArray(child)) {
			child = child[0];
		} else if (isKeyedFragment(child)) {
			// Why the outer keyed fragment: a wrapper around text, `false`, or `null` is an
			// empty state that renders as it is, with every key it holds.
			if (nextKeys.length === 0) {
				nextFallback = child;
			}
			nextKeys.push(String(child.key));
			child = child.props.children;
		} else {
			return { node: child, keys: nextKeys, fallback: nextFallback };
		}
	}
}

/**
 * The element a peeled child holds, or its fallback. Why both keys: a key change on
 * a wrapper or on the element must remount it, as it does when the wrapper renders.
 * Why JSON: each key path, with a missing key as `null`, gets its own string.
 */
function settle({ node, keys, fallback }: Peeled): ReactNode {
	if (!isValidElement(node)) {
		return fallback;
	}
	// Why a direct key stays as it is: a part can resolve the same element twice, such as
	// in its content and in `Slot`, and the key must not change on the second pass.
	return keys.length === 0
		? node
		: cloneElement(node, { key: JSON.stringify([...keys, node.key]) });
}

/**
 * The one child that a client `Slot` gets from a server component. React Flight can
 * send it as a lazy node, when the child streams in its own row, or in one-item
 * arrays and keyed fragments, when the child has a key. Each stands in for the element.
 * Pass `enabled` as `false` when the part does not slot its child: then a keyed
 * fragment keeps its key, so a key change still remounts what it holds.
 */
function useSlotChild(children: ReactNode, enabled = true): ReactNode {
	if (!enabled) {
		return children;
	}
	// Why `use` in a loop: React allows it, and each Flight row resolves once.
	let peeled = peel({ node: children, keys: [], fallback: children });
	while (isLazyNode(peeled.node)) {
		peeled = peel({ ...peeled, node: use(peeled.node._payload) });
	}
	return settle(peeled);
}

/**
 * A `className` or `style` the child resolves itself, from state only the child
 * knows: react-router's `NavLink` calls it with
 * `{ isActive, isPending, isTransitioning }`, another component with something else
 * entirely. `Slot` never invents arguments for one and never inspects them; it
 * forwards the ones the child supplied, so they are typed `unknown`.
 */
type RenderProp<TValue> = (...args: unknown[]) => TValue | undefined;

/** The child props that `Slot` composes in its own way. */
type ComposedChildProps = WithDataSlot & {
	className?: string | RenderProp<string>;
	ref?: Ref<HTMLElement>;
	style?: CSSProperties | RenderProp<CSSProperties>;
	"aria-describedby"?: string;
};

/**
 * `Slot`'s own `className` and `style` stay plain values. A render prop is only
 * meaningful on the child that knows how to call it, so accepting one here would
 * admit a value nothing ever resolves.
 */
type Props = Omit<HTMLAttributes<HTMLElement>, "className" | "style"> &
	WithDataSlot &
	WithStyleProps & {
		children?: ReactNode;
		ref?: Ref<HTMLElement>;
	};

type AnyHandler = (...args: unknown[]) => unknown;

const isHandler = (key: string, value: unknown): value is AnyHandler =>
	/^on[A-Z]/.test(key) && typeof value === "function";

/** Joins two `aria-describedby` id lists, without duplicates. */
const joinIdLists = (first: string | undefined, second: string | undefined): string | undefined => {
	const ids = new Set(`${first ?? ""} ${second ?? ""}`.split(/\s+/).filter(Boolean));
	return ids.size > 0 ? [...ids].join(" ") : undefined;
};

/**
 * Sets a ref of either kind. A React 19 ref callback can return a cleanup; it
 * is returned so the composed callback can run it.
 */
const setRef = <T,>(ref: Ref<T> | undefined, node: T | null): (() => void) | undefined => {
	if (typeof ref === "function") {
		const cleanup = ref(node);
		return typeof cleanup === "function" ? cleanup : undefined;
	}
	if (ref != null) {
		ref.current = node;
	}
	return undefined;
};

/** The composed callback for each pair of slot ref and child ref. */
const composedRefs = new WeakMap<object, WeakMap<object, RefCallback<HTMLElement>>>();

/**
 * Composes the slot's ref and the child's ref. It returns a single ref
 * unchanged, so a child with no slot ref keeps its own. Two refs compose into
 * one callback, and the same two refs return the same callback.
 *
 * Why the same callback: React detaches and attaches a new ref callback on each
 * render, which runs the child's ref and its cleanup again.
 */
const composeRefs = (
	slotRef: Ref<HTMLElement> | undefined,
	childRef: Ref<HTMLElement> | undefined,
): Ref<HTMLElement> | undefined => {
	if (slotRef == null || childRef == null) {
		return slotRef ?? childRef;
	}
	let byChildRef = composedRefs.get(slotRef);
	if (byChildRef == null) {
		byChildRef = new WeakMap();
		composedRefs.set(slotRef, byChildRef);
	}
	const cached = byChildRef.get(childRef);
	if (cached != null) {
		return cached;
	}
	const composed = (node: HTMLElement | null) => {
		const cleanups = [setRef(slotRef, node), setRef(childRef, node)];
		return () => {
			for (const [index, cleanup] of cleanups.entries()) {
				if (cleanup == null) {
					setRef(index === 0 ? slotRef : childRef, null);
				} else {
					cleanup();
				}
			}
		};
	};
	byChildRef.set(childRef, composed);
	return composed;
};

/**
 * Runs the child's handler, then the slot's. The child's handler sees the
 * event first, and its return value wins.
 */
const composeHandlers =
	(childHandler: AnyHandler, slotHandler: AnyHandler): AnyHandler =>
	(...args) => {
		const result = childHandler(...args);
		slotHandler(...args);
		return result;
	};

/**
 * Composes the slot's `className` with the child's, in this precedence
 * (highest → lowest):
 *
 * 1. Child element’s own `className`   ← most specific / closest to the DOM
 * 2. Slot’s `className`                ← passed from the parent component
 * 3. Component’s internal base styles  ← applied earlier inside the component
 *
 * so a child can fully override parent + base styles when using `asChild` while the
 * component still defines sensible defaults. A render-prop child composes into a
 * render prop of the same shape, merging in the same precedence once the child
 * calls it.
 */
function composeClassName(
	slotClassName: string | undefined,
	childClassName: string | RenderProp<string> | undefined,
): string | RenderProp<string> {
	if (typeof childClassName === "function") {
		return (...args) => cx(slotClassName, childClassName(...args));
	}
	return cx(slotClassName, childClassName);
}

/**
 * Composes the slot's `style` with the child's, letting the child win per property,
 * with the same precedence {@link composeClassName} uses. A lone side is returned as-is
 * rather than copied, so a stable `style` object keeps its identity across renders.
 */
function composeStyle(
	slotStyle: CSSProperties | undefined,
	childStyle: CSSProperties | RenderProp<CSSProperties> | undefined,
): CSSProperties | RenderProp<CSSProperties> | undefined {
	if (typeof childStyle === "function") {
		return (...args) => ({ ...slotStyle, ...childStyle(...args) });
	}
	if (slotStyle == null) {
		return childStyle;
	}
	if (childStyle == null) {
		return slotStyle;
	}
	return { ...slotStyle, ...childStyle };
}

/**
 * Merges its props onto its immediate child. This is useful for creating
 * components that can be rendered as different elements. Automatically merges
 * className props using `cx` for proper Tailwind class handling, and
 * concatenates `data-slot` values in DOM order (the composing parent's slot
 * chain first, then the child's own) so `asChild` composition accumulates the
 * whole slot chain instead of one side clobbering the other.
 *
 * A child that resolves its own `className` or `style` from state only it knows
 * (react-router's `NavLink`, whose `className` may be `({ isActive }) => …`) keeps
 * that behavior: the merge composes a function of the same shape, which forwards
 * the child's arguments to the child's function and merges the resolved value with
 * the slot's classes or style. `Slot` never calls it, so it needs to know nothing
 * about the arguments:
 *
 * ```tsx
 * <Sidebar.ItemButton asChild>
 *   <NavLink className={({ isActive }) => (isActive ? "font-medium" : undefined)} to="/endpoints">
 *     Endpoints
 *   </NavLink>
 * </Sidebar.ItemButton>
 * ```
 *
 * A function `children` is forwarded to the child as-is.
 *
 * @useWhen Merge the props of a part onto its one child element, to build an `asChild` prop.
 *
 * @do Render `Slot` in place of the default element when `asChild` is true:
 * `const Comp = asChild ? Slot : "div";`.
 * @do Give it exactly one element child. Text, two children, or no child throws.
 * @do Expect the child to win a conflict: a child prop replaces the slot's prop, while `className`
 * merges with `cx`, `aria-describedby` joins both ID lists, and event handlers, `style`, `ref`, and
 * `data-slot` compose.
 * @dont Import `Slot` from `@radix-ui/react-slot` in mantle code, as shadcn/ui does. Mantle's `Slot`
 * merges `className` with Tailwind's merge rules and joins `data-slot` chains.
 * @dont Reach for `Slot` to change what a mantle part renders. Pass `asChild` to the part.
 *
 * @see https://mantle.ngrok.com/components/primitives/slot
 *
 * @example
 * ```tsx
 * <Slot className="custom-class">
 *   <a href="/">Home</a>
 * </Slot>
 * ```
 */
const Slot = ({ children, ...props }: Props) => mergeIntoChild(useSlotChild(children), props);

/** Merges the slot's props onto its one child element. */
function mergeIntoChild(
	children: ReactNode,
	{ className, "data-slot": dataSlot, ref, style, ...props }: Omit<Props, "children">,
) {
	const child = isValidElement<ComposedChildProps>(children) ? children : null;
	if (child == null) {
		return Children.only(children);
	}

	const merged: Record<string, unknown> = { ...props };
	for (const [key, childValue] of Object.entries(child.props)) {
		const slotValue = merged[key];
		if (isHandler(key, childValue) && isHandler(key, slotValue)) {
			merged[key] = composeHandlers(childValue, slotValue);
		} else if (!(/^on[A-Z]/.test(key) && childValue == null)) {
			// A child prop wins, even when it is `undefined`; a missing child handler keeps the part's.
			merged[key] = childValue;
		}
	}
	const composed = {
		className: composeClassName(className, child.props.className),
		style: composeStyle(style, child.props.style),
		"aria-describedby": joinIdLists(child.props["aria-describedby"], props["aria-describedby"]),
		"data-slot": joinDataSlot(dataSlot, child.props["data-slot"]),
		ref: child.type === Fragment ? undefined : composeRefs(ref, child.props.ref),
	};
	// Why only when set: a component child spreads its props after its own
	// defaults, so an explicit `undefined` erases one, such as its `data-slot`.
	for (const [key, value] of Object.entries(composed)) {
		if (value === undefined || value === "") {
			delete merged[key];
		} else {
			merged[key] = value;
		}
	}
	return cloneElement(child, merged);
}

/**
 * Resolves `children` to the element that renders and the `asChild` elements around it.
 * With `followAsChild`, it follows a chain of `asChild` elements, such as `Button asChild`,
 * to the end. It suspends on each Flight row that is still pending.
 */
function useHostChain(
	children: ReactNode,
	{ enabled, followAsChild }: { enabled: boolean; followAsChild: boolean },
): { host: ReactNode; chain: ReactElement<{ asChild?: unknown; children?: unknown }>[] } {
	const chain: ReactElement<{ asChild?: unknown; children?: unknown }>[] = [];
	if (!enabled) {
		return { host: children, chain };
	}
	let node = children;
	let host: ReactNode;
	for (;;) {
		let peeled = peel({ node, keys: [], fallback: node });
		while (isLazyNode(peeled.node)) {
			peeled = peel({ ...peeled, node: use(peeled.node._payload) });
		}
		const resolved = settle(peeled);
		const parent = chain.at(-1);
		// Why the parent: an `asChild` host whose child is no element takes the content itself, as before.
		if (parent != null && !isValidElement(resolved)) {
			chain.pop();
			host = parent;
			break;
		}
		host = resolved;
		if (
			!followAsChild ||
			!isValidElement<{ asChild?: unknown; children?: unknown }>(host) ||
			host.props.asChild !== true ||
			typeof host.props.children === "function"
		) {
			break;
		}
		chain.push(host);
		// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: not a function, so a React child.
		node = host.props.children as ReactNode;
	}
	return { host, chain };
}

/**
 * The element that renders at the end of a chain of `asChild` elements in `children`,
 * such as the link in `<Button asChild><a /></Button>`. A part reads its label from it.
 * With `enabled` as `false`, it returns `children` and reads no Flight row.
 */
function useSlotHost(children: ReactNode, { enabled }: { enabled: boolean }): ReactNode {
	return useHostChain(children, { enabled, followAsChild: true }).host;
}

/**
 * Under `asChild`, moves a part's own content inside the consumer's element:
 * `render` gets the element's children and returns what the element renders.
 * `Slot` then merges the part's props onto that element. With `followAsChild`,
 * it follows a chain of `asChild` elements, such as `Button asChild`, to the
 * one that renders: content of more than one node, such as an icon and a
 * label, cannot slot onto such a host. Without it, a host keeps its children
 * as before, also HTML of its own or a render function that it handles.
 *
 * It resolves a lazy or keyed child from React Flight to its element first, so
 * the tree is the same in each delivery shape. With `enabled` as `false`, it
 * returns `undefined` and calls nothing, so a part calls it on each render.
 *
 * @example
 * ```tsx
 * const slotted = useSlotContent(children, renderContent, { enabled: asChild });
 * return <Component>{asChild ? slotted : renderContent(children)}</Component>;
 * ```
 */
function useSlotContent(
	children: ReactNode,
	render: (inner: ReactNode) => ReactNode,
	// Why `enabled` is required: a part without `asChild` must not read a pending Flight row,
	// which would skip the fallback of a `<Suspense>` boundary inside its children.
	{ enabled, followAsChild = false }: { enabled: boolean; followAsChild?: boolean },
): ReactNode {
	const { host, chain } = useHostChain(children, { enabled, followAsChild });
	if (!enabled) {
		return undefined;
	}
	let content = contentInto(host, render);
	for (const outer of chain.toReversed()) {
		content = cloneElement(outer, undefined, content);
	}
	return content;
}

/** Puts `render`'s content inside `host`, the element that renders. */
function contentInto(host: ReactNode, render: (inner: ReactNode) => ReactNode): ReactNode {
	if (!isValidElement<{ children?: unknown }>(host)) {
		return host;
	}
	const inner = host.props.children;
	// Why: a router link, such as `NavLink`, can take a render function as its
	// children. It stays a function that the element calls, and the part's
	// content wraps what it returns.
	if (typeof inner === "function") {
		const renderInner = (...args: unknown[]) => render(Reflect.apply(inner, undefined, args));
		return cloneElement(host, { children: renderInner });
	}
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: anything but a function is a React child here.
	const content = render(inner as ReactNode);
	// Why unchanged: an own `children: undefined` would override a child's default children.
	return inner === undefined && content === undefined
		? host
		: cloneElement(host, undefined, content);
}

/**
 * Sets `props` on the element that `useSlotContent` or `useSlotChild` returned, so
 * they replace the element's own props instead of composing with them. Why through a
 * `Slot`: its child's props win the merge, so a server part, which gets the `Slot`
 * before it renders, must set them on that child.
 */
const overrideSlotChild = (content: ReactNode, props: object): ReactNode => {
	if (!isValidElement<{ children?: ReactNode }>(content)) {
		return content;
	}
	return content.type === Slot
		? cloneElement(content, undefined, overrideSlotChild(content.props.children, props))
		: cloneElement(content, props);
};

const isText = (node: unknown): node is string | number | bigint =>
	typeof node === "string" || typeof node === "number" || typeof node === "bigint";

/**
 * The text in `node` as one primitive, when React Flight sends it in a lazy row, also
 * inside a one-item array or a fragment. Else `node` as it is. Why only after a lazy row:
 * an inline array or fragment must keep its shape, so React reconciles it as on `main`.
 * Why not a fragment with a `ref`: the ref gets the fragment's instance.
 */
function useSlotText(node: ReactNode): ReactNode {
	let text: unknown = node;
	let streamed = false;
	for (;;) {
		if (isLazyNode(text)) {
			text = use(text._payload);
			streamed = true;
		} else if (isOneItemArray(text)) {
			text = text[0];
		} else if (
			isValidElement<{ children?: ReactNode; ref?: unknown }>(text) &&
			text.type === Fragment &&
			text.props.ref == null
		) {
			text = text.props.children;
		} else {
			break;
		}
	}
	return streamed && isText(text) ? text : node;
}

/**
 * A `<span>` whose text from React Flight renders as its text content. Why: a lazy row
 * around text makes a text node of its own, which a browser translation moves, and React
 * then throws when it removes that node. Why the key: when the label changes between text
 * and a tree, React replaces the whole element, not a text node that translation moved.
 * docs/browser-translation.md
 */
const SlotLabel = ({
	as: Element = "span",
	children,
	...props
}: HTMLAttributes<HTMLElement> & { as?: "span" | "div" }) => {
	const label = useSlotText(children);
	return (
		<Element key={isText(label) ? "text" : "tree"} {...props}>
			{label}
		</Element>
	);
};

export {
	//,
	Slot,
	SlotLabel,
	isLazyNode,
	useSlotContent,
	useSlotHost,
	overrideSlotChild,
	useSlotChild,
};
