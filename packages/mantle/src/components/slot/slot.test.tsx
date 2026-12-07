import { act, render } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import {
	type ComponentProps,
	type CSSProperties,
	createRef,
	Fragment,
	type MouseEvent,
	type ReactNode,
	Suspense,
} from "react";
import { describe, expect, it, vi } from "vitest";
import { Slot, useSlotContent } from "./slot.js";

/** A part that adds content under `asChild`, as `Select.Trigger` does. */
const ContentPart = ({
	children,
	render,
	...props
}: ComponentProps<typeof Slot> & { render: (inner: ReactNode) => ReactNode }) => (
	<Slot {...props}>{useSlotContent(children, render, { enabled: true })}</Slot>
);

// Why class assertions: the className merge is the value `Slot` returns, so each test
// asserts the tailwind-merge outcome (the class that wins and the classes that stay).
describe("Slot", () => {
	it("renders the child element unchanged when no Slot props are provided", () => {
		const { getByRole } = render(
			<Slot>
				<button className="child-class" type="button">
					Click me
				</button>
			</Slot>,
		);

		const button = getByRole("button", { name: "Click me" });

		expect(button).toHaveClass("child-class");
		expect(button).toHaveAttribute("type", "button");
	});

	it("forwards non-className props from Slot onto the child element", () => {
		const { getByRole } = render(
			<Slot data-testid="custom-slot" aria-label="Home link">
				<a href="/">Home</a>
			</Slot>,
		);

		const link = getByRole("link");

		expect(link).toHaveAttribute("data-testid", "custom-slot");
		expect(link).toHaveAttribute("aria-label", "Home link");
		expect(link).toHaveAttribute("href", "/");
	});

	it("merges className from Slot and child, giving the child precedence on conflicting Tailwind classes", () => {
		const { container } = render(
			<Slot className="text-red-500 px-4">
				<div className="text-blue-500 px-2 py-2">Content</div>
			</Slot>,
		);

		const div = container.querySelector("div");

		if (div == null) {
			throw new Error("Expected a <div> to be rendered");
		}

		// The child's `text-*` and `px-*` win the merge, so neither Slot class survives.
		expect(div).toHaveClass("text-blue-500 px-2 py-2", { exact: true });
	});

	it("applies Slot className when the child has no className", () => {
		const { container } = render(
			<Slot className="slot-only-class">
				<p>Paragraph</p>
			</Slot>,
		);

		const p = container.querySelector("p");

		if (p == null) {
			throw new Error("Expected a <p> to be rendered");
		}

		expect(p).toHaveClass("slot-only-class");
	});

	it("forwards refs to the underlying DOM element", () => {
		const ref = createRef<HTMLButtonElement>();

		const { container } = render(
			<Slot ref={ref}>
				<button type="button">Click me</button>
			</Slot>,
		);

		const button = container.querySelector("button");

		if (button == null) {
			throw new Error("Expected a <button> to be rendered");
		}

		expect(ref.current).toBe(button);
	});

	// Slot is the mechanism behind every `asChild` in the library, so its only
	// non-happy branch has to fail loudly: silently rendering the children would
	// drop the composing component's className, data-slot, and ref.
	it("throws on a non-element or multi-element child instead of silently dropping Slot props", () => {
		expect(() => render(<Slot className="slot-class">plain text</Slot>)).toThrow(
			/single React element/,
		);
		expect(() =>
			render(
				<Slot className="slot-class">
					<button type="button">One</button>
					<button type="button">Two</button>
				</Slot>,
			),
		).toThrow(/single React element/);
	});

	it("concatenates data-slot values in DOM order: the Slot's chain first, then the child's own", () => {
		const { container } = render(
			<Slot data-slot="parent-part">
				<div data-slot="child-part">Content</div>
			</Slot>,
		);

		const div = container.querySelector("div");
		expect(div).toHaveAttribute("data-slot", "parent-part child-part");
	});

	it("keeps a component child's own data-slot when neither side passes one", () => {
		// A part stamps its slot before `{...props}`, so an explicit `data-slot: undefined`
		// from the Slot would erase it.
		const Part = (props: ComponentProps<"div">) => <div data-slot="part" {...props} />;
		const { container } = render(
			<Slot>
				<Part>Content</Part>
			</Slot>,
		);
		expect(container.querySelector("div")).toHaveAttribute("data-slot", "part");
	});

	it("handles event handlers passed via Slot and child (both are called)", async () => {
		const user = userEvent.setup();
		const slotOnClick = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>();
		const childOnClick = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>();

		const { getByRole } = render(
			<Slot onClick={slotOnClick}>
				<button type="button" onClick={childOnClick}>
					Click me
				</button>
			</Slot>,
		);

		const button = getByRole("button", { name: "Click me" });

		await user.click(button);

		// Both handlers run once. A double-fire here would break every `asChild` consumer.
		expect(slotOnClick).toHaveBeenCalledTimes(1);
		expect(childOnClick).toHaveBeenCalledTimes(1);
		expect(slotOnClick).toHaveBeenLastCalledWith(
			expect.objectContaining({ type: "click", target: button }),
		);
		expect(childOnClick).toHaveBeenLastCalledWith(
			expect.objectContaining({ type: "click", target: button }),
		);
	});
});

