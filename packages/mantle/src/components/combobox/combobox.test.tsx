import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { useEffect, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { Button } from "../button/button.js";
import * as Field from "../field/field-parts.js";
import * as Combobox from "./combobox-parts.js";

describe("Combobox", () => {
	test("an item that mounts with the value that selects it reads its selection in its ref", () => {
		const seen: boolean[] = [];
		const Picker = ({ ready }: { ready: boolean }) => (
			<Combobox.Root value={ready ? "b" : ""}>
				<Combobox.Input aria-label="Letter" />
				<Combobox.Content>
					{ready && (
						<Combobox.Item
							value="b"
							ref={(node) => {
								if (node != null) {
									seen.push(node.hasAttribute("data-selected"));
								}
							}}
						>
							B
						</Combobox.Item>
					)}
				</Combobox.Content>
			</Combobox.Root>
		);
		const { rerender } = render(<Picker ready={false} />);
		rerender(<Picker ready />);
		expect(seen).toEqual([true]);
	});

	test("a Tab into the input opens the list; focus from script does not", async () => {
		const user = userEvent.setup();
		render(
			<>
				<button type="button">Before</button>
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" />
					</Combobox.Content>
				</Combobox.Root>
			</>,
		);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		act(() => input.focus());
		expect(input).toHaveAttribute("aria-expanded", "false");
		act(() => screen.getByRole("button", { name: "Before" }).focus());

		await user.tab();

		expect(input).toHaveFocus();
		expect(input).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByRole("option", { name: "Apple" })).toBeInTheDocument();
	});

	test('given validation="error", renders the input with aria-invalid="true" and data-validation="error"', () => {
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" validation="error" />
			</Combobox.Root>,
		);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		expect(input).toHaveAttribute("aria-invalid", "true");
		expect(input).toHaveAttribute("data-validation", "error");
	});

	test('given validation="success", renders the input with aria-invalid="false" and data-validation="success"', () => {
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" validation="success" />
			</Combobox.Root>,
		);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		expect(input).toHaveAttribute("aria-invalid", "false");
		expect(input).toHaveAttribute("data-validation", "success");
	});

	test("inside Field.Item, the label names the input and Field.Control wires id, name, and describedby", () => {
		render(
			<Field.Item name="subdomain">
				<Field.Label>Subdomain</Field.Label>
				<Combobox.Root>
					<Field.Control>
						<Combobox.Input />
					</Field.Control>
				</Combobox.Root>
				<Field.Description>Start typing to filter.</Field.Description>
			</Field.Item>,
		);
		const input = screen.getByRole("combobox", { name: "Subdomain" });
		expect(input.id).not.toBe("");
		expect(screen.getByText("Subdomain")).toHaveAttribute("for", input.id);
		expect(input).toHaveAttribute("name", "subdomain");
		expect(input.getAttribute("aria-describedby")).toContain(
			screen.getByText("Start typing to filter.").id,
		);
	});

	test("rendered Field.Errors put the input into the error state", () => {
		render(
			<Field.Item name="subdomain">
				<Field.Label>Subdomain</Field.Label>
				<Combobox.Root>
					<Field.Control>
						<Combobox.Input />
					</Field.Control>
				</Combobox.Root>
				<Field.Errors messages={["Pick a subdomain."]} />
			</Field.Item>,
		);
		const input = screen.getByRole("combobox", { name: "Subdomain" });
		expect(input).toHaveAttribute("aria-invalid", "true");
		expect(input).toHaveAttribute("data-validation", "error");
	});

	describe("the text a pick writes", () => {
		const Owners = (props: { defaultValue?: string }) => (
			<form aria-label="owner form">
				<Combobox.Root name="owner" {...props}>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item value="usr_2a">Ada Lovelace</Combobox.Item>
						<Combobox.Item value="usr_7f">
							<span aria-hidden="true">GH</span>
							<span>Grace Hopper</span> <span>(admin)</span>
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>
				<button type="reset">Reset</button>
			</form>
		);

		// Red if a pick writes the ID, or the avatar initials, into the input.
		test("a pick writes the children's text without aria-hidden parts, and the form submits the value", async () => {
			const user = userEvent.setup();
			render(<Owners />);
			const input = screen.getByRole("combobox", { name: "Owner" });

			await user.type(input, "Gr");
			await user.click(screen.getByRole("option", { name: "Grace Hopper (admin)" }));

			expect(input).toHaveValue("Grace Hopper (admin)");
			const form = screen.getByRole<HTMLFormElement>("form", { name: "owner form" });
			expect(new FormData(form).get("owner")).toBe("usr_7f");

			// Why: a second pick of the same item changes no value, and the text must still come back.
			await user.keyboard("{Backspace}{ArrowDown}{Enter}");
			expect(input).toHaveValue("Grace Hopper (admin)");
		});

		// Red if a preset value shows an empty input, on the server or after a reset.
		test("a preset value shows its item's text on the server and after a form reset", async () => {
			const user = userEvent.setup();
			expect(renderToString(<Owners defaultValue="usr_7f" />)).toContain(
				'value="Grace Hopper (admin)"',
			);
			render(<Owners defaultValue="usr_7f" />);
			const input = screen.getByRole("combobox", { name: "Owner" });
			expect(input).toHaveValue("Grace Hopper (admin)");

			await user.clear(input);
			await user.type(input, "Ad");
			await user.keyboard("{Enter}");
			expect(input).toHaveValue("Ada Lovelace");
			await user.click(screen.getByRole("button", { name: "Reset" }));
			expect(input).toHaveValue("Grace Hopper (admin)");
		});
	});

	describe("the text a preset or changed value shows", () => {
		// Red if a controlled value that the app changes leaves the old item's text in the input.
		test("a controlled value that changes shows its item's text", () => {
			const owners = (value: string) => (
				<Combobox.Root value={value}>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item value="a">Ada</Combobox.Item>
						<Combobox.Item value="g">Grace</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>
			);
			const { rerender } = render(owners("a"));
			const input = screen.getByRole("combobox", { name: "Owner" });
			expect(input).toHaveValue("Ada");
			rerender(owners("g"));
			expect(input).toHaveValue("Grace");
			rerender(owners(""));
			expect(input).toHaveValue("");
		});

		// Red if a reset reads the default's text from a list that the filter changed.
		test("a reset restores the default's text after a filter hid its item", async () => {
			const user = userEvent.setup();
			const people = [
				{ id: "a", name: "Ada Lovelace" },
				{ id: "g", name: "Grace Hopper" },
			];
			const Filtered = () => {
				const [query, setQuery] = useState("");
				return (
					<form>
						<Combobox.Root name="owner" defaultValue="a" onInputValueChange={setQuery}>
							<Combobox.Input aria-label="Owner" />
							<Combobox.Content>
								{people
									.filter((person) => person.name.includes(query))
									.map((person) => (
										<Combobox.Item key={person.id} value={person.id}>
											{person.name}
										</Combobox.Item>
									))}
							</Combobox.Content>
						</Combobox.Root>
						<button type="reset">Reset</button>
					</form>
				);
			};
			render(<Filtered />);
			const input = screen.getByRole("combobox", { name: "Owner" });
			await user.clear(input);
			await user.type(input, "Grace");
			await user.keyboard("{Enter}");
			expect(input).toHaveValue("Grace Hopper");
			await user.click(screen.getByRole("button", { name: "Reset" }));
			expect(input).toHaveValue("Ada Lovelace");
		});

		// Red if a value with no item to read, or an item with no text, shows an empty input.
		test("a value with no text to read shows the value, preset and on a pick", async () => {
			const user = userEvent.setup();
			expect(
				renderToString(
					<Combobox.Root defaultValue="usr_7f">
						<Combobox.Input aria-label="Owner" />
						<Combobox.Content />
					</Combobox.Root>,
				),
			).toContain('value="usr_7f"');
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item value="usr_7f">
							<span aria-hidden="true">GH</span>
							<span hidden>hidden note</span>
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Owner" });
			await user.click(input);
			await user.click(screen.getByRole("option"));
			expect(input).toHaveValue("usr_7f");
		});
	});

	describe("Combobox.Item", () => {
		// Red if a disabled item runs a click handler or follows its link: a disabled "create" row
		// then acts. `Slot` runs the child's handler first, so only a capture guard stops it.
		test("a disabled asChild link runs no click handler and opens on neither a click nor a middle click", async () => {
			const user = userEvent.setup();
			const onItemClick = vi.fn<() => void>();
			const onLinkClick = vi.fn<() => void>();
			const onListCapture = vi.fn<() => void>();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content onClickCapture={onListCapture} onAuxClickCapture={onListCapture}>
						<Combobox.Item value="Apple" />
						<Combobox.Item value="Docs" disabled asChild onClick={onItemClick}>
							<a href="#docs" onClick={onLinkClick} onClickCapture={onLinkClick}>
								Docs
							</a>
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });

			await user.click(input);
			const docs = await screen.findByRole("option", { name: "Docs" });

			expect(fireEvent.click(docs)).toBe(false);
			// Why: a middle click fires `auxclick`, which opens a link in a new tab.
			expect(
				fireEvent(docs, new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 })),
			).toBe(false);
			expect(onItemClick).toHaveBeenCalledTimes(0);
			expect(onLinkClick).toHaveBeenCalledTimes(0);
			expect(input).toHaveValue("");
			expect(onListCapture).toHaveBeenCalledTimes(0);

			// Why: the guard must still run the caller's capture handlers for an enabled item.
			const apple = screen.getByRole("option", { name: "Apple" });
			fireEvent(apple, new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
			fireEvent.click(apple);
			expect(onListCapture).toHaveBeenCalledTimes(2);
			expect(input).toHaveValue("Apple");
		});

		// Red if a Ctrl- or ⌘-click on a link item picks it: the link opens in another tab, and this
		// tab loses the query the user typed.
		test.each([["ctrlKey"], ["metaKey"], ["shiftKey"], ["altKey"]] as const)(
			"a %s-modified click on a link item opens it elsewhere and keeps this list",
			async (modifier) => {
				const user = userEvent.setup();
				const onValueChange = vi.fn<(value: string) => void>();
				render(
					<Combobox.Root onValueChange={onValueChange}>
						<Combobox.Input aria-label="Page" />
						<Combobox.Content>
							<Combobox.Item value="Docs" asChild>
								<a href="#docs">Docs</a>
							</Combobox.Item>
						</Combobox.Content>
					</Combobox.Root>,
				);
				const input = screen.getByRole("combobox", { name: "Page" });
				await user.type(input, "do");

				// Why the return value: a prevented click would also stop the link from opening elsewhere.
				expect(
					fireEvent.click(await screen.findByRole("option", { name: "Docs" }), {
						[modifier]: true,
					}),
				).toBe(true);

				expect(onValueChange).not.toHaveBeenCalled();
				expect(input).toHaveValue("do");
				expect(screen.getByRole("listbox")).toBeInTheDocument();

				fireEvent.click(screen.getByRole("option", { name: "Docs" }));
				expect(onValueChange).toHaveBeenCalledWith("Docs");
				expect(input).toHaveValue("Docs");
			},
		);

		test.each<{ path: string; children?: ComponentProps<typeof Combobox.Item>["children"] }>([
			{ path: "plain", children: "Apple" },
			{ path: "asChild", children: <a href="/apple">Apple</a> },
			{ path: "function child", children: (props) => <div {...props}>Apple</div> },
		])("renders the icon before the label span ($path)", ({ path, children }) => {
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item
							value="Apple"
							asChild={path === "asChild"}
							icon={<svg data-testid="glyph" />}
						>
							{children}
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			const item = screen.getByRole("option", { name: "Apple" });
			const label = item.querySelector('[data-slot="combobox-item-label"]');
			expect(label).toHaveTextContent("Apple");
			// Why document order: the icon box before the label span is the documented part order.
			expect(screen.getByTestId("glyph").parentElement?.parentElement).toBe(item);
			expect(screen.getByTestId("glyph").parentElement?.nextElementSibling).toBe(label);
		});

		test("icon={false} renders the label span and no icon", () => {
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" icon={false} />
					</Combobox.Content>
				</Combobox.Root>,
			);

			const item = screen.getByRole("option", { name: "Apple" });
			expect(item.querySelector('[data-slot="combobox-item-label"]')).toHaveTextContent("Apple");
			expect(item.querySelector("svg")).toBeNull();
		});

		// Red if an item with no icon puts a label span inside the element you render: a void
		// element such as `<input>` then throws.
		test.each<{ path: string; item: ReactNode }>([
			{
				path: "asChild",
				item: (
					<Combobox.Item asChild value="settings">
						<input type="button" value="Settings" />
					</Combobox.Item>
				),
			},
			{
				path: "function child",
				item: (
					<Combobox.Item value="settings">
						{(props) => <input type="button" {...props} value="Settings" />}
					</Combobox.Item>
				),
			},
		])("with no icon, a void element renders as the option ($path)", ({ item }) => {
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Page" />
					<Combobox.Content>{item}</Combobox.Content>
				</Combobox.Root>,
			);

			const option = screen.getByRole("option");
			// Why tagName: the asChild and function-child swaps render your element as the option.
			expect(option.tagName).toBe("INPUT");
			expect(option).toHaveAttribute("value", "Settings");
		});

		test("a pick writes the label text and none from the icon", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item value="usr_7f" icon={<svg aria-label="Admin" data-testid="glyph" />}>
							Grace Hopper
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Owner" });

			await user.type(input, "Gr");
			expect(screen.getByTestId("glyph")).toBeInTheDocument();
			await user.click(screen.getByRole("option", { name: /Grace Hopper/ }));

			expect(input).toHaveValue("Grace Hopper");
		});

		// Red if a pick reads the whole option: the input then shows "AdminGrace Hopper".
		test("a pick writes the label text and none from a titled icon, which still names the option", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item
							value="usr_7f"
							icon={
								<svg>
									<title>Admin</title>
								</svg>
							}
						>
							Grace Hopper
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Owner" });

			await user.type(input, "Gr");
			await user.click(screen.getByRole("option", { name: "Admin Grace Hopper" }));

			expect(input).toHaveValue("Grace Hopper");
		});

		// Red if the item copies its label text when it renders: a label that updates on its own goes stale.
		test("a pick writes a label's current text", async () => {
			const user = userEvent.setup();
			const Label = () => {
				const [text, setText] = useState("Loading");
				useEffect(() => setText("Grace"), []);
				return text;
			};
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item value="usr_7f" icon={<svg />}>
							<Label />
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.click(await screen.findByRole("option", { name: "Grace" }));

			expect(screen.getByRole("combobox", { name: "Owner" })).toHaveValue("Grace");
		});

		// Red if a pick prefers a label span: main writes the whole option without `icon`.
		test("a pick without icon writes the whole option, label span or not", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="City" />
					<Combobox.Content>
						<Combobox.Item value="city-1">
							<span data-slot="combobox-item-label">Springfield</span>, IL
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.click(screen.getByRole("option", { name: /Springfield/ }));

			expect(screen.getByRole("combobox", { name: "City" })).toHaveValue("Springfield, IL");
		});

		// Red if a pick skips painted svg text: the input then gets the value.
		test("a pick keeps an svg label's painted text", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Grade" />
					<Combobox.Content>
						<Combobox.Item value="id_7">
							<svg viewBox="0 0 50 20">
								<text y="15">A+</text>
							</svg>
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.click(screen.getByRole("option"));

			expect(screen.getByRole("combobox", { name: "Grade" })).toHaveValue("A+");
		});

		// Red if the icon fragment slots onto a chained host: the link then loses the option's props.
		test("a function child that returns Button asChild stays an option with icon", async () => {
			const user = userEvent.setup();
			const onValueChange = vi.fn<(value: string) => void>();
			render(
				<Combobox.Root defaultOpen onValueChange={onValueChange}>
					<Combobox.Input aria-label="Page" />
					<Combobox.Content>
						<Combobox.Item value="docs" icon={false}>
							{(props) => (
								<Button {...props} asChild appearance="link" intent="neutral">
									<a href="#docs">Docs</a>
								</Button>
							)}
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.click(screen.getByRole("option", { name: "Docs" }));

			expect(onValueChange).toHaveBeenLastCalledWith("docs");
		});

		// Red if a pick reads the icon: a named icon's painted text then lands in the input.
		test("a pick writes no text from a named icon", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Country" />
					<Combobox.Content>
						<Combobox.Item
							value="jp"
							icon={
								<svg aria-label="Flag">
									<text>JP</text>
								</svg>
							}
						>
							Japan
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.click(screen.getByRole("option", { name: /Japan/ }));

			expect(screen.getByRole("combobox", { name: "Country" })).toHaveValue("Japan");
		});

		// Red if `icon` overwrites the slotted element's own pick text.
		test("a slotted element's data-text-value wins with icon set", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item asChild value="usr_7f" icon={false}>
							<div data-text-value="Grace">Grace Hopper (owner)</div>
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.click(screen.getByRole("option", { name: "Grace Hopper (owner)" }));

			expect(screen.getByRole("combobox", { name: "Owner" })).toHaveValue("Grace");
		});

		test("keeps rendering when a translated item's icon goes from false to an element", () => {
			const renderTree = (icon: ReactNode) => (
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="apple" icon={icon}>
							Apple
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>
			);
			const { rerender } = render(renderTree(false));
			translateTextNodes(screen.getByRole("option"));

			rerender(renderTree(<svg data-testid="glyph" />));

			expect(screen.getByRole("option")).toHaveTextContent("[Apple-es]");
			expect(screen.getByTestId("glyph")).toBeInTheDocument();
		});

		test("renders as an option, and a click writes its value into the input", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" />
						<Combobox.Item value="Banana" />
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });

			await user.click(input);
			const banana = await screen.findByRole("option", { name: "Banana" });
			expect(banana).toHaveAttribute("data-slot", "combobox-item");

			await user.click(banana);

			expect(input).toHaveValue("Banana");
		});

		test("the highlighted option is the selected one, and the input names it only while open", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" />
						<Combobox.Item value="Banana" />
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			expect(input).not.toHaveAttribute("aria-controls");

			await user.click(input);
			await user.keyboard("{ArrowDown}{ArrowDown}");

			expect(input).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
			expect(screen.getByRole("option", { name: "Banana" })).toHaveAttribute(
				"aria-selected",
				"true",
			);
			expect(screen.getByRole("option", { name: "Apple" })).not.toHaveAttribute("aria-selected");
		});

		test("Combobox.ItemValue splits the item value around the typed text", async () => {
			// `ItemValue` reads the item value from the item's context.
			// Catches dropping `value` from the item, which leaves it nothing to split.
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Banana">
							<Combobox.ItemValue />
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.type(screen.getByRole("combobox", { name: "Fruit" }), "Ba");

			// By role alone: happy-dom reports no `display` for the split spans, so
			// the name algorithm inserts a space and reads "Ba nana". A browser reads
			// "Banana". This list has one option.
			const option = await screen.findByRole("option");
			expect(option).toHaveTextContent("Banana");
			const textOf = (selector: string) =>
				Array.from(option.querySelectorAll(selector), (span) => span.textContent).join("");
			expect(textOf("[data-user-value]")).toBe("Ba");
			expect(textOf("[data-autocomplete-value]")).toBe("nana");
		});
		test("Combobox.ItemValue drops the last match when the item value changes", () => {
			// Catches offsets kept from the old label: the new label would split at the old match.
			const value = (itemValue: string, userValue: string) => (
				<Combobox.Root>
					<Combobox.ItemValue value={itemValue} userValue={userValue} />
				</Combobox.Root>
			);
			const { container, rerender } = render(value("Apple", "Ap"));
			rerender(value("Kiwi", "Ap"));
			const slices = container.querySelectorAll('[data-slot="combobox-item-value"] > span');
			expect(Array.from(slices, (span) => span.textContent)).toEqual(["Kiwi"]);
		});
	});

	test("a parent's new value shows its whole list on the next open", async () => {
		const user = userEvent.setup();
		const Fruits = ({ value }: { value: string }) => (
			<Combobox.Root value={value}>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple" />
					<Combobox.Item value="Banana" />
				</Combobox.Content>
			</Combobox.Root>
		);
		const { rerender } = render(<Fruits value="Apple" />);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		await user.click(input);
		await user.keyboard("{Control>}a{/Control}app{Escape}");
		await user.tab();
		rerender(<Fruits value="Banana" />);
		await user.click(input);
		expect(screen.getAllByRole("option")).toHaveLength(2);
	});

	test("a list that reopens after Escape marks only its highlighted option as selected", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root defaultValue="Banana">
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple" />
					<Combobox.Item value="Banana" />
				</Combobox.Content>
			</Combobox.Root>,
		);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		await user.click(input);
		await user.keyboard("{Escape}");
		await user.keyboard("{ArrowDown}");
		const selected = screen
			.getAllByRole("option")
			.filter((option) => option.getAttribute("aria-selected") === "true");
		expect(selected).toHaveLength(1);
		expect(input).toHaveAttribute("aria-activedescendant", selected[0]?.id);
	});

	test("a defaultInputValue filters the list when it opens, and the text a pick writes does not", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root defaultInputValue="an">
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple" />
					<Combobox.Item value="Banana" />
					<Combobox.Item value="Mango" />
				</Combobox.Content>
			</Combobox.Root>,
		);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		await user.click(input);
		expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
			"Banana",
			"Mango",
		]);
		await user.click(screen.getByRole("option", { name: "Mango" }));
		await user.click(input);
		expect(screen.getAllByRole("option")).toHaveLength(3);
	});

	describe("Combobox.ContentFooter", () => {
		const Releases = ({ onLoadMore }: { onLoadMore?: () => void }) => (
			<>
				<Combobox.Root>
					<Combobox.Input aria-label="Release" />
					<Combobox.Content>
						<Combobox.Item value="v1.2.0" />
						<Combobox.Item value="v1.1.0" />
						<Combobox.ContentFooter>
							<label>
								<input type="checkbox" /> Show expired
							</label>
							<button type="button" onClick={onLoadMore}>
								Load more
							</button>
						</Combobox.ContentFooter>
					</Combobox.Content>
				</Combobox.Root>
				<button type="button">Next field</button>
			</>
		);

		// Red if the closed list's footer watches for changes: it would focus the input on page load.
		test("a change in the footer of a closed list does not take focus from the page", async () => {
			const { rerender } = render(<Releases />);
			rerender(<Releases onLoadMore={() => {}} />);
			const footer = document.querySelector('[data-slot~="combobox-content-footer"]');
			footer?.append(document.createElement("span"));
			await act(async () => {});
			expect(screen.getByRole("combobox", { name: "Release" })).not.toHaveFocus();
		});

		test("the fields of a closed footer do not join the form", () => {
			render(
				<form aria-label="release form">
					<Combobox.Root>
						<Combobox.Input aria-label="Release" />
						<Combobox.Content>
							<Combobox.Item value="v1.2.0" />
							<Combobox.ContentFooter>
								<input name="draft" required />
							</Combobox.ContentFooter>
						</Combobox.Content>
					</Combobox.Root>
				</form>,
			);
			const form = screen.getByRole<HTMLFormElement>("form", { name: "release form" });
			expect(form.checkValidity()).toBe(true);
			expect(new FormData(form).get("draft")).toBeNull();
		});

		test("renders its controls after the listbox, not in it", async () => {
			const user = userEvent.setup();
			render(<Releases />);
			await user.click(screen.getByRole("combobox", { name: "Release" }));

			const listbox = screen.getByRole("listbox");
			const loadMore = screen.getByRole("button", { name: "Load more" });
			expect(listbox).not.toContainElement(loadMore);
			expect(loadMore.closest('[data-slot~="combobox-content-footer"]')).not.toBeNull();
			expect(within(listbox).getAllByRole("option")).toHaveLength(2);
		});

		test("Content's props, such as aria-busy, stay on the listbox", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Release" />
					<Combobox.Content aria-busy className="max-h-80">
						<Combobox.Item value="v1.2.0" />
					</Combobox.Content>
				</Combobox.Root>,
			);
			await user.click(screen.getByRole("combobox", { name: "Release" }));

			const listbox = screen.getByRole("listbox");
			expect(listbox).toHaveAttribute("aria-busy", "true");
			expect(listbox).toHaveAttribute("data-slot", "combobox-content");
		});

		test("Tab moves into the footer and keeps the list open, Shift+Tab returns to the input", async () => {
			const user = userEvent.setup();
			const onLoadMore = vi.fn<() => void>();
			render(<Releases onLoadMore={onLoadMore} />);
			const input = screen.getByRole("combobox", { name: "Release" });

			await user.click(input);
			await user.tab();
			expect(screen.getByRole("checkbox", { name: "Show expired" })).toHaveFocus();
			expect(input).toHaveAttribute("aria-expanded", "true");

			await user.tab();
			await user.keyboard("{Enter}");
			expect(onLoadMore).toHaveBeenCalledTimes(1);
			expect(input).toHaveAttribute("aria-expanded", "true");

			await user.tab({ shift: true });
			await user.tab({ shift: true });
			expect(input).toHaveFocus();
			expect(input).toHaveAttribute("aria-expanded", "true");
			await user.keyboard("{ArrowDown}");
			expect(input).toHaveAttribute(
				"aria-activedescendant",
				screen.getByRole("option", { name: "v1.1.0" }).id,
			);
		});

		test("with asChild and a footer, the consumer's element is the listbox", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Release" />
					<Combobox.Content asChild>
						<section aria-label="Releases">
							<Combobox.Item value="v1.2.0" />
							<Combobox.ContentFooter>
								<button type="button">Load more</button>
							</Combobox.ContentFooter>
						</section>
					</Combobox.Content>
				</Combobox.Root>,
			);
			await user.click(screen.getByRole("combobox", { name: "Release" }));

			const listbox = screen.getByRole("listbox", { name: "Releases" });
			expect(listbox.tagName).toBe("SECTION");
			expect(within(listbox).getByRole("option", { name: "v1.2.0" })).toBeInTheDocument();
			expect(listbox).not.toContainElement(screen.getByRole("button", { name: "Load more" }));
		});

		test("Tab skips an option rendered as a link and moves to the footer", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Page" />
					<Combobox.Content>
						<Combobox.Item value="Settings" asChild>
							<a href="#settings">Settings</a>
						</Combobox.Item>
						<Combobox.ContentFooter>
							<button type="button">Load more</button>
						</Combobox.ContentFooter>
					</Combobox.Content>
				</Combobox.Root>,
			);

			await user.click(screen.getByRole("combobox", { name: "Page" }));
			await user.tab();

			expect(screen.getByRole("button", { name: "Load more" })).toHaveFocus();
		});

		test("Escape in the footer closes the list and returns focus to the input", async () => {
			const user = userEvent.setup();
			render(<Releases />);
			const input = screen.getByRole("combobox", { name: "Release" });

			await user.click(input);
			await user.tab();
			await user.keyboard("{Escape}");

			expect(input).toHaveAttribute("aria-expanded", "false");
			expect(input).toHaveFocus();
		});

		test("Tab from the last footer control moves to the control after the field and closes the list", async () => {
			const user = userEvent.setup();
			render(<Releases />);
			const input = screen.getByRole("combobox", { name: "Release" });

			await user.click(input);
			await user.tab();
			await user.tab();
			await user.tab();

			expect(screen.getByRole("button", { name: "Next field" })).toHaveFocus();
			expect(input).toHaveAttribute("aria-expanded", "false");
		});

		test("with no footer, Tab leaves the field and closes the list", async () => {
			const user = userEvent.setup();
			render(
				<>
					<Combobox.Root>
						<Combobox.Input aria-label="Fruit" />
						<Combobox.Content>
							<Combobox.Item value="Apple" />
						</Combobox.Content>
					</Combobox.Root>
					<button type="button">Next field</button>
				</>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });

			await user.click(input);
			await user.tab();

			expect(screen.getByRole("button", { name: "Next field" })).toHaveFocus();
			expect(input).toHaveAttribute("aria-expanded", "false");
		});
	});

	describe("forms", () => {
		const Fruits = (props: { name?: string; required?: boolean; defaultValue?: string }) => (
			<form aria-label="fruit form">
				<Combobox.Root {...props}>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" />
						<Combobox.Item value="Banana" />
					</Combobox.Content>
				</Combobox.Root>
				<button type="reset">Reset</button>
			</form>
		);
		const fruitForm = () => screen.getByRole<HTMLFormElement>("form", { name: "fruit form" });

		test("the picked value submits under name, and the typed text does not", async () => {
			const user = userEvent.setup();
			render(<Fruits name="fruit" />);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.type(input, "Ban");
			expect(new FormData(fruitForm()).get("fruit")).toBe("");
			await user.click(screen.getByRole("option", { name: "Banana" }));
			expect(input).toHaveValue("Banana");
			expect([...new FormData(fruitForm()).entries()]).toEqual([["fruit", "Banana"]]);
		});

		test("a form reset returns the pick and the text to their defaults", async () => {
			const user = userEvent.setup();
			render(<Fruits name="fruit" defaultValue="Apple" />);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.click(input);
			await user.click(screen.getByRole("option", { name: "Banana" }));
			await user.click(screen.getByRole("button", { name: "Reset" }));
			expect(input).toHaveValue("Apple");
			expect(new FormData(fruitForm()).get("fruit")).toBe("Apple");
		});

		test("required blocks the submit until an item is picked, with or without a name", async () => {
			const user = userEvent.setup();
			render(<Fruits required />);
			expect(fruitForm().checkValidity()).toBe(false);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.type(input, "Apple");
			expect(fruitForm().checkValidity()).toBe(false);
			await user.keyboard("{Enter}");
			expect(fruitForm().checkValidity()).toBe(true);
		});

		test("with a Root name, only the pick submits, not the typed text", async () => {
			const user = userEvent.setup();
			render(
				<form aria-label="fruit form">
					<Combobox.Root name="fruit">
						<Combobox.Input aria-label="Fruit" name="fruit" />
						<Combobox.Content>
							<Combobox.Item value="Apple" />
						</Combobox.Content>
					</Combobox.Root>
				</form>,
			);
			await user.type(screen.getByRole("combobox", { name: "Fruit" }), "App");
			expect(new FormData(fruitForm()).getAll("fruit")).toEqual([""]);
		});

		test("a disabled combobox neither submits nor blocks the form", () => {
			render(
				<form aria-label="fruit form">
					<Combobox.Root name="fruit" required disabled defaultValue="Apple">
						<Combobox.Input aria-label="Fruit" />
					</Combobox.Root>
				</form>,
			);
			expect(screen.getByRole("combobox", { name: "Fruit" })).toBeDisabled();
			expect(new FormData(fruitForm()).getAll("fruit")).toEqual([]);
			expect(fruitForm().checkValidity()).toBe(true);
		});

		test("a failed required check lands focus on the visible input", () => {
			render(<Fruits name="fruit" required />);
			const hidden = fruitForm().querySelector<HTMLInputElement>('input[name="fruit"]');
			act(() => {
				hidden?.focus();
			});
			expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveFocus();
		});

		test("a reset of the form that Root's form names restores the defaults", async () => {
			const user = userEvent.setup();
			render(
				<>
					<form id="outside" aria-label="outside">
						<button type="reset">Reset</button>
					</form>
					<Combobox.Root form="outside" name="fruit" defaultValue="Apple" defaultInputValue="App">
						<Combobox.Input aria-label="Fruit" />
						<Combobox.Content>
							<Combobox.Item value="Apple" />
							<Combobox.Item value="Banana" />
						</Combobox.Content>
					</Combobox.Root>
				</>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.clear(input);
			await user.type(input, "Ban");
			await user.click(screen.getByRole("option", { name: "Banana" }));
			await user.click(screen.getByRole("button", { name: "Reset" }));
			expect(input).toHaveValue("App");
			const outside = screen.getByRole<HTMLFormElement>("form", { name: "outside" });
			expect(new FormData(outside).get("fruit")).toBe("Apple");
		});

		test("Enter runs the item's own onClick, so a preventDefault there cancels the pick", async () => {
			const user = userEvent.setup();
			const onClick = vi.fn<(event: unknown) => void>();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item
							value="Apple"
							onClick={(event) => {
								onClick(event);
								event.preventDefault();
							}}
						/>
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.click(input);
			await user.keyboard("{Enter}");
			expect(onClick).toHaveBeenCalledTimes(1);
			expect(input).toHaveValue("");
		});

		test("the picked item carries data-selected, and aria-selected follows the highlight", async () => {
			const user = userEvent.setup();
			render(<Fruits defaultValue="Banana" />);
			await user.click(screen.getByRole("combobox", { name: "Fruit" }));
			const apple = screen.getByRole("option", { name: "Apple" });
			const banana = screen.getByRole("option", { name: "Banana" });
			expect(apple).toHaveAttribute("aria-selected", "true");
			expect(apple).not.toHaveAttribute("data-selected");
			expect(banana).toHaveAttribute("data-selected", "");
			expect(banana).not.toHaveAttribute("aria-selected");
		});
	});

	describe("review fixes", () => {
		test("options that arrive after the keystroke still get the highlight, so Enter picks the first", async () => {
			const user = userEvent.setup();
			let resolve = (_items: string[]) => {};
			const Async = () => {
				const [items, setItems] = useState<string[]>([]);
				resolve = (next) => setItems(next);
				return (
					<Combobox.Root>
						<Combobox.Input aria-label="Fruit" />
						<Combobox.Content>
							{items.map((item) => (
								<Combobox.Item key={item} value={item} />
							))}
						</Combobox.Content>
					</Combobox.Root>
				);
			};
			render(<Async />);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.type(input, "b");
			await act(async () => {
				resolve(["Banana", "Blueberry"]);
			});
			await vi.waitFor(() => {
				expect(screen.getByRole("option", { name: "Banana" })).toHaveAttribute("data-highlighted");
			});
			await user.keyboard("{Enter}");
			expect(input).toHaveValue("Banana");
		});

		test("while an input method composes, the arrows and Escape belong to it", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" />
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.click(input);
			const composing = new KeyboardEvent("keydown", {
				key: "Escape",
				bubbles: true,
				cancelable: true,
				isComposing: true,
			});
			act(() => {
				input.dispatchEvent(composing);
			});
			expect(composing.defaultPrevented).toBe(false);
			expect(input).toHaveAttribute("aria-expanded", "true");
		});

		test("an asChild item with its own id still takes the highlight", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" asChild>
							<a id="apple-link" href="#apple">
								Apple
							</a>
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);
			await user.click(screen.getByRole("combobox", { name: "Fruit" }));
			const apple = screen.getByRole("option", { name: "Apple" });
			expect(apple).toHaveAttribute("id", "apple-link");
			expect(apple).toHaveAttribute("data-highlighted");
		});

		test("consumer onClick and onMouseDown run, and preventDefault in onClick cancels the pick", async () => {
			const user = userEvent.setup();
			const onMouseDown = vi.fn<() => void>();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content onMouseDown={onMouseDown}>
						<Combobox.Item value="Apple" onClick={(event) => event.preventDefault()} />
						<Combobox.Item value="Banana" />
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.click(input);
			await user.click(screen.getByRole("option", { name: "Apple" }));
			expect(onMouseDown).toHaveBeenCalledTimes(1);
			expect(input).toHaveValue("");
			await user.click(screen.getByRole("option", { name: "Banana" }));
			expect(input).toHaveValue("Banana");
		});

		test("a list that opens from defaultOpen focuses the input, so Escape closes it", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root defaultOpen>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" />
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await screen.findByRole("option", { name: "Apple" });
			expect(input).toHaveFocus();
			await user.keyboard("{Escape}");
			expect(input).toHaveAttribute("aria-expanded", "false");
		});

		test("Shift with an arrow selects text and leaves the list closed", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root defaultInputValue="Apple">
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" />
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			act(() => {
				input.focus();
			});
			await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
			expect(input).toHaveAttribute("aria-expanded", "false");
		});

		test("preventDefault on an asChild item's own onClick cancels the pick", async () => {
			const user = userEvent.setup();
			render(
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple" asChild>
							<a href="#apple" onClick={(event) => event.preventDefault()}>
								Apple
							</a>
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>,
			);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.click(input);
			await user.click(screen.getByRole("option", { name: "Apple" }));
			expect(input).toHaveValue("");
			expect(input).toHaveAttribute("aria-expanded", "true");
		});

		test("a selection and options that change in one update move the highlight to a live option", async () => {
			const user = userEvent.setup();
			let swap = () => {};
			const Swapping = () => {
				const [fruit, setFruit] = useState("Apple");
				swap = () => setFruit("Banana");
				return (
					<Combobox.Root value={fruit}>
						<Combobox.Input aria-label="Fruit" />
						<Combobox.Content>
							<Combobox.Item key={fruit} value={fruit} />
						</Combobox.Content>
					</Combobox.Root>
				);
			};
			render(<Swapping />);
			const input = screen.getByRole("combobox", { name: "Fruit" });
			await user.click(input);
			act(() => {
				swap();
			});
			await vi.waitFor(() => {
				expect(screen.getByRole("option", { name: "Banana" })).toHaveAttribute("data-highlighted");
			});
			await user.keyboard("{Enter}");
			expect(input).toHaveValue("Banana");
		});
	});

	test("hydrates server markup with no mismatch", () => {
		const element = (
			<Combobox.Root defaultInputValue="acme">
				<Combobox.Input aria-label="Domain" />
				<Combobox.Content>
					<Combobox.Item value="acme.ngrok.app">
						<Combobox.ItemValue />
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>
		);
		const container = document.createElement("div");
		container.innerHTML = renderToString(element);
		document.body.append(container);
		const serverInput = container.querySelector("input");
		expect(serverInput).toHaveValue("acme");
		expect(serverInput).toHaveAttribute("aria-expanded", "false");
		// Why: the closed list is in the server HTML, hidden.
		expect(container.querySelector('[data-slot="combobox-popup"]')).toHaveAttribute("hidden");
		// Why: hydration keeps the server attributes, so `usePopup` sets `popover` at open.
		expect(container.querySelector('[data-slot="combobox-popup"]')).not.toHaveAttribute("popover");
		expect(container.querySelector('[role="option"]')).toHaveAttribute(
			"data-value",
			"acme.ngrok.app",
		);
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn<(error: unknown) => void>();
		let root: ReturnType<typeof hydrateRoot> | undefined;
		act(() => {
			root = hydrateRoot(container, element, { onRecoverableError });
		});
		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(consoleError).toHaveBeenCalledTimes(0);
		expect(container.querySelector("input")).toBe(serverInput);
		act(() => {
			root?.unmount();
		});
		container.remove();
		consoleError.mockRestore();
	});
});

