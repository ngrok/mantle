import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { Profiler, useLayoutEffect, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { isItemOpen, nextOpenValues, toOpenValues } from "./accordion-state.js";
import * as Accordion from "./accordion-parts.js";

describe("isItemOpen", () => {
	test("returns true when the value is in the open set", () => {
		expect(isItemOpen(["a", "c"], "a")).toBe(true);
		expect(isItemOpen(["a", "c"], "c")).toBe(true);
	});

	test("returns false when the value is not in the open set", () => {
		expect(isItemOpen(["a", "c"], "b")).toBe(false);
	});
});

describe("toOpenValues", () => {
	test("treats nullish and empty single values as nothing open", () => {
		expect(toOpenValues(undefined)).toEqual([]);
		expect(toOpenValues("")).toEqual([]);
	});

	test("wraps a non-empty single value", () => {
		expect(toOpenValues("a")).toEqual(["a"]);
	});

	test("passes an array value through by reference", () => {
		const values = ["a", "b"];
		expect(toOpenValues(values)).toBe(values);
	});
});

describe("nextOpenValues", () => {
	describe("single", () => {
		test("opening a different item replaces the open one", () => {
			expect(nextOpenValues({ openValues: ["a"], value: "b", open: true, type: "single" })).toEqual(
				["b"],
			);
		});

		test("opening an item that is open beside another keeps only it", () => {
			expect(
				nextOpenValues({ openValues: ["a", "b"], value: "a", open: true, type: "single" }),
			).toEqual(["a"]);
		});

		test("opening the already-open item is a no-op (same reference)", () => {
			const open = ["a"];
			expect(nextOpenValues({ openValues: open, value: "a", open: true, type: "single" })).toBe(
				open,
			);
		});
	});

	describe("multiple", () => {
		test("opening adds the item", () => {
			expect(
				nextOpenValues({ openValues: ["a"], value: "b", open: true, type: "multiple" }),
			).toEqual(["a", "b"]);
		});

		test("opening an already-open item is a no-op (same reference)", () => {
			const open = ["a", "b"];
			expect(nextOpenValues({ openValues: open, value: "a", open: true, type: "multiple" })).toBe(
				open,
			);
		});

		test("closing removes only that item", () => {
			expect(
				nextOpenValues({ openValues: ["a", "b"], value: "a", open: false, type: "multiple" }),
			).toEqual(["b"]);
		});

		test("closing an item that is not open is a no-op (same reference)", () => {
			const open = ["a", "b"];
			expect(nextOpenValues({ openValues: open, value: "c", open: false, type: "multiple" })).toBe(
				open,
			);
		});
	});
});

describe("Accordion", () => {
	const sections = (
		<>
			<Accordion.Item value="a">
				<Accordion.Trigger>
					Trigger A
					<Accordion.TriggerIcon />
				</Accordion.Trigger>
				<Accordion.Content>
					<Accordion.Body>Body of section A</Accordion.Body>
				</Accordion.Content>
			</Accordion.Item>
			<Accordion.Item value="b">
				<Accordion.Trigger>
					Trigger B
					<Accordion.TriggerIcon />
				</Accordion.Trigger>
				<Accordion.Content>
					<Accordion.Body>Body of section B</Accordion.Body>
				</Accordion.Content>
			</Accordion.Item>
		</>
	);

	const renderExample = (defaultValue: string) =>
		render(
			<Accordion.Root type="single" defaultValue={defaultValue}>
				{sections}
			</Accordion.Root>,
		);

	test("renders each item as a role=group with a <button> trigger (native <details>/<summary> a11y)", () => {
		renderExample("a");
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });
		expect(triggerA.closest('[data-slot="accordion-item"]')).toHaveAttribute("role", "group");
	});

	test("trigger reflects open state via aria-expanded", () => {
		renderExample("a");
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });
		const triggerB = screen.getByRole("button", { name: /Trigger B/ });

		// `aria-expanded` is also the styling hook: it rotates `Accordion.TriggerIcon`
		// via `group-aria-expanded:rotate-180`.
		expect(triggerA).toHaveAttribute("aria-expanded", "true");
		expect(triggerB).toHaveAttribute("aria-expanded", "false");
	});

	test('type="single" emits the newly open value, then "" when it collapses', async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: string) => void>();

		const Controlled = () => {
			const [value, setValue] = useState("");
			return (
				<Accordion.Root
					type="single"
					value={value}
					onValueChange={(next) => {
						onValueChange(next);
						setValue(next);
					}}
				>
					<Accordion.Item value="a">
						<Accordion.Trigger>Trigger A</Accordion.Trigger>
						<Accordion.Content>
							<Accordion.Body>Body of section A</Accordion.Body>
						</Accordion.Content>
					</Accordion.Item>
					<Accordion.Item value="b">
						<Accordion.Trigger>Trigger B</Accordion.Trigger>
						<Accordion.Content>
							<Accordion.Body>Body of section B</Accordion.Body>
						</Accordion.Content>
					</Accordion.Item>
				</Accordion.Root>
			);
		};

		render(<Controlled />);

		await user.click(screen.getByRole("button", { name: "Trigger B" }));

		// Single mode's callback receives a bare string, not an array. A consumer
		// holding `useState("")` depends on it.
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith("b");
		expect(screen.getByRole("button", { name: "Trigger B" })).toHaveAttribute(
			"aria-expanded",
			"true",
		);

		await user.click(screen.getByRole("button", { name: "Trigger B" }));

		// Collapsing emits `""` rather than `undefined`: `undefined` would flip the
		// root to uncontrolled and silently stop honoring the consumer's state.
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(screen.getByRole("button", { name: "Trigger B" })).toHaveAttribute(
			"aria-expanded",
			"false",
		);
	});

	test("keeps collapsed content in the DOM so find-in-page can reveal it", () => {
		renderExample("a");
		// Section B is collapsed. This is asserted here so the presence check below can't pass
		// for the trivial reason that the section is open.
		expect(screen.getByRole("button", { name: /Trigger B/ })).toHaveAttribute(
			"aria-expanded",
			"false",
		);
		const collapsedBody = screen.getByText("Body of section B");
		expect(collapsedBody.closest('[data-slot="accordion-content"]')).not.toHaveAttribute(
			"data-open",
		);
		// Its body text still exists in the DOM. This is the entire point of the
		// component (browser find-in-page support).
		expect(collapsedBody).toBeInTheDocument();
	});

	test("trigger's aria-controls points at its item's content", () => {
		renderExample("a");
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });
		const contentA = screen
			.getByText("Body of section A")
			.closest('[data-slot="accordion-content"]');
		const contentB = screen
			.getByText("Body of section B")
			.closest('[data-slot="accordion-content"]');
		expect(contentA).toHaveAttribute("id");
		expect(triggerA).toHaveAttribute("aria-controls", contentA?.getAttribute("id") ?? "");
		expect(contentA?.getAttribute("id")).not.toBe(contentB?.getAttribute("id"));
	});

	test("Item owns the content id: a stray id on Content cannot break the aria-controls pair", () => {
		render(
			<Accordion.Root type="single" defaultValue="a">
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content
						// @ts-expect-error -- id is not an Accordion.Content prop; Accordion.Item owns it
						id="elsewhere"
					>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const content = screen
			.getByText("Body of section A")
			.closest('[data-slot="accordion-content"]');
		expect(content).not.toHaveAttribute("id", "elsewhere");
		expect(screen.getByRole("button", { name: /Trigger A/ })).toHaveAttribute(
			"aria-controls",
			content?.getAttribute("id") ?? "",
		);
	});

	// happy-dom has no `beforematch`, so this covers the fallback branch that a
	// browser without `hidden="until-found"` takes.
	test("without beforematch support, collapsed content is inert and open content is not", async () => {
		const user = userEvent.setup();
		renderExample("a");
		const contentA = screen
			.getByText("Body of section A")
			.closest('[data-slot="accordion-content"]');
		const contentB = screen
			.getByText("Body of section B")
			.closest('[data-slot="accordion-content"]');
		expect(contentA).not.toHaveAttribute("inert");
		expect(contentB).toHaveAttribute("inert");
		expect(contentB).not.toHaveAttribute("hidden");

		await user.click(screen.getByRole("button", { name: /Trigger B/ }));
		expect(contentB).not.toHaveAttribute("inert");
		expect(contentA).toHaveAttribute("inert");
	});

	test("server HTML marks collapsed content inert and pairs each trigger with its content", () => {
		const html = renderToString(
			<Accordion.Root type="single" defaultValue="a">
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
				<Accordion.Item value="b">
					<Accordion.Trigger>Trigger B</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section B</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const template = document.createElement("template");
		template.innerHTML = html;
		const root = template.content;
		const contents = root.querySelectorAll('[data-slot="accordion-content"]');
		const triggers = root.querySelectorAll('[data-slot="accordion-trigger"]');
		expect(contents).toHaveLength(2);
		expect(contents[0]).not.toHaveAttribute("inert");
		expect(contents[1]).toHaveAttribute("inert");
		expect(triggers[0]).toHaveAttribute("aria-controls", contents[0]?.getAttribute("id") ?? "");
		expect(triggers[1]).toHaveAttribute("aria-controls", contents[1]?.getAttribute("id") ?? "");
	});

	test("Enter and Space toggle the focused section", async () => {
		const user = userEvent.setup();
		renderExample("");
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });
		triggerA.focus();

		await user.keyboard("{Enter}");
		expect(triggerA).toHaveAttribute("aria-expanded", "true");

		await user.keyboard(" ");
		expect(triggerA).toHaveAttribute("aria-expanded", "false");
	});

	test("throws when an item part is rendered outside of Root", () => {
		expect(() => render(<Accordion.Item value="orphan">orphan</Accordion.Item>)).toThrow(
			/must be rendered within `Accordion.Root`/,
		);
	});

	test("throws when a Trigger is rendered outside of Item", () => {
		expect(() => render(<Accordion.Trigger>orphan</Accordion.Trigger>)).toThrow(
			/must be rendered within `Accordion.Item`/,
		);
	});

	test("Root asChild renders the provided container element", () => {
		render(
			<Accordion.Root type="single" defaultValue="a" asChild>
				<section data-testid="root-section">
					<Accordion.Item value="a">
						<Accordion.Trigger>Trigger A</Accordion.Trigger>
						<Accordion.Content>
							<Accordion.Body>Body</Accordion.Body>
						</Accordion.Content>
					</Accordion.Item>
				</section>
			</Accordion.Root>,
		);
		const root = screen.getByTestId("root-section");
		expect(root.tagName).toBe("SECTION");
		expect(root).toHaveAttribute("data-slot", "accordion");
	});

	test("TriggerIcon renders a custom svg override, keeping its slot", () => {
		render(
			<Accordion.Root type="single" defaultValue="a">
				<Accordion.Item value="a">
					<Accordion.Trigger>
						Custom icon
						<Accordion.TriggerIcon svg={<svg data-testid="custom-trigger-icon" />} />
					</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const icon = screen.getByTestId("custom-trigger-icon");
		// The override still carries the part's data-slot, joined ahead of the
		// `Icon` and `SvgOnly` slots it composes.
		expect(icon).toHaveAttribute("data-slot", "accordion-trigger-icon icon svg-only");
	});

	test("Root forwards arbitrary DOM props to the container without leaking accordion props", () => {
		render(
			<Accordion.Root
				type="single"
				defaultValue=""
				id="faq"
				aria-label="FAQ"
				data-testid="faq-root"
			>
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const root = screen.getByTestId("faq-root");
		// Standard `<div>` props are forwarded to the container.
		expect(root).toHaveAttribute("data-slot", "accordion");
		expect(root).toHaveAttribute("id", "faq");
		expect(root).toHaveAttribute("aria-label", "FAQ");
		// Accordion-specific props must not leak onto the DOM element.
		expect(root).not.toHaveAttribute("type");
		expect(root).not.toHaveAttribute("defaultValue");
	});

	test("Body marks the content region with data-slot and lets a consumer className override the default padding", () => {
		render(
			<Accordion.Root type="single" defaultValue="a">
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body className="pb-6" data-testid="body-a">
							Body of section A
						</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const body = screen.getByTestId("body-a");
		expect(body).toHaveAttribute("data-slot", "accordion-body");
		// Why: a tailwind-merge override contract. The consumer's `pb-6` replaces the
		// default `pb-4` instead of landing beside it.
		expect(Array.from(body.classList).filter((name) => name.startsWith("pb-"))).toEqual(["pb-6"]);
	});

	test("defaults to multiple mode when `type` is omitted (sections open independently)", () => {
		render(
			<Accordion.Root defaultValue={["a", "b"]}>
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
				<Accordion.Item value="b">
					<Accordion.Trigger>Trigger B</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section B</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		// Both sections open at once is only possible in multiple mode, so this proves
		// the omitted `type` defaults to "multiple" (and that `defaultValue` accepts a
		// `string[]` without `type` being set).
		const itemA = screen.getByText("Body of section A").closest('[data-slot="accordion-item"]');
		const itemB = screen.getByText("Body of section B").closest('[data-slot="accordion-item"]');
		expect(itemA).toHaveAttribute("data-open");
		expect(itemB).toHaveAttribute("data-open");
	});

	test('type="multiple" allows several sections open at once', async () => {
		const user = userEvent.setup();
		render(
			<Accordion.Root type="multiple" defaultValue={["a"]}>
				{sections}
			</Accordion.Root>,
		);
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });
		const triggerB = screen.getByRole("button", { name: /Trigger B/ });
		expect(triggerA).toHaveAttribute("aria-expanded", "true");

		await user.click(triggerB);
		expect(triggerB).toHaveAttribute("aria-expanded", "true");
		expect(triggerA).toHaveAttribute("aria-expanded", "true");
	});

	test("controlled value round-trips through onValueChange", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: string[]) => void>();
		const Controlled = () => {
			const [value, setValue] = useState<string[]>(["a"]);
			return (
				<Accordion.Root
					type="multiple"
					value={value}
					onValueChange={(next) => {
						onValueChange(next);
						setValue(next);
					}}
				>
					{sections}
				</Accordion.Root>
			);
		};
		render(<Controlled />);
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });
		// Why `["a"]` at mount: with no `defaultValue`, an expanded Trigger A proves Root
		// reads `value` and not its internal state.
		expect(triggerA).toHaveAttribute("aria-expanded", "true");

		await user.click(triggerA);
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith([]);
		expect(triggerA).toHaveAttribute("aria-expanded", "false");

		await user.click(triggerA);
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(onValueChange).toHaveBeenLastCalledWith(["a"]);
		expect(triggerA).toHaveAttribute("aria-expanded", "true");
	});

	test("Trigger composes a consumer onClick", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<() => void>();
		render(
			<Accordion.Root type="single" defaultValue="">
				<Accordion.Item value="a">
					<Accordion.Trigger onClick={onClick}>Trigger A</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });

		await user.click(triggerA);
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(triggerA).toHaveAttribute("aria-expanded", "true");
	});

	test("an action button beside the trigger never toggles the section", async () => {
		const user = userEvent.setup();
		const onAction = vi.fn<() => void>();
		render(
			<Accordion.Root type="single" defaultValue="a">
				<Accordion.Item value="a">
					<div>
						<Accordion.Trigger>Trigger A</Accordion.Trigger>
						<button type="button" onClick={onAction}>
							Add Rule
						</button>
					</div>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const triggerA = screen.getByRole("button", { name: /Trigger A/ });
		expect(triggerA).toHaveAttribute("aria-expanded", "true");

		await user.click(screen.getByRole("button", { name: "Add Rule" }));
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(triggerA).toHaveAttribute("aria-expanded", "true");
	});
});