/**
 * Stands in for react-router's `NavLink`: `className` and `style` may each be a
 * function of the link's active state, which the component (not the `Slot`)
 * resolves. This is the shape that used to silently lose its styling through
 * `asChild` (issue #1374).
 */
type NavLinkishState = { isActive: boolean };

// Shaped like `NavLinkProps`: the three render-prop-capable props replace their
// anchor counterparts, and everything else is forwarded to the anchor as-is.
type NavLinkishProps = Omit<ComponentProps<"a">, "children" | "className" | "style"> & {
	className?: string | ((state: NavLinkishState) => string | undefined);
	isActive?: boolean;
	style?: CSSProperties | ((state: NavLinkishState) => CSSProperties);
	children?: ReactNode | ((state: NavLinkishState) => ReactNode);
};

function NavLinkish({ children, className, isActive = true, style, ...props }: NavLinkishProps) {
	const state: NavLinkishState = { isActive };
	return (
		<a
			href="/endpoints"
			{...props}
			className={typeof className === "function" ? className(state) : className}
			style={typeof style === "function" ? style(state) : style}
		>
			{typeof children === "function" ? children(state) : children}
		</a>
	);
}

// Why class assertions: the resolved className merge is the value under test, so each
// test asserts the tailwind-merge outcome (the class that wins and the classes that stay).
describe("Slot with a child from a server component", () => {
	// Why these shapes: React Flight sends a server-rendered child to a client `Slot` as a
	// lazy node when the child streams in its own row, and in a one-item array when it has a
	// key. `Children.only` rejects both.
	it("merges onto the element inside a lazy node once its row streams in", async () => {
		let resolve: (node: ReactNode) => void = () => {};
		const payload = new Promise<ReactNode>((done) => {
			resolve = done;
		});
		const lazy = { $$typeof: Symbol.for("react.lazy"), _payload: payload, _init: () => null };
		const view = await act(async () =>
			render(
				<Suspense fallback="Loading">
					{/* oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name. */}
					<Slot className="slot-class">{lazy as unknown as ReactNode}</Slot>
				</Suspense>,
			),
		);
		expect(view.container).toHaveTextContent("Loading");
		await act(async () => resolve(<button type="button">Save</button>));
		expect(view.getByRole("button", { name: "Save" })).toHaveClass("slot-class");
	});

	it("merges onto the one child of a keyed fragment, as Flight sends a keyed component's array", () => {
		const { getByRole } = render(
			<Slot className="slot-class">
				<Fragment key="group">
					<button type="button">Save</button>
				</Fragment>
			</Slot>,
		);
		expect(getByRole("button", { name: "Save" })).toHaveClass("slot-class");
	});

	it("merges onto the one element of a keyed fragment that keeps Flight's array", () => {
		const { getByRole } = render(
			<Slot className="slot-class">
				<Fragment key="group">
					{[
						<button key="save" type="button">
							Save
						</button>,
					]}
				</Fragment>
			</Slot>,
		);
		expect(getByRole("button", { name: "Save" })).toHaveClass("slot-class");
	});

	it("renders a keyed fragment around text or false as it is", () => {
		const view = render(
			<>
				<Slot>
					<Fragment key="empty">{false}</Fragment>
				</Slot>
				<Slot>
					<Fragment key="text">Loading</Fragment>
				</Slot>
			</>,
		);
		expect(view.container).toHaveTextContent(/^Loading$/);
	});

	it("renders a keyed fragment around a lazy empty state as it is", () => {
		const payload = Object.assign(Promise.resolve("Loading"), {
			status: "fulfilled",
			value: "Loading",
		});
		const lazy = { $$typeof: Symbol.for("react.lazy"), _payload: payload, _init: () => "Loading" };
		const view = render(
			<Slot>
				{/* oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name. */}
				<Fragment key="group">{lazy as unknown as ReactNode}</Fragment>
			</Slot>,
		);
		expect(view.container).toHaveTextContent(/^Loading$/);
	});

	it("adds a part's content to a keyed fragment around a lazy empty state, as on main", () => {
		const payload = Object.assign(Promise.resolve("Loading"), {
			status: "fulfilled",
			value: "Loading",
		});
		const lazy = { $$typeof: Symbol.for("react.lazy"), _payload: payload, _init: () => "Loading" };
		const view = render(
			<ContentPart render={(inner) => <span data-testid="label">{inner}</span>}>
				{/* oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name. */}
				<Fragment key="group">{lazy as unknown as ReactNode}</Fragment>
			</ContentPart>,
		);
		expect(view.getByTestId("label")).toHaveTextContent("Loading");
	});

	it("remounts the element when the key of its fragment changes", async () => {
		const user = userEvent.setup();
		const field = (record: string) => (
			<Slot>
				<Fragment key={record}>
					<input aria-label="Name" defaultValue={record} />
				</Fragment>
			</Slot>
		);
		const view = render(field("A"));
		await user.type(view.getByRole("textbox"), " unsaved");
		view.rerender(field("B"));
		expect(view.getByRole("textbox")).toHaveValue("B");
	});

	it("remounts the element when its own key changes inside a fixed fragment key", async () => {
		const user = userEvent.setup();
		const field = (record: string) => (
			<Slot>
				<Fragment key="row">
					<input key={record} aria-label="Name" defaultValue={record} />
				</Fragment>
			</Slot>
		);
		const view = render(field("A"));
		await user.type(view.getByRole("textbox"), " unsaved");
		view.rerender(field("B"));
		expect(view.getByRole("textbox")).toHaveValue("B");
	});

	it.each([
		["a key that moves across the fragment boundary", ["a\u0000b", "c"], ["a", "b\u0000c"]],
		["a fragment key that becomes the element's own key", ["row", "key"], [null, "row\u0000key"]],
		["a direct key equal to an encoded fragment path", ["row", "key"], [null, '["row","key"]']],
	] as const)("remounts the element for %s", async (_, before, after) => {
		const user = userEvent.setup();
		const field = ([fragmentKey, ownKey]: readonly [string | null, string]) => {
			const input = <input key={ownKey} aria-label="Name" />;
			return (
				<Slot>{fragmentKey == null ? input : <Fragment key={fragmentKey}>{input}</Fragment>}</Slot>
			);
		};
		const view = render(field(before));
		await user.type(view.getByRole("textbox"), "draft");
		view.rerender(field(after));
		expect(view.getByRole("textbox")).toHaveValue("");
	});

	it("keeps an unchanged host mounted when it arrives in a lazy node on the next render", async () => {
		const user = userEvent.setup();
		const host = (
			<div>
				<input aria-label="Draft" defaultValue="initial" />
			</div>
		);
		const payload = Object.assign(Promise.resolve(host), { status: "fulfilled", value: host });
		const lazy = { $$typeof: Symbol.for("react.lazy"), _payload: payload, _init: () => host };
		const part = (child: ReactNode) => (
			<ContentPart render={(inner) => <span>{inner}</span>}>{child}</ContentPart>
		);
		const view = render(part(host));
		await user.clear(view.getByRole("textbox"));
		await user.type(view.getByRole("textbox"), "draft");
		// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name.
		view.rerender(part(lazy as unknown as ReactNode));
		expect(view.getByRole("textbox")).toHaveValue("draft");
	});

	it("merges onto the element in a keyed fragment around a nested one-item array", () => {
		const { getByRole } = render(
			<Slot className="slot-class">
				<Fragment key="group">
					{[
						[
							<button key="save" type="button">
								Save
							</button>,
						],
					]}
				</Fragment>
			</Slot>,
		);
		expect(getByRole("button", { name: "Save" })).toHaveClass("slot-class");
	});

	it("adds the content of each part in a nested asChild chain onto a keyed child", () => {
		const Inner = ({ children }: { asChild: true; children: ReactNode }) => (
			<Slot>
				{useSlotContent(
					children,
					(inner) => (
						<>
							<span data-testid="inner-icon" />
							{inner}
						</>
					),
					{ enabled: true },
				)}
			</Slot>
		);
		const Outer = ({ children }: { children: ReactNode }) => (
			<Slot>
				{useSlotContent(
					children,
					(inner) => (
						<>
							<span data-testid="outer-icon" />
							{inner}
						</>
					),
					{ enabled: true, followAsChild: true },
				)}
			</Slot>
		);
		const { getByRole } = render(
			<Outer>
				<Inner asChild>
					<Fragment key="plan">
						<a href="#plan">Plan</a>
					</Fragment>
				</Inner>
			</Outer>,
		);
		const link = getByRole("link", { name: "Plan" });
		expect(link.querySelector("[data-testid=inner-icon]")).not.toBeNull();
		expect(link.querySelector("[data-testid=outer-icon]")).not.toBeNull();
	});

	it("merges onto a keyed element in a one-item array", () => {
		const { getByRole } = render(
			<Slot className="slot-class">
				{[
					<button key="save" type="button">
						Save
					</button>,
				]}
			</Slot>,
		);
		expect(getByRole("button", { name: "Save" })).toHaveClass("slot-class");
	});

	it("adds a part's content inside a lazy or keyed child, as Select.Trigger asChild does", () => {
		const element = <button type="button">Plan</button>;
		const payload = Object.assign(Promise.resolve(element), {
			status: "fulfilled",
			value: element,
		});
		const lazy = { $$typeof: Symbol.for("react.lazy"), _payload: payload, _init: () => element };
		const addCaret = (inner: ReactNode) => (
			<>
				{inner}
				<span data-testid="caret" />
			</>
		);
		// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name.
		for (const child of [
			lazy as unknown as ReactNode,
			[
				<button key="plan" type="button">
					Plan
				</button>,
			],
			<Fragment key="plan">
				<button type="button">Plan</button>
			</Fragment>,
		]) {
			const { getByRole, unmount } = render(
				<ContentPart className="slot-class" render={addCaret}>
					{child}
				</ContentPart>,
			);
			const button = getByRole("button", { name: "Plan" });
			expect(button).toHaveClass("slot-class");
			expect(button.querySelector("[data-testid=caret]")).not.toBeNull();
			unmount();
		}
	});

	it("still rejects two children", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<Slot>
					{[
						<button key="a" type="button">
							A
						</button>,
						<button key="b" type="button">
							B
						</button>,
					]}
				</Slot>,
			),
		).toThrow("React.Children.only expected to receive a single React element child.");
		vi.restoreAllMocks();
	});
});