describe("Combobox.Item function child", () => {
	test("renders the returned element as the option and reports the highlight", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					{["Apple", "Banana"].map((fruit) => (
						<Combobox.Item key={fruit} value={fruit}>
							{(props, { highlighted }) => (
								<div {...props}>
									{fruit}
									{highlighted && <span data-testid="preview">{`${fruit} preview`}</span>}
								</div>
							)}
						</Combobox.Item>
					))}
				</Combobox.Content>
			</Combobox.Root>,
		);
		const input = screen.getByRole("combobox", { name: "Fruit" });

		await user.click(input);
		await user.keyboard("{ArrowDown}");
		const banana = await screen.findByRole("option", { name: /Banana/ });
		await user.hover(banana);

		expect(screen.getByTestId("preview")).toHaveTextContent("Banana preview");

		await user.click(banana);

		expect(input).toHaveValue("Banana");
	});
	// Red if the closed list keeps the highlight: a function child would still render as highlighted.
	test("Escape ends the highlight the function child reports", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple">
						{(props, { highlighted }) => (
							<div {...props}>
								Apple
								{highlighted && <span data-testid="preview">preview</span>}
							</div>
						)}
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>,
		);
		await user.click(screen.getByRole("combobox", { name: "Fruit" }));
		expect(screen.getByTestId("preview")).toBeInTheDocument();
		await user.keyboard("{Escape}");
		expect(screen.queryByTestId("preview")).not.toBeInTheDocument();
	});

	// Red if only an `asChild` button gets `type="button"`: a closed list's button would submit the form.
	test("a button that a function child returns does not submit the form", () => {
		render(
			<form>
				<Combobox.Root>
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="Apple">
							{/* oxlint-disable-next-line react/button-has-type -- Why: the case under test sets no type. */}
							{(props) => <button {...props}>Apple</button>}
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>
			</form>,
		);
		expect(document.querySelector('button[data-value="Apple"]')).toHaveAttribute("type", "button");
	});
});

