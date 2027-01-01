# @ngrok/oxlint-plugin

ngrok's house [oxlint](https://oxc.rs) rules, under the `ngrok` namespace.

The `jsx-*` rules read a JSX tree for the shapes a browser translation engine turns into a blank page.
`tailwind-no-empty-class` reports a Tailwind class that generates no CSS. The `mantle-*` rules are for apps that
use `@ngrok/mantle`: they report code that rebuilds or overrides a mantle part.
The mechanism, the update-by-update table of what breaks, and the rejected alternatives are in
[`decisions/2026-08-04-translation-safe-label-wrappers.md`](https://github.com/ngrok/mantle/blob/main/decisions/2026-08-04-translation-safe-label-wrappers.md).
[docs/browser-translation.md](https://github.com/ngrok/mantle/blob/main/docs/browser-translation.md) states the rules the code follows.

## Requirements

- Node.js 26 (`^26.15.1`)
- oxlint 1.94 or a later 1.x release (`^1.94.0`)
- `@tailwindcss/node` 4.3 or a later 4.x release (`^4.3.0`), for `ngrok/tailwind-no-empty-class` only. Use the
  version that matches your `tailwindcss`.

oxlint's JS plugin support is in alpha and not subject to semver, so an oxlint bump can break the plugin. The
`oxlint` peer dependency records the floor.

## Installation

```sh
pnpm add -D -E @ngrok/oxlint-plugin
```

## Usage

```json
{
	"jsPlugins": ["@ngrok/oxlint-plugin"],
	"rules": {
		"ngrok/jsx-no-conditional-before-text": "error",
		"ngrok/jsx-no-conditional-text-with-siblings": "error",
		"ngrok/jsx-require-translate-no": "error",
		"ngrok/tailwind-no-empty-class": ["error", { "cssEntry": "app/global.css" }],
		"ngrok/mantle-prefer-control": "error",
		"ngrok/mantle-prefer-icon-button": "warn",
		"ngrok/mantle-no-important-override": "warn",
		"ngrok/mantle-no-hand-rolled-disclosure": "error",
		"ngrok/mantle-prefer-part": "error",
		"ngrok/mantle-require-control-label": "error",
		"ngrok/mantle-no-nested-dialog": "warn",
		"ngrok/mantle-prefer-visible-options": "warn",
		"ngrok/mantle-no-vague-destructive-label": "warn",
		"ngrok/mantle-no-off-grid-spacing": "warn",
		"ngrok/mantle-no-transition-all": "warn"
	}
}
```

The mantle repo names the source entry instead: `./packages/oxlint-plugin/src/index.ts`. Its CI lints right
after install with no build step, so a `dist` import would break `pnpm lint`. Node strips the types.

## Rules

Each message ends with a link to its rule on the [Lint Rules](https://mantle.ngrok.com/lint-rules) page. The mantle
MCP `check` tool reports the `mantle-*` rules under the same IDs, without the `ngrok/` namespace.

### `ngrok/jsx-no-conditional-before-text`

Reports a conditional element that renders immediately before literal text.

Google Translate takes each text node out of its parent and puts translated `<font>` nodes in its place. When the condition turns
on, React calls `parent.insertBefore(element, textNode)` against a node the parent no longer owns, the DOM
raises `NotFoundError`, and React re-throws it. The root tears down and the page goes blank. `Button` hit
this on the first click of every submit button, because `isLoading` synthesizes the icon.

```tsx
// ❌
<button>
	{icon && <Icon svg={icon} />}
	Create endpoint
</button>

// ✅ the icon inserts before an element sibling
<button>
	{icon && <Icon svg={icon} />}
	<span data-slot="button-label">Create endpoint</span>
</button>
```

Two other fixes work. Move the conditional element after the text, which turns the mount into an
`appendChild`. Or mount the element unconditionally and write text into it, which is safe and self-healing.

A `.map()` counts as conditional too: a new row inserts before the next node the same way. A `.map()` over
an array literal never gains a row, so it does not count. A conditional `key` counts, because a new key
remounts the element.

The rule finds the node React inserts before, so it reads past a child that can render no node, such as
`{null}`, an empty list, a portal, or a comparison. It reads into a fragment, because a fragment owns no host
node, and an insert inside a fragment lands before the next node after it. Blank text, such as `{" "}` or
`&nbsp;`, is a safe anchor, because no engine moves it. The rule does not report a conditional that picks
between two elements of the same type and key, because React updates that element in place. A ternary
between two fragments with the same key is read child by child, so a new element inside one branch can
insert before that branch's own text. It reads a
static `translate`, and it skips a subtree whose nearest `translate` is `no`. A portal and an element
passed in a prop do not inherit that value.

Both crash rules also skip a subtree where no text node can move:

- `code`, `svg`, and an element whose static `className` holds `notranslate`. Google Translate does not
  translate any of them.
- The mantle parts that always render `translate="no"`: `Kbd`, `CodeBlock.Code`, `Command.Shortcut`,
  `DropdownMenu.Shortcut`, `OtpInput.Root`, and `OtpInput.Slot`.
- The mantle parts that render `translate="no"` by default: `Code`, `CodeBlock.Title`, and
  `TruncatedText`. A `translate` prop, or a props spread that can carry one, turns translation back on, so
  the rules check those.
- The `shortcut` of `Sidebar.Trigger`, `Sidebar.SearchTrigger`, and `Sidebar.Tooltip`, which render it
  under `translate="no"`.
- The children of `Sidebar.ItemButton` and `Sidebar.DisclosureTrigger`, which wrap each run of text in a
  `<span>`. With `asChild`, that holds for the children of its one child element.
- Everything inside `noscript` or `textarea`, whose content React writes as text.
- A conditional child whose guard also mounts or replaces an enclosing element: the same `&&` guard, the
  consequent of a ternary on it, or a toggle key on it, such as `<p key={on ? "a" : "b"}>`. React builds both
  in one commit, so no insert names old text.
- `title`, `meta`, and `link`, which React 19 can hoist into `<head>`. A rule never counts one as an element
  that mounts, and never reads past one to find text.

The rules match a part by the name the JSX spells. An alias such as `import { Kbd as Key }` gets no
exemption, and a different component named `Kbd` gets one.

A child whose every branch renders an element or nothing is not text, so `{footer == null ? null : <div />}`
is not reported. Neither is a child this rule cannot read statically, such as `{children}` or `{label}`: it
holds an element at many call sites, and a report there is often wrong. The rule reports only text it can
see.

Two more shapes stay quiet, because the insert cannot name a node the engine moved:

- **One guard on both children:** `{type && <i />}{type && " · used"}`. React places both in one commit.
- **Text that only the new branch renders:** in `{on ? <>Use <a /> here.</> : <>Done.</>}`, React skips the
  new `here.` when it finds the node to insert before.

### `ngrok/jsx-no-conditional-text-with-siblings`

Reports a conditional text child that can unmount, or change into an element, while a sibling stays mounted.
React's `removeChild` then names a node the translation engine moved.

```tsx
// ❌ the text unmounts while the icon remains
<button>
	{label && "Submit"}
	<Icon svg={caret} />
</button>

// ✅ every update is a text write
<button>
	<span data-slot="button-label">{label}</span>
	<Icon svg={caret} />
</button>
```

An empty string is not text. React creates no node for `""`, so `{show ? " / List" : ""}` beside a sibling
still removes a text node. Write text into an element that stays mounted instead:
`<span>{show ? " / List" : ""}</span>`.

A `.map()` counts as conditional, because an empty list unmounts every row. A fragment owns no host node, so
the rule reads into it, whether it is spelled `<>` or `Fragment`. A ternary between two fragments with the
same key is read child by child, because React matches their children in order. Fragments with different
keys remount, and so does a fragment against any other branch. A swap between text and blank text is a text
write, so the rule does not report it. A count such as
`{items.length && <Badge />}` renders `0` as text, so the rule reports it. `??` keeps `false`, and `||`
replaces every falsy value.

Three shapes stay quiet on purpose:

- **Every branch renders text:** `{open ? "Show less" : "Show more"}`. React writes the new value through
  `commitTextUpdate`, which cannot throw. The page keeps the old translation until the next full
  render.
- **A lone string or number child of a host element:** React writes it through `setTextContent`. The
  failure needs a sibling. Text in a lone list or fragment is not on that path, so the rule reads it. A lone
  list of elements with a string empty state is safe, because the switch resets the text content.
- **A branch this rule cannot read statically:** `{expanded && belowTheFold}` and
  `{items.map((item) => item.label)}`. Such a value holds an element far more often than a string, so the
  rule trades the recall for precision. For the same reason, `{count && <Badge />}` with a plain identifier
  reads as a boolean test.

A nested conditional recurses, so `{wide && (full ? <Full /> : <Compact />)}` reads as element-or-nothing.

### `ngrok/jsx-require-translate-no`

Reports an element that holds untranslatable content but carries no `translate="no"`.

A reader copies or retypes a shortcut key, a CLI flag, an env var, a YAML key, a filename, an ID, or a
one-time passcode. A translated one is wrong, and the reader uses it anyway. The attribute classifies content.
It is never the fix for the crash the other two rules report: fix the structure instead.

```tsx
// ❌
<kbd>{shortcut}</kbd>

// ✅
<kbd translate="no">{shortcut}</kbd>
```

The rule stays quiet when the element's own `translate` is `no`, or is an expression it cannot read.
`translate="yes"` and `translate=""` both enable translation, so the rule reports them. React renders no
attribute for `translate={undefined}` or a bare `translate`, so the rule reads both as no value. With no value
of its own, the element inherits the nearest enclosing `translate`. A portal, an element passed in a prop,
and an element in a props spread do not inherit it. The `children` prop of a host element does.
In JSX the last assignment wins, so a props spread after `translate="no"` can undo it. Stamp the attribute
after the spread.

The rule treats a `translate` prop on a component as the DOM attribute, because a mantle component passes it
to its root element.

#### Options

| Option     | Type       | Default           | Meaning                                                                            |
| ---------- | ---------- | ----------------- | ---------------------------------------------------------------------------------- |
| `elements` | `string[]` | `["kbd", "samp"]` | The tag names to check. The list replaces the default, and an empty list opts out. |

Name a component the way the JSX spells it, including its object. Keep `kbd` and `samp` in the list to go on checking them:

```json
{
	"rules": {
		"ngrok/jsx-require-translate-no": ["error", { "elements": ["kbd", "samp", "CodeBlock.Code"] }]
	}
}
```

`code` stays off the default list on purpose: mantle's `Code` also styles terms that are not code, so the
attribute is a default there rather than a lock.

### `ngrok/tailwind-no-empty-class`

Reports a Tailwind class that generates no CSS, and a utility whose variant the theme does not define.
Tailwind gives no build error for either, so the class does nothing in silence.

```tsx
// ❌ the theme defines no `gray-150` step, and `w-21.4` is not a multiple of 0.25
<div className="bg-gray-150 w-21.4" />

// ✅
<div className="bg-gray-100 w-21.5" />
```

The rule loads your real theme, so a token or a custom variant that your CSS adds counts. A class that a plain
CSS rule in the entry's stylesheets defines also passes, such as `.prose-link {}`. Tailwind applies a variant to
a utility only, so `hover:prose-link` is still a report.

It reads the `className`, `class`, and `*ClassName` attributes, and the arguments of `cx`, `cn`, `clsx`, `cva`,
`tv`, `twMerge`, `twJoin`, and `classNames`. It reads a string in each branch of a condition and on the right
side of `&&`. A string passed to any other function, compared, or put in any other attribute is data, so the
rule does not read it. It skips test files, where a test passes a marker class to assert that it lands.

Options:

- `cssEntry` (required): the CSS file that imports Tailwind, relative to the oxlint working directory. With no
  `cssEntry`, the rule reports nothing.
- `allow`: class names to skip, such as a test hook that a script reads.

Markers that hold no style, such as `group`, `peer`, and `group/card`, are not utilities, so they need no
`allow` entry.

The rule starts one worker thread per oxlint process. The worker loads the theme once, and the rule asks it
about each class once. On the mantle repo (about 1,500 files), a full oxlint run takes 2.7 s with the rule
and 2.2 s without it: the median of three runs each. Most of the difference is the theme load.
The worker keeps the theme for the life of the process, so restart the editor's oxlint language server after
you change the theme.

### `ngrok/mantle-prefer-control`

Reports a raw `<input>`, `<select>`, `<textarea>`, `<table>`, or `<dialog>` where mantle ships the part. The
mantle part carries the design tokens, the `Field` wiring, and the accessibility behavior. The message names
the part and its import path.

```tsx
// ❌
<textarea value={notes} onChange={onChange} />

// ✅
<TextArea value={notes} onChange={onChange} />
```

An input that the code shows is hidden passes: `type="hidden"`, `hidden`, `aria-hidden`, or a literal `hidden`
class. A value from an expression can be off, so it does not count. The `allow` option lists element names that
a directory may still render, such as `table` in blog posts. Turn the rule off for test files, which drive raw
controls on purpose.

### `ngrok/mantle-prefer-icon-button`

Reports a mantle `Button` whose only content is an icon and that has no `aria-label`, `aria-labelledby`, or
`title`. A screen reader announces it as "button" with no name. `IconButton` requires a `label`.

```tsx
// ❌
<Button appearance="ghost"><TrashIcon /></Button>

// ✅
<IconButton appearance="ghost" label="Delete endpoint" icon={<TrashIcon />} />
```

An icon is an `svg`, or an imported component whose name ends in `Icon`. The rule skips a `Button` with a props
spread, `asChild`, or a `children` prop, because those can carry a name the file does not show.

### `ngrok/mantle-no-important-override`

Reports an important class, such as `py-2!` or `!py-2`, in the `className` of a mantle part. The `!` overrides
the part's own styles, so its look forks from the design system. Use the part's variant or another part. If no
part fits, report the gap with the mantle MCP `report_gap` tool. An element that is not a mantle part owns its
styles, so the rule does not check it.

### `ngrok/mantle-no-hand-rolled-disclosure`

Reports a hand-written `aria-expanded`. Code that sets it builds its own show-and-hide toggle, and that toggle
usually has no `aria-controls`, unmounts the closed content so find-in-page misses it, and snaps open with no
motion. `Accordion` from `@ngrok/mantle/accordion` sets `aria-expanded` and `aria-controls` and animates.
`Details` uses the native disclosure. Both keep closed content findable.

```tsx
// ❌
<Button aria-expanded={open} onClick={() => setOpen(!open)}>
	Show rules
</Button>;
{
	open && <Rules />;
}

// ✅
<Details>
	<Summary>Show rules</Summary>
	<Rules />
</Details>;
```

An element that opens a popup passes: one with `aria-haspopup` set to anything but `false`, such as a navigation
sheet's trigger, or a `combobox`, whose listbox popup is implicit. A
Tailwind `aria-expanded:` variant only styles the state a part sets, so the rule does not read class names.

### `ngrok/mantle-prefer-part`

Reports a raw `<hr>`, `<details>`, `<summary>`, `<kbd>`, or `<code>`. Mantle's `Separator`, `Details`, `Summary`,
`Kbd`, and `Code` render the element with the theme's tokens, and `Kbd` and `Code`
add `translate="no"`. `Separator` is decoration by default, so give it `semantic` when it marks a real boundary
between sections. The message names the part, its import path, and its docs page. The `allow` option lists
element names that a directory may still render, such as `code` in a markdown renderer.

A `<code>` inside a `<pre>` passes: it is a code block, and `CodeBlock` owns that case. The child of `TruncatedText` or
`ClampedText.Text` with `asChild` passes, because the part renders its text in it. A raw `<label>` passes, because mantle's docs teach it as the `asChild` child of `RadioGroup.ItemContent` and
`Choice`.

### `ngrok/mantle-no-button-anchor`

Reports a mantle `Button` or `IconButton` with `asChild` whose child is a mantle `Anchor`. Two parts then style
one `<a>`: the button's icon stacks above its text, and the link's underline and color fight the button's.

```tsx
// ❌
<Button asChild appearance="filled" intent="neutral">
	<Anchor href="/billing">Upgrade</Anchor>
</Button>;

// ✅
<Button asChild appearance="filled" intent="neutral">
	<Link to="/billing">Upgrade</Link>
</Button>;
```

`Code asChild` around an `Anchor` passes, because mantle's docs teach it for code that is also a link.

### `ngrok/mantle-prefer-icon-prop`

Reports a mantle `Button` that shows text and takes its icon as a child instead of through `icon`. A child icon
gets no size, and `isLoading` hides it with the label. With `icon`, the spinner replaces the icon and the
label stays.

```tsx
// ❌
<Button appearance="outlined" intent="neutral">
	<PlusIcon /> Add model
</Button>;

// ✅
<Button appearance="outlined" intent="neutral" icon={<PlusIcon />}>
	Add model
</Button>;
```

A button with an `icon` may keep a second icon, such as a trailing caret, in its children. An icon is an `svg`, or
an imported component whose name ends in `Icon`. The rule skips a `Button` with a props spread, `asChild`, or a
`children` prop, and a button with only an icon, which `mantle-prefer-icon-button` reports.

### `ngrok/mantle-require-focusable-tooltip-trigger`

Reports a mantle `Tooltip.Trigger` with `asChild` whose child takes no keyboard focus: a DOM element that is not a
control, a link with no `href`, an icon, or a mantle `Badge`, `Code`, `Icon`, or `Kbd`. A tooltip opens on hover
and on focus, so a keyboard user never sees this one.

```tsx
// ❌
<Tooltip.Trigger asChild>
	<span className="truncate">{name}</span>
</Tooltip.Trigger>;

// ✅
<Tooltip.Trigger asChild>
	<IconButton
		appearance="ghost"
		intent="neutral"
		label="Copy ID"
		icon={<CopyIcon />}
		onClick={copy}
	/>
</Tooltip.Trigger>;
```

The child passes when it sets a `tabIndex` other than a negative one, spreads props, or sets `asChild`, and so
does a trigger that sets a `tabIndex` or spreads props, because `Slot` passes them to the child. Editable content
and media with `controls` take focus. The child also passes when it holds a control, because a focus inside the
trigger bubbles to it, such as a `<span>` around a `Button`, `{deleteButton}`, or `{props.children}`. Another
component can render a control, so it passes too.

### `ngrok/mantle-require-control-label`

Reports a mantle `Input`, `InputCapture`, `NumberInput`, `PasswordInput`, `SearchInput`, `TextArea`, or
`Select.Trigger` that nothing names. A placeholder is not a name: it disappears once the user types, and many
screen readers do not read it. A select's shown value names the choice, not the question.

```tsx
// ❌
<Input placeholder="Header name" />

// ✅
<Field.Item name="header">
	<Field.Label className="sr-only">Header name</Field.Label>
	<Field.Control>
		<Input placeholder="Header name" />
	</Field.Control>
</Field.Item>
```

The control passes when:

- it sets a non-empty `aria-label`, `aria-labelledby`, `title`, or `id` (a `<label htmlFor>` elsewhere can name
  it),
- it spreads props, which can carry a name,
- a `<label>` or `Label` without `htmlFor` encloses it, or a named `Input` encloses an `InputCapture`,
- it is the direct child of `Field.Control`, which gives the child its `id`,
- it is a `Select.Trigger` inside `Field.Control` or a `Select.Root` with an `id`, which pass their `id` to the
  trigger, or
- its nearest enclosing element is a component imported from another module, which can wrap it in a label.

Text inside a `Select.Trigger` is the combobox's value, not its name, so it does not count. Fragments are
transparent, and a component declared in the same file does not exempt its children. An `InputCapture` outside an
`Input` in the same file, such as in a fragment of default children, passes: the `Input` that renders it names it.

### `ngrok/mantle-no-nested-dialog`

Reports a mantle `Dialog`, `Sheet`, `Drawer`, or `AlertDialog` that opens inside the `Content` of the same kind. A
second layer of the same kind hides the task the user came from, and each Escape closes one layer. Show the next
step in the same dialog, or close it first.

```tsx
// ❌
<Dialog.Content>
	<Dialog.Root>…</Dialog.Root>
</Dialog.Content>
```

Kinds can stack: a `Sheet` over a `Dialog` passes, and so does an `AlertDialog` that confirms an action inside a
`Dialog` or a `Sheet`. The rule reads one file, so a dialog that a local component renders does not count.

### `ngrok/mantle-prefer-visible-options`

Reports a mantle `Select` with two or three fixed `Select.Item` options. A few options read faster when they all
show: `RadioGroup` in a form, or `SegmentedControl` to switch a view or a mode. Keep the `Select` when the row has
no room, and turn the rule off for that line.

```tsx
// ❌
<Select.Root>
	<Select.Trigger aria-label="Range" />
	<Select.Content>
		<Select.Item value="day">Day</Select.Item>
		<Select.Item value="week">Week</Select.Item>
	</Select.Content>
</Select.Root>

// ✅
<SegmentedControl.Root aria-label="Range" defaultValue="day">
	<SegmentedControl.Item value="day">Day</SegmentedControl.Item>
	<SegmentedControl.Item value="week">Week</SegmentedControl.Item>
</SegmentedControl.Root>
```

Options from an expression, such as a `.map()`, a `children` prop, or another component can grow, so the rule
skips the `Select`. It skips the trigger, which holds the chosen value, and counts a nested `Select` on its own.

### `ngrok/mantle-no-vague-destructive-label`

Reports a destructive mantle button whose label confirms without naming the action: `Accept`, `Confirm`,
`Continue`, `OK`, `Okay`, `Proceed`, `Submit`, or `Yes`, in any case and with or without a trailing `.` or `!`. A
destructive button is a `Button` with `intent="danger"`, or an `AlertDialog.Action` whose tone is danger: its own
`intent`, or the `AlertDialog.Root`'s `intent` when the action sets none. A component between the root and the
action can render its own root, so the action does not inherit the tone through it.

```tsx
// ❌
<Button appearance="filled" intent="danger">Confirm</Button>

// ✅
<Button appearance="filled" intent="danger">Delete endpoint</Button>
```

The rule reads text inside an HTML element, such as `<span>Confirm</span>`, and skips an icon. A label from an
expression or a component passes, because the rule cannot read it, and so does a button with a props spread, which
can set its `intent`. A single verb such as `Delete` passes too: it names the action.

### `ngrok/mantle-no-off-grid-spacing`

Reports a padding, margin, gap, or `space-*` class whose length is off the spacing scale, including the logical
`pbs`, `pbe`, `mbs`, and `mbe`. The scale moves in 4px steps, with 2px half steps, such as `gap-1.5`, for tight
space inside a control. The message names the nearest 4px step, with the token's variants and important modifier.

```tsx
// ❌ 13px, 5px, and 4.8px
<div className="gap-1.25 p-[13px] mt-[0.3rem]" />

// ✅
<div className="gap-1 p-3 mt-1" />
```

The rule reads scale steps and arbitrary `px` and `rem` lengths in the `className` of a JSX element, including
`cx` and `cva` calls there. A token that runs into an interpolation is part of a class the code builds, so it
passes. A negative padding or gap, or a step that is not a multiple of 0.25, generates no CSS, and
`tailwind-no-empty-class` reports it instead.
1px passes, because a border offset needs it. A length in another unit, such as `em` or a CSS variable, passes.

### `ngrok/mantle-no-pressed-single-select`

Reports an element that a `.map()` renders whose `aria-pressed` tests if its item is the picked one. The buttons
then form one choice, but each announces as an on/off toggle, and arrow keys do not move between them. Use
`SegmentedControl` for a view or mode switch, `RadioGroup` for a choice in a form, or `aria-current` for the
current item in a list.

```tsx
// ❌
views.map((option) => (
	<button key={option} aria-pressed={option === view} onClick={() => setView(option)} />
));

// ✅
<SegmentedControl.Root aria-label="View" value={view} onValueChange={setView}>
	…
</SegmentedControl.Root>;
```

A pick test is an `===` or `==` between a callback parameter and a value from outside the callback, a local
`const` set to one, or a ternary with a branch that is one. Independent toggles, such as
`aria-pressed={visible.has(line.key)}`, pass, and so does a test of the item alone, such as
`item.kind === "beta"` or `values[item.key] === item.on`. A local `const` that reads the item counts as the item, and
a nested function's own parameter hides the callback's. The rule reads the innermost `.map()` or `.flatMap()`
callback only, and it cannot see a `selected` prop that a parent passes to a child component or a local in an inner
block that shadows a callback local.

### `ngrok/mantle-no-transition-all`

Reports a class that transitions every property. It also animates each property that another class changes
later, such as a width, a padding, or a border width, and those lay out the page on each frame.

```tsx
// ❌
<div className="transition-all duration-200" />

// ✅
<div className="transition-[opacity,translate] duration-200" />
```

The rule reads `transition-all`, and a `transition-[…]`, `[transition-property:…]`, or `[transition:…]` value
that names `all`, with any variant or important modifier, in the `className` of a JSX element, including `cx`
and `cva` calls there.

## Known gaps

The rules read one file's JSX with no type information, and they trade recall for precision. They do not
report these shapes. A `valid` test pins each of the first six:

- A child they cannot read statically, such as `{expanded && belowTheFold}` or
  `{items.map((item) => item.label)}`, beside a sibling.
- `{children}` or any other unreadable child after a conditional element:
  `<button>{icon && <Icon />}{children}</button>`. This is the shape of the `Button` crash. Review catches it
  by the rule in `docs/browser-translation.md`: a part wraps the `children` it receives whenever it renders
  anything beside them.
- A count in a plain identifier: `{count && <Badge />}`.
- Text passed straight to a portal: `createPortal(open && "Dialog", target)`.
- Text in an array literal: `{open && ["Save"]}`.
- An element with a dynamic key before text: `<Row key={selectedId} />Save`. A new key remounts the row
  and inserts it before the text, but a stable id is the common case.
- A keyed element that moves inside a fragment ternary, such as
  `{flip ? <><i key="a" /><b key="b" /></> : <><b key="b" /><i key="a" /></>}Save`. React moves it with an
  insert before the text.
- A ternary between two layouts of one host where a branch has a single child, such as
  `busy ? <button><i />Saving</button> : <button>Save</button>`, or where a child changes on its own. React
  reuses the host in both cases. The rules read a host swap only when both branches hold two or more fixed
  children, such as `busy ? <button><Spinner />Saving</button> : <button><Icon />Save</button>`.
- A component that returns bare text at its root, or that renders anything beside the `children` it
  receives.

## Suppressing a report

An inline directive must precede the **reported** line, which for the first two rules is the text child
rather than the conditional above it:

```tsx
<button>
	{showLeading && <CaretDownIcon />}
	{/* oxlint-disable-next-line ngrok/jsx-no-conditional-before-text -- the test asserts the crash this rule reports */}
	Create endpoint
</button>
```