describe("Slot render-prop className and style", () => {
	it("composes a function className, resolved by the child with its own state", () => {
		const { getByRole } = render(
			<Slot className="slot-class">
				<NavLinkish className={({ isActive }) => (isActive ? "is-active" : undefined)}>
					Endpoints
				</NavLinkish>
			</Slot>,
		);

		const link = getByRole("link");
		expect(link).toHaveClass("is-active");
		expect(link).toHaveClass("slot-class");
	});

	it("forwards the arguments the child supplies, untouched", () => {
		const received: NavLinkishState[] = [];

		render(
			<Slot className="slot-class">
				<NavLinkish
					className={(state) => {
						received.push(state);
						return "is-active";
					}}
					isActive={false}
				/>
			</Slot>,
		);

		// Slot invents no arguments of its own: whatever the child passed is what
		// the author's function sees.
		expect(received).toEqual([{ isActive: false }]);
	});

	it("re-resolves on every render, so the child's state can change", () => {
		// The composed value has to stay a function all the way to the child. If it
		// were resolved once at composition time, the class would be frozen at the
		// state of the first render, which defeats the whole point of a render prop.
		const { getByRole, rerender } = render(
			<Slot className="slot-class">
				<NavLinkish
					className={({ isActive }) => (isActive ? "is-active" : "is-inactive")}
					isActive={false}
				>
					Endpoints
				</NavLinkish>
			</Slot>,
		);

		expect(getByRole("link")).toHaveClass("is-inactive");

		rerender(
			<Slot className="slot-class">
				<NavLinkish className={({ isActive }) => (isActive ? "is-active" : "is-inactive")} isActive>
					Endpoints
				</NavLinkish>
			</Slot>,
		);

		expect(getByRole("link")).toHaveClass("slot-class is-active", { exact: true });
	});

	it("keeps child-wins precedence for a function className, merging conflicting Tailwind classes", () => {
		const { getByRole } = render(
			<Slot className="text-red-500 px-4">
				<NavLinkish className={() => "text-blue-500 py-2"}>Endpoints</NavLinkish>
			</Slot>,
		);

		const link = getByRole("link");
		// The child's `text-blue-500` beats the Slot's `text-red-500`, and the Slot's `px-4` survives.
		expect(link).toHaveClass("text-blue-500 px-4 py-2", { exact: true });
	});

	it("composes a function style with the Slot's style, letting the child win per property", () => {
		const { getByRole } = render(
			<Slot style={{ color: "blue", fontWeight: 500 }}>
				<NavLinkish style={({ isActive }) => ({ color: isActive ? "red" : "blue" })}>
					Endpoints
				</NavLinkish>
			</Slot>,
		);

		expect(getByRole("link")).toHaveStyle({ color: "red", fontWeight: "500" });
	});

	it("survives a nested asChild chain, accumulating every ancestor's classes", () => {
		// What a real composition looks like: an outer mantle part composing an
		// inner one (`Sidebar.ItemButton asChild > Tooltip.Trigger asChild > NavLink`).
		const { getByRole } = render(
			<Slot className="outer-class" data-slot="outer">
				<Slot className="inner-class" data-slot="inner">
					<NavLinkish className={({ isActive }) => (isActive ? "is-active" : undefined)}>
						Endpoints
					</NavLinkish>
				</Slot>
			</Slot>,
		);

		const link = getByRole("link");
		expect(link).toHaveClass("outer-class");
		expect(link).toHaveClass("inner-class");
		expect(link).toHaveClass("is-active");
		expect(link).toHaveAttribute("data-slot", "outer inner");
	});

	it("hands a component child no style prop at all when neither side has one, and its own object when only the Slot does", () => {
		// A component child forwards what it is given, so an empty object would
		// travel further down the tree and change a new identity every render.
		const received: Array<CSSProperties | undefined> = [];
		const slotStyle: CSSProperties = { fontWeight: 500 };

		function StyleProbe({ style }: { style?: CSSProperties }) {
			received.push(style);
			return <a href="/endpoints">Endpoints</a>;
		}

		const { rerender } = render(
			<Slot className="slot-class">
				<StyleProbe />
			</Slot>,
		);
		rerender(
			<Slot className="slot-class" style={slotStyle}>
				<StyleProbe />
			</Slot>,
		);

		expect(received[0]).toBeUndefined();
		// Passed through by identity, not copied into a fresh object per render.
		expect(received[1]).toBe(slotStyle);
	});

	it("still merges plain string className and object style", () => {
		const { getByRole } = render(
			<Slot className="slot-class" style={{ fontWeight: 500 }}>
				<NavLinkish className="is-active" style={{ color: "red" }}>
					Endpoints
				</NavLinkish>
			</Slot>,
		);

		const link = getByRole("link");
		expect(link).toHaveClass("slot-class");
		expect(link).toHaveClass("is-active");
		expect(link).toHaveStyle({ color: "red", fontWeight: "500" });
	});

	it("leaves a function children alone", () => {
		// `children` is forwarded as-is: Slot composes className and style only.
		const { getByRole } = render(
			<Slot>
				<NavLinkish>
					{({ isActive }) => (isActive ? "Endpoints (current)" : "Endpoints")}
				</NavLinkish>
			</Slot>,
		);

		expect(getByRole("link")).toHaveTextContent("Endpoints (current)");
	});

	it("composes the Slot's ref with the child's own ref", () => {
		const slotRef = createRef<HTMLAnchorElement>();
		const childRef = createRef<HTMLAnchorElement>();

		const { getByRole } = render(
			<Slot className="slot-class" ref={slotRef}>
				<a href="/endpoints" ref={childRef}>
					Endpoints
				</a>
			</Slot>,
		);

		const link = getByRole("link");
		expect(slotRef.current).toBe(link);
		expect(childRef.current).toBe(link);
	});

	it("keeps one composed ref across a re-render, so neither callback ref runs again", () => {
		const slotRef = vi.fn<(node: HTMLAnchorElement | null) => void>();
		const childRef = vi.fn<(node: HTMLAnchorElement | null) => void>();
		// Why a factory: each render needs a fresh element with the same refs.
		const renderTree = () => (
			<Slot ref={slotRef}>
				<a href="/endpoints" ref={childRef}>
					Endpoints
				</a>
			</Slot>
		);
		const { rerender, getByRole } = render(renderTree());
		rerender(renderTree());

		expect(slotRef).toHaveBeenCalledTimes(1);
		expect(slotRef).toHaveBeenLastCalledWith(getByRole("link"));
		expect(childRef).toHaveBeenCalledTimes(1);
	});

	it("runs the child's handler before the Slot's", async () => {
		const user = userEvent.setup();
		const calls: string[] = [];
		const { getByRole } = render(
			<Slot onClick={() => calls.push("slot")}>
				<button type="button" onClick={() => calls.push("child")}>
					Save
				</button>
			</Slot>,
		);
		await user.click(getByRole("button", { name: "Save" }));
		expect(calls).toEqual(["child", "slot"]);
	});

	it("joins the child's and the Slot's aria-describedby ids without duplicates", () => {
		const { getByRole } = render(
			<Slot aria-describedby="help shared">
				<input aria-label="Name" aria-describedby="shared error" />
			</Slot>,
		);
		expect(getByRole("textbox", { name: "Name" })).toHaveAttribute(
			"aria-describedby",
			"shared error help",
		);
	});

	it("runs the cleanup a child ref callback returns, and clears the Slot's ref, on unmount", () => {
		const slotRef = createRef<HTMLAnchorElement>();
		const cleanup = vi.fn<() => void>();
		const { getByRole, unmount } = render(
			<Slot ref={slotRef}>
				<a href="/endpoints" ref={() => cleanup}>
					Endpoints
				</a>
			</Slot>,
		);
		expect(slotRef.current).toBe(getByRole("link"));
		unmount();
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(slotRef.current).toBeNull();
	});

	it("lets a child's own prop win over the Slot's, even when the child sets it to undefined", () => {
		// Why: Button sets `tabIndex={-1}` on a disabled `asChild` child and relies on this order.
		const { getByRole } = render(
			<Slot tabIndex={0} title="slot title">
				<a href="/docs" tabIndex={-1} title={undefined}>
					Docs
				</a>
			</Slot>,
		);
		const link = getByRole("link", { name: "Docs" });
		expect(link).toHaveAttribute("tabindex", "-1");
		expect(link).not.toHaveAttribute("title");
	});
});