describe("Combobox built-in filter", () => {
	const Vaults = (props: Partial<ComponentProps<typeof Combobox.Root>>) => (
		<Combobox.Root {...props}>
			<Combobox.Input aria-label="Vault" />
			<Combobox.Content>
				<Combobox.Group>
					<Combobox.GroupLabel>Production</Combobox.GroupLabel>
					<Combobox.Item value="v1">prod-deploy-keys</Combobox.Item>
					<Combobox.Item value="v2" keywords={["vault_42"]}>
						prod-database
					</Combobox.Item>
				</Combobox.Group>
				<Combobox.Group>
					<Combobox.GroupLabel>Staging</Combobox.GroupLabel>
					<Combobox.Item value="v3">staging-deploy-keys</Combobox.Item>
				</Combobox.Group>
				<Combobox.Empty>No vaults match</Combobox.Empty>
			</Combobox.Content>
		</Combobox.Root>
	);
	const shownOptions = () => screen.queryAllByRole("option").map((option) => option.textContent);

	// Red if the match reads only the start of the label, as the native typeahead does.
	test("typing hides each item with no match inside its text, keeps the order, and highlights the first match", async () => {
		const user = userEvent.setup();
		render(<Vaults />);
		const input = screen.getByRole("combobox", { name: "Vault" });
		await user.type(input, "ploy");
		expect(shownOptions()).toEqual(["prod-deploy-keys", "staging-deploy-keys"]);
		expect(input).toHaveAttribute(
			"aria-activedescendant",
			screen.getByRole("option", { name: "prod-deploy-keys" }).id,
		);
		expect(screen.getByText("No vaults match")).toHaveAttribute("hidden");
	});

	test("hides a group with no match, and matches a keyword that does not show", async () => {
		const user = userEvent.setup();
		render(<Vaults />);
		await user.type(screen.getByRole("combobox", { name: "Vault" }), "vault_42");
		expect(shownOptions()).toEqual(["prod-database"]);
		expect(screen.queryByRole("group", { name: "Staging" })).not.toBeInTheDocument();
	});

	test("shows Empty while no item matches, and Enter picks nothing", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(<Vaults onValueChange={onValueChange} />);
		await user.type(screen.getByRole("combobox", { name: "Vault" }), "deplyo{Enter}");
		expect(shownOptions()).toEqual([]);
		expect(screen.getByText("No vaults match")).not.toHaveAttribute("hidden");
		expect(onValueChange).toHaveBeenCalledTimes(0);
	});

	// Red if the text a pick writes filters the list that reopens.
	test("a list that reopens after a pick shows each item", async () => {
		const user = userEvent.setup();
		render(<Vaults />);
		const input = screen.getByRole("combobox", { name: "Vault" });
		await user.type(input, "staging{Enter}");
		expect(input).toHaveValue("staging-deploy-keys");
		await user.keyboard("{ArrowDown}");
		expect(shownOptions()).toHaveLength(3);
	});

	test("a custom filter decides the matches", async () => {
		const user = userEvent.setup();
		render(<Vaults filter={(text, query) => (text.endsWith(query) ? 1 : 0)} />);
		await user.type(screen.getByRole("combobox", { name: "Vault" }), "keys");
		expect(shownOptions()).toEqual(["prod-deploy-keys", "staging-deploy-keys"]);
	});

	test("shouldFilter={false} leaves each item as the consumer renders it", async () => {
		const user = userEvent.setup();
		render(<Vaults shouldFilter={false} />);
		await user.type(screen.getByRole("combobox", { name: "Vault" }), "zzz");
		expect(shownOptions()).toHaveLength(3);
		expect(screen.getByText("No vaults match")).toHaveAttribute("hidden");
	});

	const Fruits = ({
		hideApple = false,
		...props
	}: Partial<ComponentProps<typeof Combobox.Root>> & { hideApple?: boolean }) => (
		<Combobox.Root {...props}>
			<Combobox.Input aria-label="Fruit" />
			<Combobox.Content>
				<Combobox.Item value="Apple" hidden={hideApple} />
				<Combobox.Item value="Apricot" />
				<Combobox.Item value="Berry" />
			</Combobox.Content>
		</Combobox.Root>
	);

	// Red if the pass keeps its mark on a row that the caller hid after it.
	test("an item the caller hides while the query hides it stays hidden once the query clears", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<Fruits />);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		await user.type(input, "b");
		rerender(<Fruits hideApple />);
		await user.clear(input);
		await vi.waitFor(() => expect(shownOptions()).toEqual(["Apricot", "Berry"]));
	});

	// Red if the pass moves to the first match when the list opens on its last option.
	test("ArrowUp opens the list on the last match", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(
			<Combobox.Root defaultInputValue="ap" onValueChange={onValueChange}>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple" />
					<Combobox.Item value="Apricot" />
					<Combobox.Item value="Banana" />
				</Combobox.Content>
			</Combobox.Root>,
		);
		act(() => screen.getByRole("combobox", { name: "Fruit" }).focus());
		await user.keyboard("{ArrowUp}{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith("Apricot");
	});

	// Red if an item with no value renders `data-value=""`: the filter then hides it.
	test("an item with no value is static text that each query shows", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Owner" />
				<Combobox.Content>
					<Combobox.Item value="usr1">Ada</Combobox.Item>
					<Combobox.Item disabled>No owners match</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>,
		);
		await user.type(screen.getByRole("combobox", { name: "Owner" }), "zz");
		expect(shownOptions()).toEqual(["No owners match"]);
	});

	// Red if the filter reads only `data-text-value`, which is the value of a function child.
	test("a function child matches the text it shows", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Owner" />
				<Combobox.Content>
					<Combobox.Item value="usr7">
						{(props) => <div {...props}>Grace Hopper</div>}
					</Combobox.Item>
					<Combobox.Item value="usr8">
						{(props) => <div {...props}>Ada Lovelace</div>}
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>,
		);
		await user.type(screen.getByRole("combobox", { name: "Owner" }), "grace");
		expect(shownOptions()).toEqual(["Grace Hopper"]);
	});

	// Red if the observer skips `aria-hidden`: the row keeps a match on text it no longer shows.
	test("a change of aria-hidden alone filters the row again", async () => {
		const Row = ({ hideTag }: { hideTag: boolean }) => (
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple">
						Apple <span aria-hidden={hideTag}>fresh</span>
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Row hideTag={false} />);
		await user.type(screen.getByRole("combobox", { name: "Fruit" }), "fresh");
		expect(shownOptions()).toHaveLength(1);
		rerender(<Row hideTag />);
		await vi.waitFor(() => expect(shownOptions()).toEqual([]));
	});

	// Red if the selection key splits a value on the character it joins with.
	test("a value that holds U+0000 selects only its own item", () => {
		const value = "tenant\u0000project";
		render(
			<Combobox.Root defaultValue={value}>
				<Combobox.Input aria-label="Scope" />
				<Combobox.Content>
					<Combobox.Item value="tenant" />
					<Combobox.Item value="project" />
					<Combobox.Item value={value}>both</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>,
		);
		const selected = [...document.querySelectorAll("[data-selected]")].map((option) =>
			option.getAttribute("data-value"),
		);
		expect(selected).toEqual([value]);
	});

	// Red if Empty renders while closed: its fields would submit and validate with the form.
	test("a closed list's Empty adds no field to the form", () => {
		render(
			<form aria-label="Owner form">
				<Combobox.Root>
					<Combobox.Input aria-label="Owner" />
					<Combobox.Content>
						<Combobox.Item value="usr1">Ada</Combobox.Item>
						<Combobox.Empty>
							<input name="newName" required aria-label="New name" />
						</Combobox.Empty>
					</Combobox.Content>
				</Combobox.Root>
			</form>,
		);
		const form = screen.getByRole("form", { name: "Owner form" });
		expect(form).toBeInstanceOf(HTMLFormElement);
		expect([...new FormData(form as HTMLFormElement).keys()]).not.toContain("newName");
		expect((form as HTMLFormElement).checkValidity()).toBe(true);
	});

	// Red if the hydrated list keeps the server's unfiltered options.
	test("a default-open list filters by the default text after hydration", async () => {
		const element = (
			<Combobox.Root defaultOpen defaultInputValue="ban">
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple" />
					<Combobox.Item value="Banana" />
				</Combobox.Content>
			</Combobox.Root>
		);
		const container = document.createElement("div");
		container.innerHTML = renderToString(element);
		document.body.append(container);
		let root: ReturnType<typeof hydrateRoot> | undefined;
		act(() => {
			root = hydrateRoot(container, element);
		});
		await vi.waitFor(() =>
			expect(
				[...container.querySelectorAll('[role="option"]:not([hidden])')].map(
					(option) => option.textContent,
				),
			).toEqual(["Banana"]),
		);
		act(() => {
			root?.unmount();
		});
		container.remove();
	});
});

