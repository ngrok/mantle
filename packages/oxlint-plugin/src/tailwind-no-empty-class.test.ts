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
		// A cva or tv recipe names its variants with keys that are not classes.
		{
			code: 'cva("p-4", { variants: { size: { "text-md": "text-sm" } }, compoundVariants: [{ size: "text-md", class: "p-2" }], defaultVariants: { size: "text-md" } });',
			options,
		},
		// A token that runs into an interpolation is part of a class the code builds.
		{ code: "<div className={`p-4 bg-card-muted${alpha} ${breakpoint}text-md m-1`} />", options },
		// An object value in a class call is a condition, not a class.
		{ code: 'cx({ "p-4": "text-md" });', options },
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
		// A class call nested in another function still reports, once.
		{
			code: '<div className={wrap(cx("bg-gray-150"))} />',
			options,
			errors: [empty("bg-gray-150")],
		},
		{ code: 'cx(on && fn(cn("text-md")));', options, errors: [empty("text-md")] },
		// A recipe's class lists still report, in a variant and in a compound variant.
		{
			code: 'tv({ base: "p-4", variants: { tone: { muted: "text-md" } }, compoundVariants: [{ tone: "muted", className: "bg-card-muted" }] });',
			options,
			errors: [empty("text-md"), empty("bg-card-muted")],
		},
		// The last colon of `url(a:b)` sits inside brackets, so it does not end the variant.
		{
			code: '<div className="hoverx:bg-[url(a:b)]" />',
			options,
			errors: [
				{
					message:
						"`hoverx:bg-[url(a:b)]` has a variant this Tailwind theme does not define, so it does nothing. Use a variant the theme defines.",
				},
			],
		},
		// An unknown variant on a utility with an arbitrary value.
		{
			code: '<div className="hoverx:w-[21.4px]" />',
			options,
			errors: [
				{
					message:
						"`hoverx:w-[21.4px]` has a variant this Tailwind theme does not define, so it does nothing. Use a variant the theme defines.",
				},
			],
		},
		// A class call in a condition value still reports, on its own visit.
		{ code: 'cx({ "p-4": cn("text-md") });', options, errors: [empty("text-md")] },
		// An escaped selector defines its whole name, not the part before the escape.
		{ code: '<div className="bg-gray-150" />', options, errors: [empty("bg-gray-150")] },
		{
			code: '<Dialog contentClassName="bg-card-muted" />',
			options,
			errors: [empty("bg-card-muted")],
		},
	],
});
