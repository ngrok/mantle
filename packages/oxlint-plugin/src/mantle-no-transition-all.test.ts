import { mantleNoTransitionAll } from "./mantle-no-transition-all.ts";
import { ruleTester } from "./rule-tester.ts";

function errorsFor(...tokens: string[]) {
	return tokens.map((token) => ({
		message: `\`${token}\` transitions every property that changes, also a width, a padding, or a border width, which lay out the page on each frame. Name the properties that move, such as \`transition-[opacity,translate]\` or \`transition-colors\`.`,
	}));
}

ruleTester.run("mantle-no-transition-all", mantleNoTransitionAll, {
	valid: [
		'<div className="transition transition-colors transition-[opacity,translate] transition-none" />',
		// An arbitrary value that names a property with "all" in it, and a class with no transition.
		'<div className="transition-[tall] [transition:opacity_200ms] all-none" />',
	],
	invalid: [
		{
			code: '<div className="transition-all duration-200" />',
			errors: errorsFor("transition-all"),
		},
		// A variant, the important mark, an arbitrary list, and the shorthand, inside `cx`.
		{
			code: '<div className={cx("hover:transition-all!", open && "transition-[opacity,_all] [transition:all_150ms]")} />',
			errors: errorsFor(
				"hover:transition-all!",
				"transition-[opacity,_all]",
				"[transition:all_150ms]",
			),
		},
		// The longhand, and `all` after the duration in the shorthand.
		{
			code: '<div className="[transition-property:all] [transition:200ms_all] transition-[ALL]" />',
			errors: errorsFor("[transition-property:all]", "[transition:200ms_all]", "transition-[ALL]"),
		},
	],
});