describe("Combobox round 3", () => {
	const shownOptions = () => screen.queryAllByRole("option").map((option) => option.textContent);
	const input = () => screen.getByRole("combobox", { name: "Fruit" });

	// Red if a closed list's option picks on a click, such as a form's implicit submission.
	test("a click on an option of a closed list picks nothing", () => {
		const onValueChange = vi.fn<(value: string) => void>();
		render(
			<Combobox.Root onValueChange={onValueChange}>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item asChild value="Apple">
						{/* oxlint-disable-next-line react/button-has-type -- Why: the case under test sets type to undefined. */}
						<button type={undefined}>Apple</button>
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>,
		);
		const option = document.querySelector<HTMLElement>('[data-value="Apple"]');
		expect(option?.closest("[hidden]")).not.toBeNull();
		act(() => option?.click());
		expect(onValueChange).toHaveBeenCalledTimes(0);
	});

	// Red if an old move waits past a keystroke that asks for no highlight.
	test("with autoSelect off, a move that found nothing does not return as the text changes", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(
			<Combobox.Root onValueChange={onValueChange}>
				<Combobox.Input aria-label="Fruit" autoSelect={false} />
				<Combobox.Content>
					<Combobox.Item value="Apple" />
				</Combobox.Content>
			</Combobox.Root>,
		);
		await user.type(input(), "ax{ArrowDown}{Backspace}");
		expect(shownOptions()).toEqual(["Apple"]);
		expect(input()).not.toHaveAttribute("aria-activedescendant");
	});

	// Red if a move that found no option ignores an option that turns enabled in place.
	test("a match that turns enabled in place takes the highlight", async () => {
		const Items = ({ disabled }: { disabled: boolean }) => (
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple" disabled={disabled} />
				</Combobox.Content>
			</Combobox.Root>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Items disabled />);
		await user.type(input(), "ap");
		expect(input()).not.toHaveAttribute("aria-activedescendant");
		rerender(<Items disabled={false} />);
		await vi.waitFor(() => expect(input()).toHaveAttribute("aria-activedescendant"));
	});

	// Red if the cleanup drops the caller's `hidden` queued in the closing commit.
	test("an item the caller hides as the list closes stays hidden", async () => {
		const Items = ({ open, hideApple }: { open: boolean; hideApple: boolean }) => (
			<Combobox.Root open={open} onOpenChange={() => {}}>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item value="Apple" hidden={hideApple} />
					<Combobox.Item value="Berry" />
				</Combobox.Content>
			</Combobox.Root>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Items open hideApple={false} />);
		await user.type(input(), "b");
		rerender(<Items open={false} hideApple />);
		rerender(<Items open hideApple />);
		await user.clear(input());
		await vi.waitFor(() => expect(shownOptions()).toEqual(["Berry"]));
	});

	// Red if the outer list's observer takes the marks of the footer's picker.
	test("a picker in the footer keeps its own filter", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root defaultOpen>
				<Combobox.Input aria-label="Outer" />
				<Combobox.Content>
					<Combobox.Item value="Paris" />
					<Combobox.ContentFooter>
						<Combobox.Root>
							<Combobox.Input aria-label="Fruit" />
							<Combobox.Content>
								<Combobox.Item value="Apple" />
								<Combobox.Item value="Berry" />
							</Combobox.Content>
						</Combobox.Root>
					</Combobox.ContentFooter>
				</Combobox.Content>
			</Combobox.Root>,
		);
		await user.type(input(), "b");
		const inner = () =>
			[...document.querySelectorAll('[data-value="Apple"], [data-value="Berry"]')]
				.filter((option) => !(option as HTMLElement).hidden)
				.map((option) => option.textContent);
		await vi.waitFor(() => expect(inner()).toEqual(["Berry"]));
		await user.clear(input());
		await user.type(input(), "a");
		await vi.waitFor(() => expect(inner()).toEqual(["Apple"]));
	});

	// Red if the filter reads the text of an `<input type="button">` host, which has none.
	test("an input button option matches the label it shows", async () => {
		const user = userEvent.setup();
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					<Combobox.Item asChild value="settings">
						<input type="button" value="Settings" />
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>,
		);
		await user.type(input(), "sett");
		expect(document.querySelector('[data-value="settings"]')).not.toHaveAttribute("hidden");
	});
});

