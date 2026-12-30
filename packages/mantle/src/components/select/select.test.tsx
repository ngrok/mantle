import { CheckCircleIcon } from "@ngrok/mantle-icons/CheckCircle";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps, ReactNode } from "react";
import {
	createContext,
	createRef,
	Fragment,
	startTransition,
	Suspense,
	use,
	useState,
} from "react";
import { flushSync } from "react-dom";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { streamed } from "../../test-utils/streamed.js";
import { findTranslatedFont, translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { Button } from "../button/button.js";
import * as Field from "../field/field-parts.js";
import { Slot } from "../slot/slot.js";
import * as Select from "./select-parts.js";

describe("Select", () => {
	test("Select.Root onBlur fires when the trigger blurs, after the trigger's own onBlur", async () => {
		const user = userEvent.setup();
		const calls: string[] = [];
		const rootBlur = vi.fn<() => void>(() => {
			calls.push("root");
		});
		const triggerBlur = vi.fn<() => void>(() => {
			calls.push("trigger");
		});
		render(
			<>
				<Select.Root onBlur={rootBlur}>
					<Select.Trigger onBlur={triggerBlur} />
				</Select.Root>
				<button type="button">Next</button>
			</>,
		);

		await user.tab();
		expect(screen.getByRole("combobox")).toHaveFocus();
		await user.tab();
		expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
		expect(rootBlur).toHaveBeenCalledTimes(1);
		expect(triggerBlur).toHaveBeenCalledTimes(1);
		expect(calls).toEqual(["trigger", "root"]);
	});

	test("callback refs on Select.Root and Select.Trigger fire once with the trigger across a re-render", () => {
		const rootRefSpy = vi.fn<(node: HTMLButtonElement | null) => void>();
		const triggerRefSpy = vi.fn<(node: HTMLButtonElement | null) => void>();
		// Why a factory: React bails out of a re-render when it receives the same
		// element object, so each render needs fresh elements with the same props.
		const renderTree = () => (
			<Select.Root ref={rootRefSpy}>
				<Select.Trigger ref={triggerRefSpy}>
					<Select.Value placeholder="Pick" />
				</Select.Trigger>
			</Select.Root>
		);
		const { rerender } = render(renderTree());
		rerender(renderTree());

		const trigger = screen.getByRole("combobox");
		expect(triggerRefSpy).toHaveBeenCalledTimes(1);
		expect(triggerRefSpy).toHaveBeenLastCalledWith(trigger);
		expect(rootRefSpy).toHaveBeenCalledTimes(1);
		expect(rootRefSpy).toHaveBeenLastCalledWith(trigger);
	});

	test('given validation={false}, renders a Select.Trigger with aria-invalid="false" and not have data-validation', () => {
		render(
			<Select.Root validation={false}>
				<Select.Trigger />
			</Select.Root>,
		);
		expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "false");
		expect(screen.getByRole("combobox")).not.toHaveAttribute("data-validation");
	});

	test('given validation="success", renders a Select.Trigger with aria-invalid="false" and data-validation="success"', () => {
		render(
			<Select.Root validation="success">
				<Select.Trigger />
			</Select.Root>,
		);
		expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "false");
		expect(screen.getByRole("combobox")).toHaveAttribute("data-validation", "success");
	});

	test('given validation="error", renders a Select.Trigger with aria-invalid="true" and data-validation="error"', () => {
		render(
			<Select.Root validation="error">
				<Select.Trigger />
			</Select.Root>,
		);
		expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByRole("combobox")).toHaveAttribute("data-validation", "error");
	});

	test('given aria-invalid="true" and validation="success", renders a Select.Trigger with aria-invalid="true" and data-validation="error"', () => {
		render(
			<Select.Root aria-invalid="true" validation="success">
				<Select.Trigger />
			</Select.Root>,
		);
		expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByRole("combobox")).toHaveAttribute("data-validation", "error");
	});

	test("an open renders no item again, and a pick renders only the items it changes", async () => {
		const renders = new Map<string, number>();
		const Row = ({ name, ...props }: ComponentProps<"div"> & { name: string }) => {
			renders.set(name, (renders.get(name) ?? 0) + 1);
			return <div {...props}>{name}</div>;
		};
		const user = userEvent.setup();
		render(
			<Select.Root defaultValue="beta">
				<Select.Trigger aria-label="Fruit">
					<Select.Value />
				</Select.Trigger>
				<Select.Content>
					{["alpha", "beta", "gamma"].map((name) => (
						<Select.Item key={name} value={name} asChild>
							<Row name={name} />
						</Select.Item>
					))}
				</Select.Content>
			</Select.Root>,
		);
		renders.clear();
		await user.click(screen.getByRole("combobox"));
		expect(Object.fromEntries(renders)).toEqual({});
		await user.click(screen.getByRole("option", { name: "gamma" }));
		expect(Object.fromEntries(renders)).toEqual({ beta: 1, gamma: 1 });
		await user.click(screen.getByRole("combobox"));
		expect(screen.getByRole("option", { selected: true })).toHaveTextContent("gamma");
	});

	test("a pick that a controlled root rejects keeps the selected label", async () => {
		const Fruit = ({ value, children }: { value: string; children: ReactNode }) => (
			<Select.Item value={value}>{children}</Select.Item>
		);
		const user = userEvent.setup();
		render(
			<Select.Root value="apple" onValueChange={() => {}}>
				<Select.Trigger aria-label="Fruit">
					<Select.Value />
				</Select.Trigger>
				<Select.Content>
					<Fruit value="apple">Apple</Fruit>
					<Fruit value="banana">Banana</Fruit>
				</Select.Content>
			</Select.Root>,
		);
		await user.click(screen.getByRole("combobox"));
		await user.click(screen.getByRole("option", { name: "Banana" }));
		expect(screen.getByRole("combobox")).toHaveTextContent("Apple");
	});

	test("a pick that removes its own item still shows its label", async () => {
		const Fruit = ({ value, children }: { value: string; children: ReactNode }) => (
			<Select.Item value={value}>{children}</Select.Item>
		);
		const Fruits = ({ value }: { value: string }) => (
			<>
				<Fruit value="apple">Apple</Fruit>
				{value !== "banana" && <Fruit value="banana">Banana</Fruit>}
			</>
		);
		const Picker = () => {
			const [value, setValue] = useState("apple");
			return (
				<Select.Root value={value} onValueChange={setValue}>
					<Select.Trigger aria-label="Fruit">
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Fruits value={value} />
					</Select.Content>
				</Select.Root>
			);
		};
		const user = userEvent.setup();
		render(<Picker />);
		await user.click(screen.getByRole("combobox"));
		await user.click(screen.getByRole("option", { name: "Banana" }));
		expect(screen.getByRole("combobox")).toHaveTextContent("Banana");
	});

	test("a pick that the owner accepts in a transition, and that removes its item, shows its label", async () => {
		const Fruit = ({ value, children }: { value: string; children: ReactNode }) => (
			<Select.Item value={value}>{children}</Select.Item>
		);
		const Picker = () => {
			const [value, setValue] = useState("");
			return (
				<Select.Root value={value} onValueChange={(next) => startTransition(() => setValue(next))}>
					<Select.Trigger aria-label="Fruit">
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Fruit value="apple">Apple</Fruit>
						{value !== "banana" && <Fruit value="banana">Banana</Fruit>}
					</Select.Content>
				</Select.Root>
			);
		};
		const user = userEvent.setup();
		render(<Picker />);
		await user.click(screen.getByRole("combobox"));
		await user.click(screen.getByRole("option", { name: "Banana" }));
		await act(async () => {});
		expect(screen.getByRole("combobox")).toHaveTextContent("Banana");
	});

	test("a render that React throws away does not change the selected option", async () => {
		const pending = new Promise<never>(() => {});
		const Suspender = ({ value }: { value: string }) => {
			if (value === "banana") {
				throw pending;
			}
			return null;
		};
		let refresh = (): void => {};
		const Options = () => {
			const [count, setCount] = useState(0);
			refresh = () => setCount((n) => n + 1);
			return ["apple", "banana"].map((value) => (
				<Select.Item key={value} value={value} data-refresh={count}>
					{value}
				</Select.Item>
			));
		};
		let setValue: (value: string) => void = () => {};
		const Picker = () => {
			const [value, set] = useState("apple");
			setValue = set;
			return (
				<Suspense fallback="loading">
					<Select.Root name="fruit" value={value} onValueChange={set} defaultOpen>
						<Select.Trigger aria-label="Fruit">
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Options />
						</Select.Content>
					</Select.Root>
					<Suspender value={value} />
				</Suspense>
			);
		};
		render(<Picker />);
		await act(async () => startTransition(() => setValue("banana")));
		act(() => flushSync(() => refresh()));
		act(() => flushSync(() => setValue("apple")));
		const selected = document.querySelectorAll<HTMLElement>(
			'[role="option"][aria-selected="true"]',
		);
		expect(Array.from(selected, (option) => option.dataset.value)).toEqual(["apple"]);
	});

	test("a named select reports its change after the options show the new value", async () => {
		const seen: (string | undefined)[][] = [];
		const user = userEvent.setup();
		render(
			<form
				onChange={(event) => {
					const target = event.target;
					if (target instanceof HTMLSelectElement) {
						const option = event.currentTarget.querySelector<HTMLElement>(
							'[role="option"][aria-selected="true"]',
						);
						seen.push([target.value, option?.dataset.value]);
					}
				}}
			>
				<Select.Root name="fruit" defaultValue="apple">
					<Select.Trigger aria-label="Fruit">
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
						<Select.Item value="banana">Banana</Select.Item>
					</Select.Content>
				</Select.Root>
			</form>,
		);
		await user.click(screen.getByRole("combobox"));
		await user.click(screen.getByRole("option", { name: "Banana" }));
		expect(seen).toEqual([["banana", "banana"]]);
	});

	test("a label an item no longer renders does not show when its value returns", async () => {
		const pending = new Promise<never>(() => {});
		const Legacy = createContext(true);
		const OldLabel = () => {
			if (!use(Legacy)) {
				throw pending;
			}
			return "Old account";
		};
		const Fruit = ({ value, children }: { value: string; children: ReactNode }) => (
			<Select.Item value={value}>{children}</Select.Item>
		);
		const Picker = ({ value, legacy }: { value: string; legacy: boolean }) => (
			<Legacy value={legacy}>
				<Suspense fallback="loading">
					<Select.Root value={value} onValueChange={() => {}} defaultOpen>
						<Select.Trigger aria-label="Account">
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Fruit value="a">{legacy ? <OldLabel /> : "New account"}</Fruit>
							<Fruit value="b">Other account</Fruit>
						</Select.Content>
					</Select.Root>
				</Suspense>
			</Legacy>
		);
		const { rerender } = render(<Picker value="a" legacy />);
		rerender(<Picker value="b" legacy={false} />);
		rerender(<Picker value="a" legacy={false} />);
		await act(async () => {});
		expect(screen.getByRole("combobox")).toHaveTextContent("New account");
	});

	test("Select.Trigger validation wins over Field.Item validation", () => {
		render(
			<Field.Item name="example" validation="success">
				<Select.Root>
					<Field.Control>
						<Select.Trigger validation="warning" />
					</Field.Control>
				</Select.Root>
			</Field.Item>,
		);

		expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "false");
		expect(screen.getByRole("combobox")).toHaveAttribute("data-validation", "warning");
	});

	test("Select.Root validation wins over Select.Trigger and Field.Item validation", () => {
		render(
			<Field.Item name="example" validation="success">
				<Select.Root validation="error">
					<Field.Control>
						<Select.Trigger validation="warning" />
					</Field.Control>
				</Select.Root>
			</Field.Item>,
		);

		expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByRole("combobox")).toHaveAttribute("data-validation", "error");
	});

	test("Field.Control wrapping Select.Root applies field ARIA wiring to the trigger", () => {
		// The user-friendly form puts Field.Control above Select.Root, not
		// around Select.Trigger. cloneElement onto Select.Root reaches the
		// trigger via SelectContext for id / aria-invalid, and the trigger
		// reads FieldControlContext for aria-describedby / aria-errormessage
		// (which Select.Root does not forward).
		render(
			<Field.Item name="example">
				<Field.Label data-testid="label">Fruit</Field.Label>
				<Field.Control>
					<Select.Root>
						<Select.Trigger
							aria-describedby="ignored-description"
							aria-errormessage="ignored-error"
							data-testid="trigger"
							id="ignored-trigger"
						>
							<Select.Value placeholder="Pick" />
						</Select.Trigger>
					</Select.Root>
				</Field.Control>
				<Field.Errors data-testid="errors" messages={["Required."]} />
				<Field.Description data-testid="desc">Pick a fruit.</Field.Description>
			</Field.Item>,
		);

		const trigger = screen.getByTestId("trigger");
		const errors = screen.getByTestId("errors");
		const description = screen.getByTestId("desc");
		expect(trigger).toHaveAttribute("aria-invalid", "true");
		expect(trigger.getAttribute("aria-describedby")).toContain(errors.id);
		expect(trigger.getAttribute("aria-describedby")).toContain(description.id);
		expect(trigger.getAttribute("aria-describedby")).not.toContain("ignored-description");
		expect(trigger).toHaveAttribute("aria-errormessage", errors.id);
		// The field owns the id, so `Field.Label`'s `htmlFor` resolves to the
		// trigger, and the caller-supplied id loses.
		expect(trigger.id).not.toBe("");
		expect(trigger.id).not.toBe("ignored-trigger");
		expect(screen.getByTestId("label")).toHaveAttribute("for", trigger.id);
	});

	test("Field.Control outside Field.Item does not override Select props", () => {
		render(
			<Field.Control>
				<Select.Root validation="error">
					<Select.Trigger data-testid="trigger" id="fruit">
						<Select.Value placeholder="Pick" />
					</Select.Trigger>
				</Select.Root>
			</Field.Control>,
		);

		const trigger = screen.getByTestId("trigger");
		expect(trigger).toHaveAttribute("aria-invalid", "true");
		expect(trigger).toHaveAttribute("data-validation", "error");
		expect(trigger).toHaveAttribute("id", "fruit");
	});

	test("rendered Field errors force the trigger into error state even when Select.Root says otherwise", () => {
		// Field.Control wires aria-invalid="true" onto the trigger when the
		// Field has rendered errors, and an explicit invalid aria value always
		// resolves to "error" in parseValidation, so a "warning" claim from
		// Select.Root is overridden in this case. Consumers who need the
		// non-error Select.Root state to win must suppress the inferred error
		// via `validation` on Field.Item or Field.Control.
		render(
			<Field.Item name="example">
				<Select.Root validation="warning">
					<Field.Control>
						<Select.Trigger />
					</Field.Control>
				</Select.Root>
				<Field.Errors messages={["Pick a value."]} />
			</Field.Item>,
		);

		expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByRole("combobox")).toHaveAttribute("data-validation", "error");
	});

	describe("data-slot", () => {
		test("every part carries its slot, and the selected label reaches the trigger", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultValue="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							<Select.Label>Fruits</Select.Label>
							<Select.Item value="apple">Apple</Select.Item>
						</Select.Group>
						<Select.Separator />
						<Select.Group>
							<Select.Label>Veggies</Select.Label>
							<Select.Item value="carrot">Carrot</Select.Item>
						</Select.Group>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger).toHaveAttribute("data-slot", "select-trigger");
			const triggerLabel = trigger.querySelector('[data-slot="select-trigger-label"]');
			// Why the order: the label span leads the trigger, and the caret follows it as the
			// permanent sibling that keeps the consumer's text off React's lone-child path.
			expect(trigger.firstElementChild).toBe(triggerLabel);
			const value = trigger.querySelector('[data-slot="select-value"]');
			expect(value).toBeInTheDocument();
			expect(value?.parentElement).toBe(triggerLabel);
			// The value renders a copy of the selected item's label span, so the
			// span is the node React later removes.
			expect(value?.querySelector('[data-slot="select-item-label"]')).toHaveTextContent("Apple");

			await user.click(trigger);

			const listbox = await screen.findByRole("listbox");
			const option = screen.getByRole("option", { name: "Apple" });
			expect(listbox).toHaveAttribute("data-slot", "select-content");
			expect(screen.getByRole("group", { name: "Fruits" })).toHaveAttribute(
				"data-slot",
				"select-group",
			);
			expect(screen.getByText("Fruits")).toHaveAttribute("data-slot", "select-label");
			expect(option).toHaveAttribute("data-slot", "select-item");
			// The separator is a `Separator`, which joins its own slot after the part's.
			expect(listbox.querySelector('[data-slot~="select-separator"]')).toHaveAttribute(
				"data-slot",
				"select-separator separator",
			);
			expect(option.querySelector('[data-slot="select-item-label"]')).toHaveTextContent("Apple");
		});

		test("the placeholder renders inside its own slot while there is no value", () => {
			render(
				<Select.Root>
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger.querySelector('[data-slot="select-placeholder"]')).toHaveTextContent(
				"Select a fruit",
			);
			expect(trigger.querySelector('[data-slot="select-item-label"]')).not.toBeInTheDocument();
		});

		test("Select.Value with children renders them and no placeholder slot", () => {
			render(
				<Select.Root value="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit">Custom apple</Select.Value>
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger.querySelector('[data-slot="select-value"]')).toHaveTextContent("Custom apple");
			expect(trigger.querySelector('[data-slot="select-value-label"]')).toHaveTextContent(
				"Custom apple",
			);
			expect(trigger.querySelector('[data-slot="select-placeholder"]')).not.toBeInTheDocument();
			expect(trigger.querySelector('[data-slot="select-item-label"]')).not.toBeInTheDocument();
		});

		test("a consumer data-slot joins ahead of the part's own slot on Select.Value and Select.Item", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultValue="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" data-slot="app-value" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple" data-slot="app-item">
							Apple
						</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger.querySelector('[data-slot="app-value select-value"]')).toBeInTheDocument();
			expect(trigger.querySelector('[data-slot="select-value"]')).not.toBeInTheDocument();

			await user.click(trigger);

			expect(await screen.findByRole("option", { name: "Apple" })).toHaveAttribute(
				"data-slot",
				"app-item select-item",
			);
		});

		test("every part joins a consumer data-slot ahead of its own", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultValue="apple">
					<Select.Trigger data-slot="app-trigger">
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content data-slot="app-content">
						<Select.Group data-slot="app-group">
							<Select.Label data-slot="app-label">Fruits</Select.Label>
							<Select.Item value="apple">Apple</Select.Item>
						</Select.Group>
						<Select.Separator data-slot="app-separator" />
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger).toHaveAttribute("data-slot", "app-trigger select-trigger");

			await user.click(trigger);

			const listbox = await screen.findByRole("listbox");
			expect(listbox).toHaveAttribute("data-slot", "app-content select-content");
			expect(screen.getByRole("group", { name: "Fruits" })).toHaveAttribute(
				"data-slot",
				"app-group select-group",
			);
			expect(screen.getByText("Fruits")).toHaveAttribute("data-slot", "app-label select-label");
			expect(
				listbox.querySelector('[data-slot="app-separator select-separator separator"]'),
			).toBeInTheDocument();
		});

		test("className and arbitrary data attributes reach each part's root", () => {
			render(
				<Select.Root defaultValue="apple" defaultOpen>
					<Select.Trigger className="app-trigger" data-testid="trigger">
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content className="app-content" data-testid="content">
						<Select.Group className="app-group" data-testid="group">
							<Select.Label className="app-label" data-testid="label">
								Fruits
							</Select.Label>
							<Select.Item value="apple" className="app-item" data-testid="item">
								Apple
							</Select.Item>
						</Select.Group>
						<Select.Separator className="app-separator" data-testid="separator" />
					</Select.Content>
				</Select.Root>,
			);

			// Why the class check: the tailwind-merge contract puts each consumer class beside the part's defaults.
			// The separator renders a `Separator`, which joins its own slot after the part's.
			const slots = {
				trigger: "select-trigger",
				content: "select-content",
				group: "select-group",
				label: "select-label",
				item: "select-item",
				separator: "select-separator separator",
			};
			for (const [part, slot] of Object.entries(slots)) {
				const element = screen.getByTestId(part);
				expect(element).toHaveClass(`app-${part}`);
				expect(element).toHaveAttribute("data-slot", slot);
			}
		});

		test("Select.Label asChild renders the child and merges class, data attributes, and ref", () => {
			const refSpy = vi.fn<(node: HTMLDivElement | null) => void>();
			render(
				<Select.Root defaultValue="apple" defaultOpen>
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							<Select.Label asChild className="app-label" data-testid="label" ref={refSpy}>
								<h3>Fruits</h3>
							</Select.Label>
							<Select.Item value="apple">Apple</Select.Item>
						</Select.Group>
					</Select.Content>
				</Select.Root>,
			);

			const heading = screen.getByRole("heading", { name: "Fruits" });
			expect(heading).toBe(screen.getByTestId("label"));
			// Why the class check: the tailwind-merge contract puts the consumer's class beside the defaults.
			expect(heading).toHaveClass("app-label");
			expect(heading).toHaveAttribute("data-slot", "select-label");
			expect(refSpy).toHaveBeenCalledTimes(1);
			expect(refSpy).toHaveBeenLastCalledWith(heading);
		});

		test("the trigger and content stamp their documented state attributes across open, pick, and disabled", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root>
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger).toHaveAttribute("data-placeholder", "");
			expect(trigger).toHaveAttribute("aria-expanded", "false");
			expect(trigger).toBeEnabled();

			await user.click(trigger);

			expect(trigger).toHaveAttribute("aria-expanded", "true");
			const listbox = await screen.findByRole("listbox");
			expect(listbox).toHaveAttribute("data-open");
			expect(listbox).toHaveAttribute("data-side", "bottom");

			await user.click(screen.getByRole("option", { name: "Apple" }));

			expect(trigger).not.toHaveAttribute("data-placeholder");
			expect(trigger).toHaveAttribute("aria-expanded", "false");

			render(
				<Select.Root disabled>
					<Select.Trigger data-testid="disabled">
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);
			expect(screen.getByTestId("disabled")).toBeDisabled();
		});

		// Red if a disabled item runs its onClick, or reports its label: a scripted or assistive
		// click then blanks the trigger of a select whose items a component of your own renders.
		test("a disabled item ignores a scripted click and keeps the trigger label", async () => {
			const user = userEvent.setup();
			const onClick = vi.fn<() => void>();
			const DomainItem = ({ domain, inUse }: { domain: string; inUse?: boolean }) => (
				<Select.Item value={domain} disabled={inUse} onClick={onClick}>
					{domain}
				</Select.Item>
			);
			render(
				<Select.Root defaultValue="a.ngrok.app">
					<Select.Trigger aria-label="Domain">
						<Select.Value placeholder="Pick a domain" />
					</Select.Trigger>
					<Select.Content>
						<DomainItem domain="a.ngrok.app" />
						<DomainItem domain="b.ngrok.app" inUse />
					</Select.Content>
				</Select.Root>,
			);
			const trigger = screen.getByRole("combobox", { name: "Domain" });

			await user.click(trigger);
			(await screen.findByRole("option", { name: "b.ngrok.app" })).click();
			await user.keyboard("{Escape}");

			expect(onClick).toHaveBeenCalledTimes(0);
			expect(trigger).toHaveTextContent("a.ngrok.app");
		});

		// Why: `Slot` runs a child's own `onClickCapture` before a guard on the item.
		test("a disabled asChild link runs no handler of its own and does not navigate", async () => {
			const user = userEvent.setup();
			const onLinkClick = vi.fn<() => void>();
			render(
				<Select.Root defaultValue="apple">
					<Select.Trigger aria-label="Fruit">
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
						<Select.Item value="docs" disabled asChild>
							<a href="#docs" onClick={onLinkClick} onClickCapture={onLinkClick}>
								Docs
							</a>
						</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			await user.click(screen.getByRole("combobox", { name: "Fruit" }));

			expect(fireEvent.click(await screen.findByRole("option", { name: "Docs" }))).toBe(false);
			expect(onLinkClick).toHaveBeenCalledTimes(0);
			expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveTextContent("Apple");
		});

		test("documented item data attributes follow selection, keyboard highlight, and disabled", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultValue="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
						<Select.Item value="banana">Banana</Select.Item>
						<Select.Item value="cherry" disabled>
							Cherry
						</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			await user.click(screen.getByRole("combobox"));

			const apple = await screen.findByRole("option", { name: "Apple" });
			const banana = screen.getByRole("option", { name: "Banana" });
			const cherry = screen.getByRole("option", { name: "Cherry" });
			expect(apple).toHaveAttribute("aria-selected", "true");
			expect(banana).toHaveAttribute("aria-selected", "false");
			expect(cherry).toHaveAttribute("aria-disabled", "true");
			expect(banana).not.toHaveAttribute("aria-disabled");
			for (const option of [apple, banana, cherry]) {
				expect(option).not.toHaveAttribute("data-state");
				expect(option).not.toHaveAttribute("data-disabled");
			}
			// The list opens with the selected item highlighted.
			expect(apple).toHaveAttribute("data-highlighted", "");
			expect(banana).not.toHaveAttribute("data-highlighted");

			await user.keyboard("{ArrowDown}");

			expect(banana).toHaveAttribute("data-highlighted", "");
			expect(apple).not.toHaveAttribute("data-highlighted");

			await user.keyboard("{Enter}");

			expect(screen.getByRole("combobox")).toHaveTextContent("Banana");
		});

		test("Select.Value asChild renders the child as-is and skips the label span", () => {
			render(
				<Select.Root value="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" asChild>
							<output data-testid="value">Custom apple</output>
						</Select.Value>
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const value = screen.getByTestId("value");
			expect(value).toHaveAttribute("data-slot", "select-value");
			expect(value.parentElement).toBe(
				screen.getByRole("combobox").querySelector('[data-slot="select-trigger-label"]'),
			);
			expect(value.querySelector('[data-slot="select-value-label"]')).not.toBeInTheDocument();
			expect(
				screen.getByRole("combobox").querySelector('[data-slot="select-value-label"]'),
			).not.toBeInTheDocument();
		});
	});

	describe("Select.Trigger label slot", () => {
		test("scopes the trigger's line-clamp to the label slot", () => {
			// Cross-file pin: the `[&>[data-slot=select-trigger-label]>span]` utilities
			// on the trigger only reach `Select.Value` while the label span carries
			// that slot and the value stays its direct child. A bare `[&>span]` must
			// not come back: `line-clamp` sets `display`, which would give the
			// `contents` wrapper a box.
			render(
				<Select.Root value="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger.className).toContain("[&>[data-slot=select-trigger-label]>span]:line-clamp-1");
			const label = trigger.querySelector('[data-slot="select-trigger-label"]');
			expect(trigger.querySelector('[data-slot="select-value"]')?.parentElement).toBe(label);
		});

		test("lets the matching slot-scoped override replace the default", () => {
			// tailwind-merge override contract: the migration the changeset names.
			// Same variant prefix, so the consumer's class replaces the default
			// instead of shipping beside it.
			render(
				<Select.Root value="apple">
					<Select.Trigger className="[&>[data-slot=select-trigger-label]>span]:line-clamp-none">
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			expect(trigger.className).toContain(
				"[&>[data-slot=select-trigger-label]>span]:line-clamp-none",
			);
			expect(trigger.className).not.toContain(
				"[&>[data-slot=select-trigger-label]>span]:line-clamp-1",
			);
		});
	});

	describe("after browser translation", () => {
		test("picks a value over a translated bare string child of the trigger", async () => {
			const user = userEvent.setup();
			const options = [{ value: "openai", label: "OpenAI" }];
			function Page() {
				const [value, setValue] = useState("");
				const selected = options.find((option) => option.value === value);
				return (
					<Select.Root value={value} onValueChange={setValue}>
						<Select.Trigger aria-label="Provider">
							{selected ? <span data-testid="selected">{selected.label}</span> : "Select"}
						</Select.Trigger>
						<Select.Content>
							{options.map((option) => (
								<Select.Item key={option.value} value={option.value}>
									{option.label}
								</Select.Item>
							))}
						</Select.Content>
					</Select.Root>
				);
			}
			render(<Page />);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Select-es]");

			await user.click(trigger);
			await user.click(await screen.findByRole("option", { name: "OpenAI" }));

			// The string was the label span's lone child, so the swap took the
			// `textContent` path and wiped the `<font>` instead of removing a node
			// the trigger no longer owned.
			expect(screen.getByTestId("selected")).toHaveTextContent("OpenAI");
			expect(findTranslatedFont(trigger)).toBeNull();
			expect(trigger).not.toHaveTextContent("Select");
		});

		test("removes a translated bare string child of the trigger", () => {
			const { rerender } = render(
				<Select.Root>
					<Select.Trigger aria-label="Provider">Select</Select.Trigger>
					<Select.Content>
						<Select.Item value="openai">OpenAI</Select.Item>
					</Select.Content>
				</Select.Root>,
			);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Select-es]");

			rerender(
				<Select.Root>
					<Select.Trigger aria-label="Provider">{null}</Select.Trigger>
					<Select.Content>
						<Select.Item value="openai">OpenAI</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			expect(trigger).toHaveTextContent("");
			expect(trigger.querySelector('[data-slot="select-trigger-label"]')).toBeEmptyDOMElement();
		});

		test("changes a translated selection and reports the new value", async () => {
			const user = userEvent.setup();
			const onValueChange = vi.fn<(value: string) => void>();
			render(
				<Select.Root defaultValue="apple" onValueChange={onValueChange}>
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
						<Select.Item value="banana">Banana</Select.Item>
					</Select.Content>
				</Select.Root>,
			);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Apple-es]");

			await user.click(trigger);
			await user.click(await screen.findByRole("option", { name: "Banana" }));

			expect(onValueChange).toHaveBeenCalledTimes(1);
			expect(onValueChange).toHaveBeenLastCalledWith("banana");
			expect(trigger).toHaveTextContent("Banana");
		});

		test("picks a first value over a translated placeholder", async () => {
			const user = userEvent.setup();
			const onValueChange = vi.fn<(value: string) => void>();
			render(
				<Select.Root onValueChange={onValueChange}>
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
						<Select.Item value="banana">Banana</Select.Item>
					</Select.Content>
				</Select.Root>,
			);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Select a fruit-es]");

			await user.click(trigger);
			await user.click(await screen.findByRole("option", { name: "Apple" }));

			expect(onValueChange).toHaveBeenCalledTimes(1);
			expect(onValueChange).toHaveBeenLastCalledWith("apple");
			expect(trigger).toHaveTextContent("Apple");
			expect(trigger.querySelector('[data-slot="select-placeholder"]')).not.toBeInTheDocument();
		});

		test("clears a translated custom value back to the placeholder", async () => {
			const user = userEvent.setup();
			function Page() {
				const [value, setValue] = useState("apple");
				return (
					<>
						<Select.Root value={value} onValueChange={setValue}>
							<Select.Trigger>
								<Select.Value placeholder="Select a fruit">{value.toUpperCase()}</Select.Value>
							</Select.Trigger>
							<Select.Content>
								<Select.Item value="apple">Apple</Select.Item>
							</Select.Content>
						</Select.Root>
						<button type="button" onClick={() => setValue("")}>
							Clear
						</button>
					</>
				);
			}
			render(<Page />);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[APPLE-es]");

			await user.click(screen.getByRole("button", { name: "Clear" }));

			expect(trigger).toHaveTextContent("Select a fruit");
			expect(trigger.querySelector('[data-slot="select-value-label"]')).not.toBeInTheDocument();
		});

		test("swaps a translated custom value between text and an element", async () => {
			const user = userEvent.setup();
			function Page() {
				const [paused, setPaused] = useState(true);
				return (
					<>
						<Select.Root value="past-3d">
							<Select.Trigger>
								<Select.Value>{paused ? "Paused" : <time>Past 3 days</time>}</Select.Value>
							</Select.Trigger>
							<Select.Content>
								<Select.Item value="past-3d">Past 3 days</Select.Item>
							</Select.Content>
						</Select.Root>
						<button type="button" onClick={() => setPaused(false)}>
							Resume
						</button>
					</>
				);
			}
			render(<Page />);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Paused-es]");

			await user.click(screen.getByRole("button", { name: "Resume" }));

			// The lone string child took the `textContent` path, so the swap wiped
			// the `<font>` wrapper instead of removing a node it no longer owned.
			expect(trigger.querySelector("time")).toHaveTextContent("Past 3 days");
			expect(trigger).not.toHaveTextContent("Paused");
		});

		test('translate="no" on an item rides on the label copy the trigger shows', async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultValue="us-east-1">
					<Select.Trigger>
						<Select.Value placeholder="Select a region" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="us-east-1" translate="no">
							us-east-1
						</Select.Item>
					</Select.Content>
				</Select.Root>,
			);
			const trigger = screen.getByRole("combobox");
			expect(trigger.querySelector('[data-slot="select-item-label"]')).toHaveAttribute(
				"translate",
				"no",
			);

			translateTextNodes(trigger);

			expect(trigger).toHaveTextContent("us-east-1");
			expect(trigger).not.toHaveTextContent("-es]");

			await user.click(trigger);
			const option = await screen.findByRole("option", { name: "us-east-1" });
			expect(option).toHaveAttribute("translate", "no");
		});

		test("unmounts a translated selection", () => {
			const { unmount } = render(
				<Select.Root defaultValue="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);
			translateTextNodes(screen.getByRole("combobox"));

			unmount();

			expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		});
	});

	describe("asChild", () => {
		test("Select.Trigger slots onto the child button and keeps the label span and the caret inside it", () => {
			const ref = createRef<HTMLButtonElement>();
			render(
				<Select.Root defaultValue="apple">
					<Select.Trigger asChild className="mine" data-testid="custom">
						<button type="button" className="theirs" ref={ref}>
							<Select.Value placeholder="Select a fruit" />
						</button>
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			// Why tagName and the class check: the asChild swap renders the child element in
			// place of the default, and the tailwind-merge contract keeps both classes on it.
			const trigger = screen.getByRole("combobox");
			expect(trigger.tagName).toBe("BUTTON");
			expect(trigger).toHaveClass("mine", "theirs");
			expect(trigger).toHaveAttribute("data-testid", "custom");
			expect(trigger).toHaveAttribute("data-slot", "select-trigger");
			expect(ref.current).toBe(trigger);

			const label = trigger.querySelector('[data-slot="select-trigger-label"]');
			expect(label?.parentElement).toBe(trigger);
			expect(label?.querySelector('[data-slot="select-value"]')).toHaveTextContent("Apple");
			expect(trigger.querySelector("svg")?.parentElement).toBe(trigger);
			// Why the count: the label span and the caret are the trigger's only children, so
			// no bare text sits beside the caret on a translated page.
			expect(trigger.childElementCount).toBe(2);
		});

		test("Select.Item slots onto the child and keeps the label span and the indicator inside it", async () => {
			const user = userEvent.setup();
			const ref = createRef<HTMLDivElement>();
			render(
				<Select.Root defaultValue="apple">
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple" asChild className="mine" data-testid="custom">
							<div className="theirs" ref={ref}>
								Apple
							</div>
						</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			// The label reaches the trigger through the portal before the list opens.
			expect(screen.getByRole("combobox")).toHaveTextContent("Apple");

			await user.click(screen.getByRole("combobox"));

			// Why tagName and the class check: the asChild swap renders the child element in
			// place of the default, and the tailwind-merge contract keeps both classes on it.
			const option = await screen.findByRole("option", { name: "Apple" });
			expect(option.tagName).toBe("DIV");
			expect(option).toHaveClass("mine", "theirs");
			expect(option).toHaveAttribute("data-testid", "custom");
			expect(option).toHaveAttribute("data-slot", "select-item");
			expect(option).toHaveAttribute("aria-selected", "true");
			expect(ref.current).toBe(option);

			const label = option.querySelector('[data-slot="select-item-label"]');
			expect(label).toHaveTextContent("Apple");
			expect(label?.parentElement).toBe(option);
			expect(option.querySelector("svg")).toBeInTheDocument();
			expect(Array.from(option.childNodes).every((node) => node instanceof Element)).toBe(true);
		});

		/** An open select whose one option slots onto a consumer `<div>`. */
		function SlottedPicker({ label }: { label: ReactNode }) {
			return (
				<Select.Root defaultValue="apple" open>
					<Select.Trigger>
						<Select.Value placeholder="Select a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple" asChild>
							<div>{label}</div>
						</Select.Item>
					</Select.Content>
				</Select.Root>
			);
		}

		/**
		 * Translates both copies of the slotted option's label: the one in the list,
		 * and the copy in `Select.Value`.
		 */
		function renderTranslatedSlottedPicker() {
			const view = render(<SlottedPicker label="Apple" />);
			const option = screen.getByRole("option", { name: "Apple" });
			const trigger = screen.getByRole("combobox");
			translateTextNodes(option);
			translateTextNodes(trigger);
			expect(option).toHaveTextContent("[Apple-es]");
			expect(trigger).toHaveTextContent("[Apple-es]");
			return { ...view, option, trigger };
		}

		test("Select.Item asChild keeps rendering when a translated label swaps to an element", () => {
			const { rerender, option, trigger } = renderTranslatedSlottedPicker();

			rerender(<SlottedPicker label={<strong>Apple</strong>} />);

			expect(findTranslatedFont(option)).toBeNull();
			expect(option.querySelector("strong")).toHaveTextContent("Apple");
			expect(findTranslatedFont(trigger)).toBeNull();
			expect(trigger.querySelector("strong")).toHaveTextContent("Apple");
		});

		test("Select.Item asChild keeps rendering when a translated label unmounts", () => {
			const { rerender, option, trigger } = renderTranslatedSlottedPicker();

			rerender(<SlottedPicker label={null} />);

			expect(findTranslatedFont(option)).toBeNull();
			expect(option.querySelector('[data-slot="select-item-label"]')).toHaveTextContent("");
			expect(findTranslatedFont(trigger)).toBeNull();
		});

		test("Select.Value keeps rendering when a translated label from a streamed item host re-renders", () => {
			// Why a thenable that resolves on `then`: `use()` reads it in the same render, so the
			// label for a pending Flight row commits, and the next render reads the row as resolved.
			// oxlint-disable-next-line unicorn/no-thenable -- Why: a Flight row is a thenable, and this one resolves inside `then`.
			const payload = { then: (done: (node: ReactNode) => void) => done(<div>Apple</div>) };
			const lazy = { $$typeof: Symbol.for("react.lazy"), _payload: payload, _init: () => null };
			function Picker({ value }: { value: string }) {
				return (
					<Select.Root value={value}>
						<Select.Trigger>
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="apple" asChild>
								{/* oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name. */}
								{lazy as unknown as ReactNode}
							</Select.Item>
							<Select.Item value="banana">Banana</Select.Item>
						</Select.Content>
					</Select.Root>
				);
			}
			const { rerender } = render(<Picker value="apple" />);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Apple-es]");

			rerender(<Picker value="apple" />);
			rerender(<Picker value="banana" />);

			expect(findTranslatedFont(trigger)).toBeNull();
			expect(trigger).toHaveTextContent("Banana");
		});

		function StreamedPicker() {
			return (
				<Select.Root defaultValue="ada">
					<Select.Trigger>
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="ada" asChild>
							{streamed(<div>{streamed("Ada Lovelace")}</div>)}
						</Select.Item>
						<Select.Item value="second">Second option</Select.Item>
					</Select.Content>
				</Select.Root>
			);
		}

		test("Select.Value picks another option after a translation of a label that streamed in", async () => {
			const user = userEvent.setup();
			render(<StreamedPicker />);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Ada Lovelace-es]");

			await user.click(trigger);
			await user.click(screen.getByRole("option", { name: "Second option" }));

			expect(screen.getByRole("combobox")).toHaveTextContent("Second option");
		});

		test("Select.Value keeps a translated label when its row resolves and it re-renders unchanged", () => {
			const host = <div>Ada Lovelace</div>;
			// Why a thenable that resolves in `then`: the first render reads a row that was
			// pending, and the next render reads it as resolved.
			// oxlint-disable-next-line unicorn/no-thenable -- Why: a Flight row is a thenable.
			const payload = { then: (done: (node: ReactNode) => void) => done(host) };
			const lazy = { $$typeof: Symbol.for("react.lazy"), _payload: payload, _init: () => host };
			function Picker() {
				return (
					<Select.Root value="ada">
						<Select.Trigger>
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="ada" asChild>
								{/* oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name. */}
								{lazy as unknown as ReactNode}
							</Select.Item>
						</Select.Content>
					</Select.Root>
				);
			}
			const { rerender } = render(<Picker />);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);

			rerender(<Picker />);

			expect(trigger).toHaveTextContent("[Ada Lovelace-es]");
		});

		// Why these shapes: React Flight sends an async server label in its own row, as a string,
		// a one-item array, or a keyed fragment around one.
		test.each([
			["a lazy string", () => streamed("Ada Lovelace")],
			["a lazy one-item array", () => streamed(["Ada Lovelace"])],
			["a lazy keyed fragment", () => streamed(<Fragment key="row">{["Ada Lovelace"]}</Fragment>)],
		])("Select survives a refresh that sends a translated label in %s inline", (_, label) => {
			function Picker({ host }: { host: ReactNode }) {
				return (
					<Select.Root value="ada" open>
						<Select.Trigger>
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="ada" asChild>
								{host}
							</Select.Item>
							<Select.Item value="other" asChild>
								{streamed(<div>{label()}</div>)}
							</Select.Item>
						</Select.Content>
					</Select.Root>
				);
			}
			const { rerender } = render(<Picker host={streamed(<div>{label()}</div>)} />);
			translateTextNodes(document.body);

			rerender(<Picker host={<div>Ada Lovelace</div>} />);

			expect(screen.getByRole("combobox")).toHaveTextContent("Ada Lovelace");
			expect(screen.getAllByRole("option")).toHaveLength(2);
		});

		test("Select.Item asChild over Button asChild makes the inner button the option", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultValue="second">
					<Select.Trigger>
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="ada" asChild>
							<Button appearance="ghost" intent="neutral" asChild>
								<button type="button">Ada Lovelace</button>
							</Button>
						</Select.Item>
						<Select.Item value="second">Second option</Select.Item>
					</Select.Content>
				</Select.Root>,
			);
			await user.click(screen.getByRole("combobox"));
			await user.click(screen.getByRole("option", { name: "Ada Lovelace" }));

			const trigger = screen.getByRole("combobox");
			expect(trigger).toHaveTextContent("Ada Lovelace");
			expect(trigger.querySelector("button")).toBeNull();
		});

		test("Select.Trigger asChild keeps rendering when a translated bare string child swaps to an element", () => {
			function Picker({ label }: { label: ReactNode }) {
				return (
					<Select.Root>
						<Select.Trigger asChild>
							<button type="button">{label}</button>
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="apple">Apple</Select.Item>
						</Select.Content>
					</Select.Root>
				);
			}
			const { rerender } = render(<Picker label="Pick a fruit" />);
			const trigger = screen.getByRole("combobox");
			translateTextNodes(trigger);
			expect(trigger).toHaveTextContent("[Pick a fruit-es]");

			rerender(<Picker label={<strong>Pick a fruit</strong>} />);

			expect(findTranslatedFont(trigger)).toBeNull();
			expect(trigger.querySelector("strong")).toHaveTextContent("Pick a fruit");
		});

		test("Select.Trigger asChild survives a refresh that sends its translated streamed label inline", () => {
			const Picker = ({ host }: { host: ReactNode }) => (
				<Select.Root>
					<Select.Trigger asChild>{host}</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>
			);
			const { rerender } = render(
				<Picker host={streamed(<button type="button">{streamed("Pick a fruit")}</button>)} />,
			);
			translateTextNodes(document.body);

			rerender(<Picker host={<button type="button">Pick a fruit</button>} />);

			expect(screen.getByRole("combobox")).toHaveTextContent("Pick a fruit");
		});
	});

	describe("selecting a value", () => {
		test("picking an item notifies the deprecated onChange alias and submits the value under name", async () => {
			const user = userEvent.setup();
			const onChange = vi.fn<(value: string) => void>();
			const onValueChange = vi.fn<(value: string) => void>();
			render(
				<form aria-label="fruit form">
					{/* oxlint-disable-next-line typescript/no-deprecated -- Why: this test pins the deprecated alias. */}
					<Select.Root name="fruit" onChange={onChange} onValueChange={onValueChange}>
						<Select.Trigger>
							<Select.Value placeholder="Pick a fruit" />
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="apple">Apple</Select.Item>
							<Select.Item value="banana">Banana</Select.Item>
						</Select.Content>
					</Select.Root>
				</form>,
			);

			const trigger = screen.getByRole("combobox");
			await user.click(trigger);
			await user.click(await screen.findByRole("option", { name: "Banana" }));

			// `onChange` is the deprecated alias; consumers still on it must keep working.
			expect(onChange).toHaveBeenCalledTimes(1);
			expect(onChange).toHaveBeenLastCalledWith("banana");
			expect(onValueChange).toHaveBeenCalledTimes(1);
			expect(onValueChange).toHaveBeenLastCalledWith("banana");
			expect(trigger).toHaveTextContent("Banana");
			const form = screen.getByRole<HTMLFormElement>("form", { name: "fruit form" });
			expect(new FormData(form).get("fruit")).toBe("banana");
		});

		test("picks an item by its role with no IntersectionObserver or ResizeObserver, as in jsdom", async () => {
			vi.stubGlobal("IntersectionObserver", undefined);
			vi.stubGlobal("ResizeObserver", undefined);
			const user = userEvent.setup();
			render(
				<Select.Root>
					<Select.Trigger aria-label="Fruit">
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			await user.click(screen.getByRole("combobox", { name: "Fruit" }));
			await user.click(await screen.findByRole("option", { name: "Apple" }));

			expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveTextContent("Apple");
		});

		test("a closed list keeps its options hidden, and an item inside a wrapper component still labels the trigger after a keyboard pick", async () => {
			const user = userEvent.setup();
			// The trigger cannot find this label in Select.Root's children, so the item must report it.
			const Fruit = ({ value, children }: { value: string; children: ReactNode }) => (
				<Select.Item value={value}>{children}</Select.Item>
			);
			render(
				<Select.Root>
					<Select.Trigger>
						<Select.Value placeholder="Pick a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Fruit value="apple">Apple</Fruit>
						<Fruit value="banana">Banana</Fruit>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox");
			// Why hidden: the closed list stays in the DOM, so the server HTML holds each option.
			expect(screen.queryAllByRole("option")).toHaveLength(0);
			expect(screen.getAllByRole("option", { hidden: true })).toHaveLength(2);
			await user.tab();
			await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

			expect(screen.queryAllByRole("option")).toHaveLength(0);
			expect(trigger).toHaveTextContent("Banana");
		});

		// Red if a Ctrl-click on another link item reports its label: the selection stays, so the
		// trigger of an item that a wrapper component renders goes blank.
		test("a Ctrl-click on another link item keeps the trigger's label for the selected item", async () => {
			const user = userEvent.setup();
			const Page = ({ value, children }: { value: string; children: ReactNode }) => (
				<Select.Item value={value} asChild>
					<a href={`#${value}`}>{children}</a>
				</Select.Item>
			);
			render(
				<Select.Root defaultValue="docs">
					<Select.Trigger>
						<Select.Value placeholder="Pick a page" />
					</Select.Trigger>
					<Select.Content>
						<Page value="docs">Docs</Page>
						<Page value="blog">Blog</Page>
					</Select.Content>
				</Select.Root>,
			);
			const trigger = screen.getByRole("combobox");
			await user.click(trigger);

			expect(
				fireEvent.click(await screen.findByRole("option", { name: "Blog" }), { ctrlKey: true }),
			).toBe(true);
			await user.keyboard("{Escape}");

			expect(trigger).toHaveTextContent("Docs");
		});

		// Red if the option follows a chained host without an icon: the label then goes into the `<img>`, which throws.
		test("a function child that returns a chained host around an image renders", () => {
			const Host = ({
				asChild: _asChild,
				...props
			}: ComponentProps<typeof Slot> & { asChild?: boolean }) => <Slot {...props} />;
			render(
				<Select.Root defaultOpen>
					<Select.Trigger aria-label="Fruit" />
					<Select.Content>
						<Select.Item value="apple" textValue="Apple">
							{(props) => (
								<Host asChild>
									<img {...props} alt="Apple" />
								</Host>
							)}
						</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			expect(screen.getByRole("option")).toBeInTheDocument();
		});

		test("the trigger names the highlighted option while open, even after a Content that mounts first, and keeps no consumer value", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultOpen>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
						<Select.Item value="banana">Banana</Select.Item>
					</Select.Content>
					<Select.Trigger aria-label="Fruit" aria-activedescendant="custom" />
				</Select.Root>,
			);
			const trigger = screen.getByRole("combobox", { name: "Fruit" });
			expect(trigger).not.toHaveAttribute("aria-activedescendant");
			trigger.focus();
			await user.keyboard("{ArrowDown}");
			const apple = screen.getByRole("option", { name: "Apple" });
			expect(trigger).toHaveAttribute("aria-activedescendant", apple.id);
			await user.keyboard("{Escape}");
			expect(trigger).not.toHaveAttribute("aria-activedescendant");
		});

		test("a press of ArrowUp from the selected item labels the trigger with the highlighted one", async () => {
			const user = userEvent.setup();
			// The trigger cannot find these labels in Select.Root's children.
			const Items = () => (
				<>
					<Select.Item value="apple">Apple</Select.Item>
					<Select.Item value="banana">Banana</Select.Item>
				</>
			);
			render(
				<Select.Root defaultValue="banana">
					<Select.Trigger>
						<Select.Value placeholder="Pick a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Items />
					</Select.Content>
				</Select.Root>,
			);

			await user.tab();
			await user.keyboard("{Enter}");
			await user.keyboard("{ArrowUp}{Enter}");

			expect(screen.getByRole("combobox")).toHaveTextContent("Apple");
		});

		test("a closed select shows the current text of the selected item", async () => {
			const user = userEvent.setup();
			const Picker = ({ label }: { label: string }) => (
				<Select.Root defaultValue="apple">
					<Select.Trigger>
						<Select.Value placeholder="Pick a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">{label}</Select.Item>
					</Select.Content>
				</Select.Root>
			);
			const { rerender } = render(<Picker label="Apple" />);

			await user.click(screen.getByRole("combobox"));
			await user.keyboard("{Escape}");
			rerender(<Picker label="Pomme" />);

			expect(screen.getByRole("combobox")).toHaveTextContent("Pomme");
		});

		test("a list that opens from defaultOpen focuses the trigger, so Escape closes it", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root defaultOpen>
					<Select.Trigger aria-label="Fruit" />
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			const trigger = screen.getByRole("combobox", { name: "Fruit" });
			await screen.findByRole("option", { name: "Apple" });
			expect(trigger).toHaveFocus();
			await user.keyboard("{Escape}");
			expect(trigger).toHaveAttribute("aria-expanded", "false");
		});

		test("an unnamed required select blocks its form until it has a value", async () => {
			const user = userEvent.setup();
			render(
				<form aria-label="fruit form">
					<Select.Root required>
						<Select.Trigger aria-label="Fruit" />
						<Select.Content>
							<Select.Item value="apple">Apple</Select.Item>
						</Select.Content>
					</Select.Root>
				</form>,
			);

			const form = screen.getByRole<HTMLFormElement>("form", { name: "fruit form" });
			expect(form.checkValidity()).toBe(false);
			await user.click(screen.getByRole("combobox", { name: "Fruit" }));
			await user.click(await screen.findByRole("option", { name: "Apple" }));
			expect(form.checkValidity()).toBe(true);
		});

		test.each([
			{ name: "fruit", defaultValue: undefined, text: "Pick a fruit", submitted: "" },
			{ name: undefined, defaultValue: "banana", text: "Banana", submitted: null },
		])(
			"a form reset returns a select named $name to $defaultValue",
			async ({ name, defaultValue, text, submitted }) => {
				const user = userEvent.setup();
				render(
					<form aria-label="fruit form">
						<Select.Root name={name} defaultValue={defaultValue}>
							<Select.Trigger>
								<Select.Value placeholder="Pick a fruit" />
							</Select.Trigger>
							<Select.Content>
								<Select.Item value="apple">Apple</Select.Item>
								<Select.Item value="banana">Banana</Select.Item>
							</Select.Content>
						</Select.Root>
						<button type="reset">Reset</button>
					</form>,
				);

				const trigger = screen.getByRole("combobox");
				await user.click(trigger);
				await user.click(await screen.findByRole("option", { name: "Apple" }));
				expect(trigger).toHaveTextContent("Apple");
				await user.click(screen.getByRole("button", { name: "Reset" }));

				expect(trigger).toHaveTextContent(text);
				const form = screen.getByRole<HTMLFormElement>("form", { name: "fruit form" });
				expect(new FormData(form).get("fruit")).toBe(submitted);
			},
		);

		test("a form reset keeps the submitted default of an unchanged named select", async () => {
			const user = userEvent.setup();
			render(
				<form aria-label="fruit form">
					<Select.Root name="fruit" defaultValue="banana">
						<Select.Trigger aria-label="Fruit" />
						<Select.Content>
							<Select.Item value="banana">Banana</Select.Item>
						</Select.Content>
					</Select.Root>
					<button type="reset">Reset</button>
				</form>,
			);
			const form = screen.getByRole<HTMLFormElement>("form", { name: "fruit form" });
			await user.click(screen.getByRole("button", { name: "Reset" }));
			expect(new FormData(form).get("fruit")).toBe("banana");
		});

		test("a failed required check lands focus on the trigger", () => {
			render(
				<form aria-label="fruit form">
					<Select.Root name="fruit" required>
						<Select.Trigger aria-label="Fruit" />
					</Select.Root>
				</form>,
			);
			act(() => {
				screen
					.getByRole<HTMLFormElement>("form", { name: "fruit form" })
					.querySelector("select")
					?.focus();
			});
			expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveFocus();
		});

		test("a pick reaches the form's onChange", async () => {
			const user = userEvent.setup();
			const onFormChange = vi.fn<(event: unknown) => void>();
			render(
				<form onChange={onFormChange}>
					<Select.Root name="fruit">
						<Select.Trigger aria-label="Fruit" />
						<Select.Content>
							<Select.Item value="apple">Apple</Select.Item>
						</Select.Content>
					</Select.Root>
				</form>,
			);

			await user.click(screen.getByRole("combobox", { name: "Fruit" }));
			await user.click(await screen.findByRole("option", { name: "Apple" }));

			expect(onFormChange).toHaveBeenCalledTimes(1);
		});

		test("required marks the trigger aria-required", () => {
			render(
				<Select.Root required>
					<Select.Trigger aria-label="Fruit" />
				</Select.Root>,
			);
			expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveAttribute(
				"aria-required",
				"true",
			);
		});

		test("Select.Item renders its leading icon", async () => {
			const user = userEvent.setup();
			render(
				<Select.Root>
					<Select.Trigger>
						<Select.Value placeholder="Pick a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item icon={<CheckCircleIcon />} value="apple">
							Apple
						</Select.Item>
						<Select.Item value="banana">Banana</Select.Item>
					</Select.Content>
				</Select.Root>,
			);

			await user.click(screen.getByRole("combobox"));

			expect(
				(await screen.findByRole("option", { name: "Apple" })).querySelector('[data-slot~="icon"]'),
			).toBeInTheDocument();
			expect(
				screen.getByRole("option", { name: "Banana" }).querySelector('[data-slot~="icon"]'),
			).toBeNull();
		});
	});

	test("server markup shows the selected item's text and hydrates with no mismatch", () => {
		const element = (
			<form>
				<Select.Root name="fruit" defaultValue="banana">
					<Select.Trigger>
						<Select.Value placeholder="Pick a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="apple">Apple</Select.Item>
						<Select.Group>
							<Select.Item value="banana" translate="no">
								Banana
							</Select.Item>
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</form>
		);
		const container = document.createElement("div");
		container.innerHTML = renderToString(element);
		document.body.append(container);
		const serverTrigger = container.querySelector('[role="combobox"]');
		// Why: the value reads the selected item's label from the item elements,
		// so the first paint shows it before any item reports it.
		expect(serverTrigger?.textContent).toBe("Banana");
		// Why: the closed list is in the server HTML, hidden, as a native select's options are.
		const serverList = container.querySelector('[role="listbox"]');
		expect(serverList).toHaveAttribute("hidden");
		// Why: hydration keeps the server attributes, so `usePopup` sets `popover` at open.
		expect(serverList).not.toHaveAttribute("popover");
		expect(serverList?.querySelector('[role="option"][data-value="banana"]')).toHaveTextContent(
			"Banana",
		);
		expect(serverTrigger?.querySelector('[data-slot="select-item-label"]')).toHaveAttribute(
			"translate",
			"no",
		);
		expect(serverTrigger).toHaveAttribute("aria-expanded", "false");
		expect(container.querySelector("select")).toHaveValue("banana");
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn<(error: unknown) => void>();
		let root: ReturnType<typeof hydrateRoot> | undefined;
		act(() => {
			root = hydrateRoot(container, element, { onRecoverableError });
		});
		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(consoleError).toHaveBeenCalledTimes(0);
		expect(container.querySelector('[role="combobox"]')).toBe(serverTrigger);
		expect(serverTrigger).toHaveTextContent("Banana");
		act(() => {
			root?.unmount();
		});
		container.remove();
		consoleError.mockRestore();
	});
});

