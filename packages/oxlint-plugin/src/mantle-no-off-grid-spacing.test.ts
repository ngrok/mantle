import { mantleNoOffGridSpacing } from "./mantle-no-off-grid-spacing.ts";
import { ruleTester } from "./rule-tester.ts";

function errorsFor(...cases: [token: string, pixels: number, step: string][]) {
	return cases.map(([token, pixels, step]) => ({
		message: `\`${token}\` puts ${pixels}px of space off the spacing scale. Use a step of the scale, such as \`${step}\` (${Number(/(\d+)!?$/.exec(step)?.[1]) * 4}px). The scale moves in 4px steps, with 2px half steps, such as \`gap-1.5\`, for tight space inside a control.`,
	}));
}

ruleTester.run("mantle-no-off-grid-spacing", mantleNoOffGridSpacing, {
	valid: [
		'<div className="p-3 gap-1.5 -mt-2 space-y-4 px-0.5" />',
		// An arbitrary length on the scale, and 1px for a border offset.
		'<div className="mt-[8px] p-[0.375rem] -mx-px m-[1px]" />',
		// Not a spacing utility.
		'<div className="w-[13px] top-[3px] text-[13px]" />',
		// A token that runs into an interpolation is part of a class the code builds.
		"<div className={`${edge}p-[13px]`} />",
		// Tailwind generates no CSS for these, and another rule reports them.
		'<div className="-p-[3px] -gap-1.25 gap-1.4 p-[-3px]" />',
		// A length the check cannot convert.
		'<div className="p-[3em] gap-[var(--gap)]" />',
	],
	invalid: [
		{
			code: '<div className="p-[13px]" />',
			errors: errorsFor(["p-[13px]", 13, "p-3"]),
		},
		// A quarter step, a rem length, a negative margin, and a variant. The suggestion keeps the
		// variant and the important modifier.
		{
			code: '<div className={cx("gap-1.25 md:px-[0.3rem]!", open && "-mt-[3px]")} />',
			errors: errorsFor(
				["gap-1.25", 5, "gap-1"],
				["md:px-[0.3rem]!", 4.8, "md:px-1!"],
				["-mt-[3px]", 3, "-mt-1"],
			),
		},
		// Logical block utilities, and a negative length inside the brackets.
		{
			code: '<div className="between:mbe-1.25 pbs-[13px] mt-[-13px]" />',
			errors: errorsFor(
				["between:mbe-1.25", 5, "between:mbe-1"],
				["pbs-[13px]", 13, "pbs-3"],
				["mt-[-13px]", 13, "-mt-3"],
			),
		},
	],
});
