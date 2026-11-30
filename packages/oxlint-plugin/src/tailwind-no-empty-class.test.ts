import path from "node:path";
import { ruleTester } from "./rule-tester.ts";
import { tailwindNoEmptyClass } from "./tailwind-no-empty-class.ts";

const options = [{ cssEntry: path.join(import.meta.dirname, "fixtures/theme.css") }];

/** The report for a class that parses as a utility but generates no CSS. */
function empty(className: string) {
	return {
		message: `\`${className}\` generates no CSS in this Tailwind theme, so it does nothing. Use a class the theme defines. If it is a marker class, such as a test hook, add it to the rule's \`allow\` list.`,
	};
}

ruleTester.run("tailwind-no-empty-class", tailwindNoEmptyClass, {
	valid: [
		// A token the theme adds, and a variant the theme adds.
		{ code: '<div className="bg-brand pointer-fine:p-4" />', options },
		// Markers that hold no style compile to nothing on purpose, but Tailwind does not parse them as utilities.
		{ code: '<div className="group peer group/card peer/field" />', options },
		// A class that a plain CSS rule in the entry defines, though Tailwind reads it as an empty utility.
		{ code: '<a className="text-underline" />', options },
		// An arbitrary value and an arbitrary variant.
		{ code: '<div className="w-[21.4px] [&:hover]:p-4" />', options },
		// A string that is data, not a class: another function, a comparison, and a data attribute.
		{ code: 'element.style.setProperty("bg-gray-150", "0");', options },
		{ code: 'cx(format("bg-gray-150"), state === "w-21.4" && "p-4");', options },
		{ code: '<div data-tone="bg-gray-150" />', options },
		// The left side of `&&` passes through only when it is falsy, so it never becomes a class.
		{ code: 'cx((on ? "text-md" : "") && "p-4");', options },
		// The allow list.
		{ code: '<div className="list-class" />', options: [{ ...options[0], allow: ["list-class"] }] },
		// A test file passes marker classes to assert they land.
		{ code: '<div className="list-class" />', options, filename: "list.test.tsx" },
		// No theme, no check.
		'<div className="bg-gray-150" />',
	],
	invalid: [
		{ code: '<div className="p-4 bg-gray-150" />', options, errors: [empty("bg-gray-150")] },
		// A spacing step that is not a multiple of 0.25.
		{ code: '<div className="w-21.4 w-21.5" />', options, errors: [empty("w-21.4")] },
		{
			code: '<div className="hoverx:p-4" />',
			options,
			errors: [
				{
					message:
						"`hoverx:p-4` has a variant this Tailwind theme does not define, so it does nothing. Use a variant the theme defines.",
				},
			],
		},
		// A class function inside `className` reports once, not once per visit.
		{
			code: '<div className={cx("bg-gray-150", on && "text-md", { "bg-card-muted": on })} />',
			options,
			errors: [empty("bg-gray-150"), empty("text-md"), empty("bg-card-muted")],
		},
		// A ternary branch, either side of `??`, and a template quasi.
		{
			code: '<div className={on ? `p-4 text-md ${size}` : props.className ?? "bg-card-muted"} />',
			options,
			errors: [empty("text-md"), empty("bg-card-muted")],
		},
		// A member call, an unquoted object key, and the nested values of `cva`.
		{
			code: 'utils.cn({ blur0: true }); cva("p-4", { variants: { tone: { muted: "text-md" } } });',
			options,
			errors: [empty("text-md")],
		},
		// Tailwind applies a variant to a utility only, never to a plain CSS class.
		{
			code: '<a className="hover:text-underline" />',
			options,
			errors: [empty("hover:text-underline")],
		},
		{
			code: '<Dialog contentClassName="bg-card-muted" />',
			options,
			errors: [empty("bg-card-muted")],
		},
	],
});