describe("Select.Item function child", () => {
	test("renders the returned element as the option, with the label span and check inside, and reports the highlight", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<() => void>();
		const renderItem = (value: string, label: string) => (
			<Select.Item value={value} textValue={label} onClick={onClick}>
				{(props, { highlighted }) => (
					<a {...props} href={`#${value}`} data-row-highlighted={String(highlighted)}>
						{label}
					</a>
				)}
			</Select.Item>
		);
		render(
			<Select.Root defaultValue="apple">
				<Select.Trigger aria-label="Fruit">
					<Select.Value />
				</Select.Trigger>
				<Select.Content>
					{renderItem("apple", "Apple")}
					{renderItem("banana", "Banana")}
				</Select.Content>
			</Select.Root>,
		);

		await user.click(screen.getByRole("combobox", { name: "Fruit" }));
		const apple = await screen.findByRole("option", { name: "Apple" });
		const banana = screen.getByRole("option", { name: "Banana" });
		expect(apple.tagName).toBe("A");
		expect(apple.querySelector("[data-slot=select-item-label]")).toHaveTextContent("Apple");
		expect(apple).toHaveAttribute("data-row-highlighted", "true");
		expect(banana).toHaveAttribute("data-row-highlighted", "false");

		await user.keyboard("{ArrowDown}");

		expect(banana).toHaveAttribute("data-row-highlighted", "true");
		expect(apple).toHaveAttribute("data-row-highlighted", "false");

		await user.click(banana);

		expect(onClick).toHaveBeenCalledTimes(1);
		expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveTextContent("Banana");
	});

	test("Select.Value shows the item's textValue in the server HTML", () => {
		const html = renderToString(
			<Select.Root defaultValue="apple">
				<Select.Trigger aria-label="Fruit">
					<Select.Value placeholder="Pick a fruit" />
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="apple" textValue="Apple">
						{(props) => <div {...props}>Apple</div>}
					</Select.Item>
				</Select.Content>
			</Select.Root>,
		);
		const container = document.createElement("div");
		container.innerHTML = html;

		expect(container.querySelector("[data-slot=select-item-label]")).toHaveTextContent("Apple");
	});

	test("a wrapper that omits a prop passes a function child, and Select.Value falls back to the value", () => {
		const Item = (props: Omit<ComponentProps<typeof Select.Item>, "icon">) => (
			<Select.Item {...props} />
		);
		const html = renderToString(
			<Select.Root defaultValue="apple">
				<Select.Trigger aria-label="Fruit">
					<Select.Value placeholder="Pick a fruit" />
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="apple">{(props) => <div {...props}>Apple</div>}</Select.Item>
					<Item value="banana">{(props) => <div {...props}>Banana</div>}</Item>
				</Select.Content>
			</Select.Root>,
		);
		const container = document.createElement("div");
		container.innerHTML = html;

		expect(container.querySelector("[data-slot=select-item-label]")).toHaveTextContent("apple");
	});
});