describe("Combobox reset", () => {
	// Red if the reset writes the first render's label: the old text would filter out every item.
	test("a reset after the default item is renamed shows its new text and an unfiltered list", async () => {
		const Fruits = ({ appleText }: { appleText: string }) => (
			<form aria-label="fruit form">
				<Combobox.Root name="fruit" defaultValue="a">
					<Combobox.Input aria-label="Fruit" />
					<Combobox.Content>
						<Combobox.Item value="a">{appleText}</Combobox.Item>
						<Combobox.Item value="b">Berry</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>
			</form>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Fruits appleText="Apple" />);
		const input = screen.getByRole("combobox", { name: "Fruit" });
		expect(input).toHaveValue("Apple");
		await user.click(input);
		await user.click(screen.getByRole("option", { name: "Berry" }));
		rerender(<Fruits appleText="Apricot" />);
		const form = screen.getByRole("form", { name: "fruit form" });
		act(() => {
			if (form instanceof HTMLFormElement) {
				form.reset();
			}
		});
		expect(input).toHaveValue("Apricot");
		await user.click(input);
		expect(screen.queryAllByRole("option").map((option) => option.textContent)).toEqual([
			"Apricot",
			"Berry",
		]);
	});
});

describe("Combobox renders", () => {
	// Red if items read the root's state: each keystroke would render every item again.
	test("typing renders no item again", async () => {
		const renders = new Map<string, number>();
		const Row = ({ name, ...props }: ComponentProps<"div"> & { name: string }) => {
			renders.set(name, (renders.get(name) ?? 0) + 1);
			return <div {...props}>{name}</div>;
		};
		const user = userEvent.setup();
		render(
			<Combobox.Root>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Content>
					{["Apple", "Banana", "Cherry"].map((name) => (
						<Combobox.Item key={name} value={name} asChild>
							<Row name={name} />
						</Combobox.Item>
					))}
				</Combobox.Content>
			</Combobox.Root>,
		);
		await user.click(screen.getByRole("combobox", { name: "Fruit" }));
		renders.clear();
		await user.keyboard("an");
		expect(Object.fromEntries(renders)).toEqual({});
	});
});
