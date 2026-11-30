import { mantleNoImportantOverride } from "./mantle-no-important-override.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Button } from "@ngrok/mantle/button";
import { Combobox } from "@ngrok/mantle/combobox";
import { cx } from "@ngrok/mantle/cx";
`;

function error(classes: string, part: string) {
	return {
		message: `${classes} the styles of \`${part}\`. Use the part's variant or another part for this look. If no mantle part fits, report the gap with the mantle MCP \`report_gap\` tool.`,
	};
}

ruleTester.run("mantle-no-important-override", mantleNoImportantOverride, {
	valid: [
		`${IMPORTS}<Button className="w-full" />`,
		// An element that is not a mantle part owns its styles.
		`${IMPORTS}<div className="p-4!" />`,
		`import { Button } from "./button";\n<Button className="p-4!" />`,
		// A string in a comparison or another call is data.
		`${IMPORTS}<Button className={cx(mode === "p-4!" && "w-full")} />`,
		// The left side of `&&` passes through only when it is falsy, so it never becomes a class.
		`${IMPORTS}<Button className={cx((on ? "p-4!" : "") && "w-full")} />`,
		`${IMPORTS}<Button className={format("p-4!")} />`,
		// An arbitrary value that holds a `!` inside it.
		`${IMPORTS}<Button className="[&:not(.x)]:p-4 content-['!a'] before:content-['Note:!']" />`,
		// A value in a class dictionary is a condition, not a class.
		`${IMPORTS}<Button className={cx({ "w-full": "p-4!" })} />`,
		// A local binding shadows the mantle import.
		`${IMPORTS}function Demo({ Button }) { return <Button className="p-4!" />; }`,
	],
	invalid: [
		{
			code: `${IMPORTS}<Combobox.Item className="items-start! py-2! gap-3" />`,
			errors: [error("`items-start!`, `py-2!` override", "Combobox.Item")],
		},
		// The legacy prefix form, behind a variant, and a class in a branch.
		{
			code: `${IMPORTS}<Button className={cx("hover:!bg-black", on && "p-1!")} />`,
			errors: [error("`hover:!bg-black`, `p-1!` override", "Button")],
		},
		// A key in a class dictionary is a class.
		{
			code: `${IMPORTS}<Button className={cx({ "p-4!": on })} />`,
			errors: [error("`p-4!` overrides", "Button")],
		},
		{
			code: `${IMPORTS}<Button className={on ? \`p-1!\` : "p-2"} />`,
			errors: [error("`p-1!` overrides", "Button")],
		},
	],
});
