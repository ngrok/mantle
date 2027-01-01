import { mantleNoPressedSingleSelect } from "./mantle-no-pressed-single-select.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Button } from "@ngrok/mantle/button";\n`;

const error = {
	message:
		"`aria-pressed` marks the one picked option among the buttons this callback renders, so each announces as an on/off toggle, and arrow keys do not move between them. For a view or mode switch, use `SegmentedControl` from `@ngrok/mantle/segmented-control`. For a choice in a form, use `RadioGroup` from `@ngrok/mantle/radio-group`. For the current item in a list, such as the open session, set `aria-current` instead.",
};

ruleTester.run("mantle-no-pressed-single-select", mantleNoPressedSingleSelect, {
	valid: [
		// One toggle on its own is what `aria-pressed` is for.
		`${IMPORTS}<Button appearance="outlined" intent="neutral" aria-pressed={previous} onClick={toggle}>Previous</Button>`,
		// Independent toggles: each item turns on and off by itself.
		`views.map((line) => <button key={line.key} aria-pressed={visible.has(line.key)} />)`,
		`views.map((line) => <button key={line.key} aria-pressed={line.visible} />)`,
		// A test of the item alone picks nothing from outside the list.
		`views.map((item) => <button key={item.id} aria-pressed={item.kind === "beta"} />)`,
		`views.map((item) => <button key={item.id} aria-pressed={item.a === item.b} />)`,
		// A pick test outside a `.map()` is one toggle.
		`<button aria-pressed={view === "grid"} />`,
		// `aria-current` is the right attribute for the current item in a list.
		`sessions.map((session) => <button key={session.id} aria-current={session.id === active.id} />)`,
		// An inner `.map()` reads its own callback only.
		`rows.map((row) => cells.map((cell) => <button key={cell} aria-pressed={row === selected} />))`,
		// A local that reads the item is the item, so this test reads the item alone.
		`items.map((item) => {\n\tconst id = item.id;\n\treturn <button key={id} aria-pressed={item.parentId === id} />;\n})`,
		`items.map((item) => {\n\tconst other = item.b;\n\treturn <button key={item.id} aria-pressed={item.a === other} />;\n})`,
		// A lookup keyed by the item reads the item, so several flags can be on.
		`flags.map((flag) => <button key={flag.key} aria-pressed={values[flag.key] === flag.onValue} />)`,
		// A local that does not read the item is not outside state.
		`items.map((item) => {\n\tlet pref = load();\n\treturn <button key={item.id} aria-pressed={item.value === pref} />;\n})`,
		// An absence check picks nothing.
		`flags.map((flag) => <button key={flag.key} aria-pressed={flag.disabledAt === undefined} />)`,
		// A \`let\` can change after its initializer.
		`items.map((item) => {\n\tlet picked = item.id === active;\n\tpicked = visible.has(item.id);\n\treturn <button key={item.id} aria-pressed={picked} />;\n})`,
		// The receiver runs outside the callback.
		`[<button key="a" aria-pressed={value === saved} />].map((value) => <li>{value}</li>)`,
		// A nested function's own parameter hides the map's, and hides a pick local too.
		`items.map((item) => {\n\tconst picked = item === selected;\n\treturn <Row key={item.id} render={(picked) => <button aria-pressed={picked} />} />;\n})`,
		`items.map((item) => <List key={item.id} renderRow={(item) => <button aria-pressed={item === selected} />} />)`,
	],
	invalid: [
		{
			// Outside state read through \`this\` or a call.
			code: `class Chooser {\n\trender() {\n\t\treturn views.map((v) => <button key={v} aria-pressed={v === this.state.view} />);\n\t}\n}`,
			errors: [error],
		},
		{
			code: `views.map((v) => <button key={v} aria-pressed={searchParams.get("view") === v} />)`,
			errors: [error],
		},
		{
			// A local, or a destructured name, that reads the item.
			code: `items.map((item) => {\n\tconst { id } = item;\n\treturn <button key={id} aria-pressed={id === selectedId} />;\n})`,
			errors: [error],
		},
		{
			code: `languages.map(({ language: option }) => <button key={option} type="button" aria-pressed={active.language === option} />)`,
			errors: [error],
		},
		{
			code: `${IMPORTS}views.map((toggleView) => <Button key={toggleView} appearance="ghost" intent="neutral" aria-pressed={view === toggleView} />)`,
			errors: [error],
		},
		{
			// A local set to the pick test, through optional chaining.
			code: `attempts.map((attempt) => {\n\tconst isSelected = attempt.id === selectedSpan?.attempt.id;\n\treturn <button key={attempt.id} aria-pressed={isSelected} />;\n})`,
			errors: [error],
		},
		{
			// A ternary branch, and the index as the item.
			code: `tabs?.flatMap((tab, index) => [<button key={tab} aria-pressed={(selected == null ? undefined : index === selected)} />])`,
			errors: [error],
		},
	],
});