describe("a forwarded `type: undefined` keeps the default button type", () => {
	test.each([
		{ type: undefined, expected: "button" },
		{ type: "submit" as const, expected: "submit" },
	])('Region: type $type renders type="$expected"', ({ type, expected }) => {
		render(
			<form aria-label="Settings">
				<Select.Root>
					<Select.Trigger aria-label="Region" type={type} />
				</Select.Root>
			</form>,
		);
		expect(screen.getByRole("combobox", { name: "Region" })).toHaveAttribute("type", expected);
	});
});

describe("Select no selection", () => {
	// Red if an item with an empty value cannot be picked, or shows as a value.
	test("a closed item hosted by a native button does not submit the form", () => {
		render(
			<form>
				<Select.Root defaultValue="b">
					<Select.Trigger aria-label="Fruit">
						<Select.Value />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="a" asChild>
							{/* oxlint-disable-next-line react/button-has-type -- the bug needs a button with no type */}
							<button>Apple</button>
						</Select.Item>
						<Select.Item value="b">Banana</Select.Item>
					</Select.Content>
				</Select.Root>
			</form>,
		);
		expect(document.querySelector('[role="option"][data-value="a"]')).toHaveAttribute(
			"type",
			"button",
		);
	});

	test('picking an item with value="" clears the select and shows the placeholder, as a native empty option does', async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(
			<form aria-label="fruit form">
				<Select.Root name="fruit" defaultValue="apple" onValueChange={onValueChange}>
					<Select.Trigger aria-label="Fruit">
						<Select.Value placeholder="Pick a fruit" />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="">None</Select.Item>
						<Select.Item value="apple">Apple</Select.Item>
					</Select.Content>
				</Select.Root>
			</form>,
		);
		const trigger = screen.getByRole("combobox", { name: "Fruit" });
		await user.click(trigger);
		await user.click(screen.getByRole("option", { name: "None" }));
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(trigger).toHaveTextContent("Pick a fruit");
		const form = screen.getByRole<HTMLFormElement>("form", { name: "fruit form" });
		expect(new FormData(form).get("fruit")).toBe("");
	});
});