describe("Accordion Root context", () => {
	const Sections = ({
		controlled,
		onValueChange,
	}: {
		controlled: boolean;
		onValueChange?: (value: string) => void;
	}) => {
		const items = (
			<>
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
				<Accordion.Item value="b">
					<Accordion.Trigger>Trigger B</Accordion.Trigger>
					<Accordion.Content data-testid="content-b">
						<Accordion.Body>Body of section B</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</>
		);
		if (controlled) {
			return (
				<Accordion.Root type="single" value="a" onValueChange={onValueChange}>
					{items}
				</Accordion.Root>
			);
		}
		return (
			<Accordion.Root type="single" defaultValue="a" onValueChange={onValueChange}>
				{items}
			</Accordion.Root>
		);
	};

	test("onValueChange reads the callback from the latest render", async () => {
		const user = userEvent.setup();
		const first = vi.fn<(value: string) => void>();
		const second = vi.fn<(value: string) => void>();
		const { rerender } = render(<Sections controlled={false} onValueChange={first} />);
		rerender(<Sections controlled={false} onValueChange={second} />);

		await user.click(screen.getByRole("button", { name: /Trigger B/ }));
		expect(first).toHaveBeenCalledTimes(0);
		expect(second).toHaveBeenCalledTimes(1);
		expect(second).toHaveBeenLastCalledWith("b");
	});

	test("a click from a layout effect reads the open values of the same commit", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: string[]) => void>();
		// Opens section C from a layout effect in the commit that opens section B.
		const OpenCWhenBOpens = ({ open }: { open: boolean }) => {
			useLayoutEffect(() => {
				if (open) {
					screen.getByRole("button", { name: "Trigger C" }).click();
				}
			}, [open]);
			return null;
		};
		const Controlled = () => {
			const [value, setValue] = useState(["a"]);
			return (
				<>
					<button type="button" onClick={() => setValue(["a", "b"])}>
						Open B
					</button>
					<Accordion.Root value={value} onValueChange={onValueChange}>
						{["a", "b", "c"].map((item) => (
							<Accordion.Item key={item} value={item}>
								<Accordion.Trigger>{`Trigger ${item.toUpperCase()}`}</Accordion.Trigger>
								<Accordion.Content>
									{item === "b" && <OpenCWhenBOpens open={value.includes("b")} />}
								</Accordion.Content>
							</Accordion.Item>
						))}
					</Accordion.Root>
				</>
			);
		};
		render(<Controlled />);

		await user.click(screen.getByRole("button", { name: "Open B" }));
		expect(onValueChange).toHaveBeenLastCalledWith(["a", "b", "c"]);
	});

	test("a click from a layout effect toggles the item that the same commit opened", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: string[]) => void>();
		// Clicks Trigger B from a layout effect in the commit that opens section B.
		const CloseBWhenBOpens = ({ open }: { open: boolean }) => {
			useLayoutEffect(() => {
				if (open) {
					screen.getByRole("button", { name: "Trigger B" }).click();
				}
			}, [open]);
			return null;
		};
		const Controlled = () => {
			const [value, setValue] = useState<string[]>([]);
			return (
				<>
					<button type="button" onClick={() => setValue(["b"])}>
						Open B
					</button>
					<Accordion.Root value={value} onValueChange={onValueChange}>
						<Accordion.Item value="b">
							<Accordion.Trigger>Trigger B</Accordion.Trigger>
							<Accordion.Content>
								<CloseBWhenBOpens open={value.includes("b")} />
							</Accordion.Content>
						</Accordion.Item>
					</Accordion.Root>
				</>
			);
		};
		render(<Controlled />);

		await user.click(screen.getByRole("button", { name: "Open B" }));
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith([]);
	});

	test("the commit that changes a controlled value shows the new open state to effects", () => {
		const seen: string[] = [];
		const App = ({ value }: { value: string }) => {
			useLayoutEffect(() => {
				seen.push(`${value}:${screen.getByTestId("content-b").hasAttribute("data-open")}`);
			}, [value]);
			return (
				<Accordion.Root type="single" value={value}>
					<Accordion.Item value="a">
						<Accordion.Trigger>Trigger A</Accordion.Trigger>
						<Accordion.Content />
					</Accordion.Item>
					<Accordion.Item value="b">
						<Accordion.Trigger>Trigger B</Accordion.Trigger>
						<Accordion.Content data-testid="content-b" />
					</Accordion.Item>
				</Accordion.Root>
			);
		};
		const { rerender } = render(<App value="a" />);
		rerender(<App value="b" />);

		expect(seen).toEqual(["a:false", "b:true"]);
	});

	test("a root that drops `value` shows its own uncontrolled state again", () => {
		const App = ({ value }: { value?: string }) => (
			<Accordion.Root type="single" value={value} defaultValue="b">
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content />
				</Accordion.Item>
				<Accordion.Item value="b">
					<Accordion.Trigger>Trigger B</Accordion.Trigger>
					<Accordion.Content />
				</Accordion.Item>
			</Accordion.Root>
		);
		const { rerender } = render(<App value="a" />);
		rerender(<App />);

		expect(screen.getByRole("button", { name: "Trigger A" })).toHaveAttribute(
			"aria-expanded",
			"false",
		);
		expect(screen.getByRole("button", { name: "Trigger B" })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
	});

	test("a toggle in an uncontrolled root re-renders only the item it opens", async () => {
		const user = userEvent.setup();
		const renders = new Map<string, number>();
		const count = (id: string) => {
			renders.set(id, (renders.get(id) ?? 0) + 1);
		};
		render(
			<Accordion.Root>
				{["a", "b", "c"].map((item) => (
					<Profiler key={item} id={item} onRender={count}>
						<Accordion.Item value={item}>
							<Accordion.Trigger>{`Trigger ${item.toUpperCase()}`}</Accordion.Trigger>
							<Accordion.Content />
						</Accordion.Item>
					</Profiler>
				))}
			</Accordion.Root>,
		);
		renders.clear();

		await user.click(screen.getByRole("button", { name: "Trigger B" }));
		// Why a Profiler: the render count of each item is the cost the store removes, and
		// it has no DOM trace. Every item re-rendered when the open values lived in context.
		expect(Object.fromEntries(renders)).toEqual({ b: 1 });
	});

	// happy-dom has no `beforematch`, so `supportsBeforeMatch()` reads false in
	// the tests above. An own `onbeforematch` property on `document.body` flips
	// the detection, which routes `Content` through its `beforematch`
	// subscription and `hidden="until-found"` branches.
	describe("with beforematch support", () => {
		beforeEach(() => {
			Object.defineProperty(document.body, "onbeforematch", { value: null, configurable: true });
		});

		// Why: Testing Library's cleanup keeps `document.body`, so without this the
		// property leaks into the fallback-branch tests above.
		afterEach(() => {
			Reflect.deleteProperty(document.body, "onbeforematch");
		});

		test.each([
			{ mode: "uncontrolled", controlled: false },
			{ mode: "controlled single", controlled: true },
		])(
			"$mode: a parent render with unchanged props does not re-subscribe Content to beforematch",
			({ controlled }) => {
				const { rerender } = render(<Sections controlled={controlled} />);
				const contentB = screen.getByTestId("content-b");
				// Precondition: the collapsed region took the `until-found` branch, so
				// the subscription the spy watches is live.
				expect(contentB).toHaveAttribute("hidden", "until-found");
				// Why a spy: a re-subscription removes and re-adds the same listener with no
				// visible effect, so the `addEventListener` call count is the only observable.
				const addEventListener = vi.spyOn(contentB, "addEventListener");

				rerender(<Sections controlled={controlled} />);
				rerender(<Sections controlled={controlled} />);

				const beforeMatchSubscriptions = addEventListener.mock.calls.filter(
					([eventType]) => eventType === "beforematch",
				);
				expect(beforeMatchSubscriptions).toHaveLength(0);
			},
		);
	});
});

describe("a forwarded `type: undefined` keeps the default button type", () => {
	test("Accordion.Trigger", () => {
		const forwarded = { type: undefined };
		render(
			<form aria-label="Settings">
				<Accordion.Root type="single">
					<Accordion.Item value="a">
						<Accordion.Trigger {...forwarded}>Shipping</Accordion.Trigger>
					</Accordion.Item>
				</Accordion.Root>
			</form>,
		);
		expect(screen.getByRole("button", { name: "Shipping" })).toHaveAttribute("type", "button");
	});
});
