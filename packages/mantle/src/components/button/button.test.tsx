import { CaretDownIcon } from "@ngrok/mantle-icons/CaretDown";
import { PlusIcon } from "@ngrok/mantle-icons/Plus";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { act, Fragment, useState } from "react";
import type { ComponentProps, MouseEvent as ReactMouseEvent, ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { streamed } from "../../test-utils/streamed.js";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { Button } from "./button.js";

describe("Button", () => {
	test("renders a button, without `asChild`", () => {
		render(
			<Button appearance="outlined" intent="accent" type="button">
				click me
			</Button>,
		);
		expect(screen.getByRole("button")).toHaveTextContent("click me");
	});

	test("renders a button, with `asChild`", () => {
		render(
			<Button appearance="outlined" intent="accent" asChild type="button">
				{/* oxlint-disable-next-line button-has-type -- Why: the test checks that `type` on Button reaches the slotted child. */}
				<button>click me</button>
			</Button>,
		);
		expect(screen.getByRole("button")).toHaveTextContent("click me");
	});

	test("renders an anchor with `asChild`, doesn't pass `type` to anchor", () => {
		render(
			<Button appearance="outlined" intent="accent" type="button" asChild>
				<a href="#yolo">click me</a>
			</Button>,
		);
		expect(screen.getByRole("link")).toHaveTextContent("click me");

		// The `type` attribute must never reach the anchor element.
		expect(screen.getByRole("link")).not.toHaveAttribute("type");
	});

	// Red if `asChild` wraps a router link's render function in the label span: the link then renders no text.
	test("asChild keeps a router link's render-function children callable", () => {
		const NavLink = ({
			children,
			...props
		}: Omit<ComponentProps<"a">, "children"> & {
			children: (state: { isActive: boolean }) => ReactNode;
		}) => (
			<a href="#reports" {...props}>
				{children({ isActive: true })}
			</a>
		);
		render(
			<Button appearance="link" intent="neutral" asChild>
				<NavLink>{({ isActive }) => (isActive ? "Reports (current)" : "Reports")}</NavLink>
			</Button>,
		);

		expect(screen.getByRole("link")).toHaveTextContent("Reports (current)");
	});

	describe("intent", () => {
		test.each([
			["accent", "text-accent-600"],
			["danger", "text-danger-600"],
			["neutral", "text-strong"],
		] as const)(`renders intent="%s" with data-intent and tone class %s`, (intent, toneClass) => {
			render(
				<Button appearance="outlined" intent={intent}>
					click me
				</Button>,
			);
			const button = screen.getByRole("button");
			expect(button).toHaveAttribute("data-intent", intent);
			// Why the class assertion: `data-intent` echoes the prop. The tone class is the only
			// observable of the tone that `intent` and `appearance` select together.
			expect(button).toHaveClass(toneClass);
		});

		test(`renders filled danger with the danger fill`, () => {
			render(
				<Button appearance="filled" intent="danger">
					delete
				</Button>,
			);
			// Why the class assertion: the filled+danger compound variant emits no data attribute,
			// so the fill class is its only observable.
			expect(screen.getByRole("button")).toHaveClass("bg-filled-danger");
		});

		test("forwards data-intent to an `asChild` anchor", () => {
			render(
				<Button appearance="outlined" intent="danger" asChild>
					<a href="#yolo">click me</a>
				</Button>,
			);
			expect(screen.getByRole("link")).toHaveAttribute("data-intent", "danger");
		});
	});

	describe("size", () => {
		test(`defaults to size="md" when \`size\` is omitted`, () => {
			render(
				<Button appearance="outlined" intent="accent">
					click me
				</Button>,
			);
			expect(screen.getByRole("button")).toHaveAttribute("data-size", "md");
		});

		test.each([
			["xs", "h-6", "px-2"],
			["sm", "h-7", "px-2.5"],
			["md", "h-9", "px-3"],
			["lg", "h-10", "px-3.5"],
			["xl", "h-12", "px-4"],
		] as const)(
			`renders size="%s" with box height %s and padding %s`,
			(size, heightClass, paddingClass) => {
				render(
					<Button appearance="outlined" intent="accent" size={size}>
						click me
					</Button>,
				);
				const button = screen.getByRole("button");
				expect(button).toHaveAttribute("data-size", size);
				// Why the class assertion: `data-size` echoes the prop. The box classes are the only
				// observable of the compound variant each size selects.
				expect(button).toHaveClass(heightClass, paddingClass);
			},
		);

		test.each(["filled", "ghost", "outlined"] as const)(
			`sizes appearance="%s" buttons and stamps data-appearance`,
			(appearance) => {
				render(
					<Button appearance={appearance} intent="accent" size="xs">
						click me
					</Button>,
				);
				const button = screen.getByRole("button");
				expect(button).toHaveAttribute("data-appearance", appearance);
				expect(button).toHaveAttribute("data-size", "xs");
				// Why the class assertion: the compound variant lists each appearance by name. The
				// box class is the only observable of that membership.
				expect(button).toHaveClass("h-6");
			},
		);

		test(`omits data-size when appearance="link"`, () => {
			render(
				<Button appearance="link" intent="accent" size="xl">
					click me
				</Button>,
			);
			const button = screen.getByRole("button");
			expect(button).toHaveAttribute("data-appearance", "link");
			expect(button).not.toHaveAttribute("data-size");
		});

		test("reduces the icon-side padding for the size when an icon is present", () => {
			render(
				<Button appearance="outlined" intent="accent" size="sm" icon={<svg aria-hidden />}>
					click me
				</Button>,
			);
			// Why the class assertion: the icon padding lookup emits no data attribute, so the
			// class is its only observable.
			expect(screen.getByRole("button")).toHaveClass("ps-2");
		});

		test(`uses the md icon padding when \`size\` is omitted`, () => {
			render(
				<Button appearance="outlined" intent="accent" icon={<svg aria-hidden />}>
					click me
				</Button>,
			);
			// Why the class assertion: the icon padding lookup emits no data attribute, so the
			// class is its only observable.
			expect(screen.getByRole("button")).toHaveClass("ps-2.5");
		});

		test(`applies the end-side icon padding for the size when iconPlacement="end"`, () => {
			render(
				<Button
					appearance="outlined"
					intent="accent"
					size="xl"
					icon={<svg aria-hidden />}
					iconPlacement="end"
				>
					click me
				</Button>,
			);
			// Why the class assertion: the end-side icon padding lookup emits no data attribute,
			// so the class is its only observable.
			expect(screen.getByRole("button")).toHaveClass("pe-3.5");
		});

		test(`applies no icon padding when appearance="link"`, () => {
			render(
				<Button appearance="link" intent="accent" icon={<svg aria-hidden data-testid="icon" />}>
					click me
				</Button>,
			);
			const button = screen.getByRole("button");
			// Why the class assertion: the link appearance has no box, so the icon padding
			// lookup skips it, and the class is that lookup's only observable. Every
			// padding-start and padding-end utility is checked, not one class name.
			expect(Array.from(button.classList).filter((name) => /^p[se]-/.test(name))).toEqual([]);
			expect(button).toContainElement(screen.getByTestId("icon"));
		});

		test("a consumer className height override still beats the size classes", () => {
			render(
				<Button appearance="outlined" intent="accent" className="h-14">
					click me
				</Button>,
			);
			const button = screen.getByRole("button");
			// Why the class assertion: the tailwind-merge override contract, where the consumer's
			// `className` height replaces the size default.
			expect(Array.from(button.classList).filter((name) => name.startsWith("h-"))).toEqual([
				"h-14",
			]);
		});

		test("forwards data-slot, data-size, and data-appearance to an `asChild` anchor", () => {
			render(
				<Button appearance="outlined" intent="accent" asChild size="lg">
					<a href="#yolo">click me</a>
				</Button>,
			);
			const link = screen.getByRole("link", { name: "click me" });
			expect(link).toHaveAttribute("data-slot", "button");
			expect(link).toHaveAttribute("data-size", "lg");
			expect(link).toHaveAttribute("data-appearance", "outlined");
			expect(link).toHaveAttribute("href", "#yolo");
		});
	});

	describe("icon", () => {
		test("renders the icon through Icon, first in the DOM, ahead of the label", () => {
			render(
				<Button appearance="outlined" intent="accent" icon={<svg data-testid="icon" />}>
					click me
				</Button>,
			);
			const button = screen.getByRole("button");
			const icon = screen.getByTestId("icon");
			expect(button.firstChild).toContainElement(icon);
			expect(icon).toHaveAttribute("data-slot", "icon svg-only");
			expect(icon.parentElement).not.toHaveAttribute("aria-hidden");
			expect(button).toHaveTextContent("click me");
		});

		test(`iconPlacement="end" keeps the icon first in the DOM and paints it last`, () => {
			render(
				<Button
					appearance="outlined"
					intent="accent"
					icon={<svg data-testid="icon" />}
					iconPlacement="end"
				>
					click me
				</Button>,
			);
			const iconSlot = screen.getByRole("button").firstChild;
			// The icon stays first in the DOM, so assistive technology reads it first.
			expect(iconSlot).toContainElement(screen.getByTestId("icon"));
			// Why the class assertion: `iconPlacement` emits no data attribute, so `order-last`
			// is the only observable of the end placement.
			expect(iconSlot).toHaveClass("order-last");
		});

		test("injects the icon into an `asChild` child ahead of its own children", () => {
			render(
				<Button appearance="outlined" intent="accent" asChild icon={<svg data-testid="icon" />}>
					<a href="#yolo">click me</a>
				</Button>,
			);
			const link = screen.getByRole("link", { name: "click me" });
			expect(link.firstChild).toContainElement(screen.getByTestId("icon"));
			expect(link).toHaveTextContent("click me");
		});
	});

	describe("type", () => {
		test(`defaults to type="button" when \`type\` is omitted`, () => {
			render(
				<Button appearance="outlined" intent="accent">
					click me
				</Button>,
			);
			expect(screen.getByRole("button")).toHaveAttribute("type", "button");
		});

		test(`renders an explicit type="submit"`, () => {
			render(
				<Button appearance="outlined" intent="accent" type="submit">
					submit
				</Button>,
			);
			expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
		});
	});

	test("when isLoading={false}, allows click and submit events to propagate", async () => {
		const Subject = () => {
			const [submitState, setSubmitState] = useState<"submitting" | "idle">("idle");
			const [clickState, setClickState] = useState<"clicked" | "idle">("idle");

			return (
				<div>
					<form
						onSubmit={(event) => {
							event.preventDefault();
							setSubmitState("submitting");
						}}
					>
						<Button
							appearance="outlined"
							intent="accent"
							isLoading={false}
							type="submit"
							onClick={() => {
								setClickState("clicked");
							}}
						>
							submit
						</Button>
					</form>
					<span data-testid="submit-state">{submitState}</span>
					<span data-testid="click-state">{clickState}</span>
				</div>
			);
		};

		render(<Subject />);
		await act(() => userEvent.click(screen.getByRole("button")));
		expect(screen.getByTestId("submit-state")).toHaveTextContent("submitting");
		expect(screen.getByTestId("click-state")).toHaveTextContent("clicked");
	});

	describe("disabled", () => {
		test("disabled={false} keeps a loading button enabled and focusable", () => {
			render(
				<Button appearance="filled" intent="neutral" disabled={false} isLoading>
					Save
				</Button>,
			);
			const button = screen.getByRole("button", { name: "Save" });
			expect(button).not.toBeDisabled();
			expect(button).toHaveAttribute("aria-disabled", "false");
			expect(button).toHaveAttribute("data-loading", "");
		});

		test("isLoading sets the native disabled attribute and aria-disabled", () => {
			render(
				<Button appearance="filled" intent="neutral" isLoading>
					Save
				</Button>,
			);
			const button = screen.getByRole("button", { name: "Save" });
			expect(button).toBeDisabled();
			expect(button).toHaveAttribute("aria-disabled", "true");
			expect(button).toHaveAttribute("aria-disabled", "true");
		});

		test("aria-disabled={false} cannot re-enable a disabled button", () => {
			render(
				<Button appearance="filled" intent="neutral" disabled aria-disabled={false}>
					Save
				</Button>,
			);
			const button = screen.getByRole("button", { name: "Save" });
			expect(button).toBeDisabled();
			expect(button).toHaveAttribute("aria-disabled", "true");
		});

		test("an enabled button carries no disabled attribute", () => {
			render(
				<Button appearance="filled" intent="neutral">
					Save
				</Button>,
			);
			const button = screen.getByRole("button", { name: "Save" });
			expect(button).toBeEnabled();
			expect(button).toHaveAttribute("aria-disabled", "false");
		});

		test.each([
			["aria-disabled", { "aria-disabled": true }],
			[`aria-disabled="true"`, { "aria-disabled": "true" }],
		] as const)(
			"`%s` alone disables the button natively and suppresses clicks",
			async (_name, disablingProps) => {
				const user = userEvent.setup();
				const handleClick = vi.fn<() => void>();
				render(
					<Button appearance="filled" intent="neutral" onClick={handleClick} {...disablingProps}>
						Save
					</Button>,
				);
				const button = screen.getByRole("button", { name: "Save" });
				// The ARIA state alone would leave the button clickable, so it resolves to the
				// native attribute as well.
				expect(button).toBeDisabled();
				expect(button).toHaveAttribute("aria-disabled", "true");
				expect(button).toHaveAttribute("aria-disabled", "true");

				await user.click(button);
				expect(handleClick).toHaveBeenCalledTimes(0);
			},
		);

		test("data-loading is present while loading and absent once idle", () => {
			const { rerender } = render(
				<Button appearance="filled" intent="neutral" isLoading>
					Save
				</Button>,
			);
			const button = screen.getByRole("button", { name: "Save" });
			expect(button).toHaveAttribute("data-loading", "");

			rerender(
				<Button appearance="filled" intent="neutral">
					Save
				</Button>,
			);
			expect(button).not.toHaveAttribute("data-loading");
		});

		test("a disabled asChild anchor is inert: aria-disabled, out of the tab order, click cancelled", async () => {
			const user = userEvent.setup();
			const handleClick = vi.fn<() => void>();
			render(
				<Button appearance="filled" intent="neutral" asChild disabled>
					<a href="#yolo" onClick={handleClick}>
						Open
					</a>
				</Button>,
			);
			const link = screen.getByRole("link", { name: "Open" });
			// The native attribute is inert on an anchor, so it must not leak.
			expect(link).not.toHaveAttribute("disabled");
			expect(link).toHaveAttribute("aria-disabled", "true");
			expect(link).toHaveAttribute("tabindex", "-1");

			await user.click(link);
			expect(handleClick).toHaveBeenCalledTimes(0);
			expect(window.location.hash).toBe("");
		});

		test("a disabled asChild anchor drops its own onClickCapture, which `Slot` would run first", async () => {
			const user = userEvent.setup();
			const handleClickCapture = vi.fn<() => void>();
			render(
				<Button appearance="filled" intent="neutral" asChild disabled>
					<a href="#yolo" onClickCapture={handleClickCapture}>
						Open
					</a>
				</Button>,
			);

			await user.click(screen.getByRole("link", { name: "Open" }));

			expect(handleClickCapture).toHaveBeenCalledTimes(0);
			expect(window.location.hash).toBe("");
		});

		test("a disabled asChild anchor does not run the part's own onClickCapture", async () => {
			const user = userEvent.setup();
			const handleClickCapture = vi.fn<() => void>();
			render(
				<Button
					appearance="filled"
					intent="neutral"
					asChild
					disabled
					onClickCapture={handleClickCapture}
				>
					<a href="#yolo">Open</a>
				</Button>,
			);

			await user.click(screen.getByRole("link", { name: "Open" }));

			expect(handleClickCapture).toHaveBeenCalledTimes(0);
		});

		test("a disabled asChild anchor replaces its own aria-disabled false", () => {
			render(
				<Button appearance="filled" intent="neutral" asChild disabled>
					<a href="#yolo" aria-disabled="false">
						Open
					</a>
				</Button>,
			);

			expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("aria-disabled", "true");
		});

		test("a disabled asChild anchor in a keyed fragment, as Flight sends it, is inert too", async () => {
			const user = userEvent.setup();
			const handleClickCapture = vi.fn<() => void>();
			render(
				<Button appearance="filled" intent="neutral" asChild disabled>
					<Fragment key="plan">
						<a href="#plan" tabIndex={0} onClickCapture={handleClickCapture}>
							Plan
						</a>
					</Fragment>
				</Button>,
			);

			const link = screen.getByRole("link", { name: "Plan" });
			expect(link).toHaveAttribute("tabindex", "-1");
			await user.click(link);
			expect(handleClickCapture).toHaveBeenCalledTimes(0);
			expect(window.location.hash).toBe("");
		});

		test("a loading asChild anchor is inert: aria-disabled, out of the tab order, click cancelled", async () => {
			const user = userEvent.setup();
			const handleClick = vi.fn<() => void>();
			render(
				<Button appearance="filled" intent="neutral" asChild isLoading>
					<a href="#yolo" onClick={handleClick}>
						Open
					</a>
				</Button>,
			);
			const link = screen.getByRole("link", { name: "Open" });
			expect(link).toHaveAttribute("aria-disabled", "true");
			expect(link).toHaveAttribute("aria-disabled", "true");
			expect(link).toHaveAttribute("data-loading", "");
			expect(link).toHaveAttribute("tabindex", "-1");

			await user.click(link);
			expect(handleClick).toHaveBeenCalledTimes(0);
			expect(window.location.hash).toBe("");
		});

		test("an enabled asChild anchor keeps its tab stop and runs its own click handlers", async () => {
			const user = userEvent.setup();
			const handleClick = vi.fn<(event: ReactMouseEvent<HTMLAnchorElement>) => void>((event) => {
				event.preventDefault();
			});
			const handleClickCapture = vi.fn<() => void>();
			render(
				<Button appearance="filled" intent="neutral" asChild>
					<a href="#yolo" onClick={handleClick} onClickCapture={handleClickCapture}>
						Open
					</a>
				</Button>,
			);
			const link = screen.getByRole("link", { name: "Open" });
			expect(link).not.toHaveAttribute("disabled");
			expect(link).toHaveAttribute("aria-disabled", "false");
			expect(link).not.toHaveAttribute("tabindex");

			await user.click(link);
			expect(handleClick).toHaveBeenCalledTimes(1);
			expect(handleClickCapture).toHaveBeenCalledTimes(1);
		});

		test("the loading spinner is hidden from assistive technology", () => {
			render(
				<Button appearance="filled" intent="neutral" asChild isLoading>
					<a href="#yolo">Open</a>
				</Button>,
			);
			const spinner = screen.getByRole("link").querySelector("svg");
			expect(spinner).toHaveAttribute("aria-hidden", "true");
		});
	});

	test(`when isLoading={true}, doesn't allow click or submit events to propagate`, async () => {
		const Subject = () => {
			const [submitState, setSubmitState] = useState<"submitting" | "idle">("idle");
			const [clickState, setClickState] = useState<"clicked" | "idle">("idle");

			return (
				<div>
					<form
						onSubmit={(event) => {
							event.preventDefault();
							setSubmitState("submitting");
						}}
					>
						<Button
							appearance="outlined"
							intent="accent"
							isLoading
							type="submit"
							onClick={() => {
								setClickState("clicked");
							}}
						>
							submit
						</Button>
					</form>
					<span data-testid="submit-state">{submitState}</span>
					<span data-testid="click-state">{clickState}</span>
				</div>
			);
		};

		render(<Subject />);
		await act(() => userEvent.click(screen.getByRole("button")));
		expect(screen.getByRole("button")).toHaveAttribute("data-loading", "");
		expect(screen.getByTestId("submit-state")).toHaveTextContent("idle");
		expect(screen.getByTestId("click-state")).toHaveTextContent("idle");
	});

	test("isLoading swaps the consumer's icon for a spinner, and back once idle", () => {
		const { rerender } = render(
			<Button appearance="outlined" intent="accent" icon={<svg data-testid="icon" />} isLoading>
				submit
			</Button>,
		);
		const button = screen.getByRole("button");
		const icon = screen.getByTestId("icon");
		expect(button).toHaveAttribute("data-loading", "");
		// The consumer's icon stays mounted for the transition, hidden behind the spinner.
		expect(icon.parentElement).toHaveAttribute("aria-hidden", "true");
		expect(icon.parentElement).toHaveAttribute("aria-hidden", "true");
		const spinner = button.querySelector("[data-slot=icon-swap-item]:not([aria-hidden]) > svg");
		expect(spinner).toBeInTheDocument();
		expect(spinner).not.toBe(icon);
		expect(button).toHaveTextContent("submit");

		rerender(
			<Button appearance="outlined" intent="accent" icon={<svg data-testid="icon" />}>
				submit
			</Button>,
		);
		expect(button).not.toHaveAttribute("data-loading");
		// The same nodes swap state, so a CSS transition can carry the swap.
		expect(screen.getByTestId("icon")).toBe(icon);
		expect(icon.parentElement).not.toHaveAttribute("aria-hidden");
		expect(spinner?.parentElement).toHaveAttribute("aria-hidden", "true");
	});

	test("isLoading with `asChild` swaps the consumer's icon for a spinner in the child", () => {
		render(
			<Button
				appearance="outlined"
				intent="accent"
				asChild
				isLoading
				icon={<svg data-testid="icon" />}
			>
				<a href="#yolo">continue</a>
			</Button>,
		);
		const link = screen.getByRole("link");
		expect(link).toHaveAttribute("data-loading", "");
		expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
		const spinner = link.querySelector("[data-slot=icon-swap-item]:not([aria-hidden]) > svg");
		expect(spinner).toBeInTheDocument();
		expect(spinner).not.toBe(screen.getByTestId("icon"));
		expect(link).toHaveTextContent("continue");
	});

	describe("on a browser-translated page", () => {
		test("Button asChild keeps a translated inline label array that drops an item", () => {
			const Link = ({ children }: { children: ReactNode }) => (
				<Button asChild appearance="link" intent="neutral">
					<a href="/docs">{children}</a>
				</Button>
			);
			const { rerender } = render(<Link>{["Docs", <small key="badge">New</small>]}</Link>);
			const link = screen.getByRole("link");
			translateTextNodes(document.body);

			rerender(<Link>{["Docs"]}</Link>);

			expect(screen.getByRole("link")).toBe(link);
			expect(link).toHaveTextContent("[Docs-es]");
		});

		test("Button asChild survives a refresh that sends its translated streamed label inline", () => {
			const Link = ({ host }: { host: ReactNode }) => (
				<Button asChild appearance="link" intent="neutral">
					{host}
				</Button>
			);
			const { rerender } = render(<Link host={streamed(<a href="/docs">{streamed("Docs")}</a>)} />);
			translateTextNodes(document.body);

			rerender(<Link host={<a href="/docs">Docs</a>} />);

			expect(screen.getByRole("link")).toHaveTextContent("Docs");
		});

		test("keeps rendering when `isLoading` turns on", () => {
			const { rerender } = render(
				<Button appearance="filled" intent="neutral">
					Save changes
				</Button>,
			);
			translateTextNodes(screen.getByRole("button"));

			rerender(
				<Button appearance="filled" intent="neutral" isLoading>
					Save changes
				</Button>,
			);

			const button = screen.getByRole("button");
			expect(button).toHaveAttribute("data-loading", "");
			// The label span takes the spinner's `insertBefore`, so the translated
			// text node stays where the translation engine put it.
			expect(button).toHaveTextContent("[Save changes-es]");
			expect(button.querySelector("svg")).toBeInTheDocument();
		});

		test("keeps rendering when an `icon` appears", () => {
			const { rerender } = render(
				<Button appearance="outlined" intent="neutral">
					Deploy
				</Button>,
			);
			translateTextNodes(screen.getByRole("button"));

			rerender(
				<Button appearance="outlined" intent="neutral" icon={<PlusIcon />}>
					Deploy
				</Button>,
			);

			const button = screen.getByRole("button");
			expect(button).toHaveTextContent("[Deploy-es]");
			expect(button.querySelector("svg")).toBeInTheDocument();
		});

		test(`keeps rendering when \`isLoading\` turns on with iconPlacement="end"`, () => {
			const { rerender } = render(
				<Button appearance="outlined" intent="neutral" iconPlacement="end">
					Continue
				</Button>,
			);
			translateTextNodes(screen.getByRole("button"));

			rerender(
				<Button appearance="outlined" intent="neutral" iconPlacement="end" isLoading>
					Continue
				</Button>,
			);

			const button = screen.getByRole("button");
			expect(button).toHaveAttribute("data-loading", "");
			expect(button).toHaveTextContent("[Continue-es]");
		});

		test("keeps rendering when `isLoading` turns on with `asChild`", () => {
			const { rerender } = render(
				<Button appearance="filled" intent="neutral" asChild>
					<a href="#yolo">Save changes</a>
				</Button>,
			);
			translateTextNodes(screen.getByRole("link"));

			rerender(
				<Button appearance="filled" intent="neutral" asChild isLoading>
					<a href="#yolo">Save changes</a>
				</Button>,
			);

			const link = screen.getByRole("link");
			expect(link).toHaveAttribute("data-loading", "");
			expect(link).toHaveTextContent("[Save changes-es]");
		});

		test("keeps rendering when the button carries a second icon as a child", () => {
			const { rerender } = render(
				<Button appearance="outlined" intent="neutral" icon={<PlusIcon />}>
					Create endpoint
					<CaretDownIcon data-testid="trailing" />
				</Button>,
			);
			translateTextNodes(screen.getByRole("button"));

			// The spinner replaces the `icon` slot, which is the label span's sibling,
			// so the swap never aims an insert at a child of the label.
			rerender(
				<Button appearance="outlined" intent="neutral" icon={<PlusIcon />} isLoading>
					Create endpoint
					<CaretDownIcon data-testid="trailing" />
				</Button>,
			);

			const button = screen.getByRole("button");
			expect(button).toHaveTextContent("[Create endpoint-es]");
			expect(screen.getByTestId("trailing")).toBeInTheDocument();
		});

		test("the label span does not protect a child element that mounts before bare text", () => {
			const subject = (showLeading: boolean) => (
				<Button appearance="outlined" intent="neutral">
					{showLeading && <CaretDownIcon />}
					{/* oxlint-disable-next-line ngrok/jsx-no-conditional-before-text -- the test asserts the crash this rule reports */}
					Create endpoint
				</Button>
			);
			const { rerender } = render(subject(false));
			translateTextNodes(screen.getByRole("button"));

			// The boundary of the guard, pinned on purpose: the span protects the
			// `icon` slot's insert, because that insert names the span. It cannot
			// protect an insert a call site aims *inside* the span. React inserts the
			// icon before the reparented text node, and the DOM throws.
			expect(() => {
				rerender(subject(true));
			}).toThrow(/not a child of this node/);
		});
	});

	test(`stamps data-slot="button" on the button and wraps children in a span carrying data-slot="button-label"`, () => {
		render(
			<Button appearance="filled" intent="neutral">
				Save changes
			</Button>,
		);

		const button = screen.getByRole("button");
		expect(button).toHaveAttribute("data-slot", "button");
		const label = button.querySelector("[data-slot='button-label']");
		// Why tagName: the JSDoc documents the label slot as a <span>, so the element is API.
		expect(label?.tagName).toBe("SPAN");
		expect(label).toHaveTextContent("Save changes");
	});
});

/**
 * Type-level contracts, owned by `pnpm typecheck` rather than by a `test()`: a
 * `@ts-expect-error` that compiles is the assertion, and a runtime `expect` beside
 * it reads as coverage the vitest run does not have.
 *
 * `appearance` and `intent` are both required, so no call site inherits a weight
 * or a tone it did not state.
 */
export function typeLevelContracts() {
	return (
		<>
			{/* @ts-expect-error -- appearance is required on Button */}
			<Button intent="accent">click me</Button>
			{/* @ts-expect-error -- intent is required on Button */}
			<Button appearance="outlined">click me</Button>
		</>
	);
}
