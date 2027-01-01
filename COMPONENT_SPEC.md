# Component Spec

The single normative standard for authoring a component in `@ngrok/mantle`. It answers five questions:
**why the library is shaped the way it is**, **what a component must ship**, **what its code must look like**,
**what its docs must contain**, and **how to audit an existing component against all of it**.

This file is self-contained on purpose. Everything a component author or auditor needs (the principles from
the [Philosophy page](./apps/www/app/docs/philosophy.mdx), the component rules, and the full validation
procedure the `/scaffold-component` and `/audit-component` workflows run) is stated here so there is one place to read and one place to change.

## Scope and status

**This is the bar for new components, and for the parts of a component you are changing.** Much of the
library predates parts of this spec: some component directories ship no test file or stamp no `asChild`, few
docs pages carry a data-attribute table, and most docs pages predate §7.2's structure. That is expected and it
is not a crisis.

The migration rule is deliberate and narrow:

- **New component** → meets every rule here before it merges.
- **Changing an existing component** → the parts you touch meet every rule here; bring the rest of the file up
  when it is cheap and obviously right.
- **Everything else** → left alone until someone opts into the work. An audit **reports** the gap; it does not
  open a library-wide migration inside an unrelated PR, and it never rewrites a shipped API to satisfy a rule
  without the author's decision.

The spec is expected to change. When a rule turns out to be wrong, or the library adopts a better pattern,
edit this file in the same PR that proves it and note the change in the PR description. A rule nobody follows
is a bug in the rule.

## Precedence

- **This file governs component questions:** artifacts, API shape, JSDoc, CSS variables, data attributes,
  docs page, tests, wiring.
- [CONVENTIONS.md](./CONVENTIONS.md) governs general code and prose style for the whole monorepo (formatting,
  imports, package management, prose in comments/JSDoc/changesets, TypeScript rules that are not
  component-specific). Where a component requirement depends on a style rule, this file restates it so the
  checklist is complete; CONVENTIONS.md remains authoritative for the rule itself.
- [AGENTS.md](./AGENTS.md) governs how you work (verification cadence, diff auditing).
- The [Philosophy page](./apps/www/app/docs/philosophy.mdx) explains the _why_ at length. §0 below is its
  actionable distillation.
- `/scaffold-component`, `/audit-component`, and `/promote-preview-component` are _workflows that implement
  this spec_. If a workflow disagrees with this file, this file wins. Report the mismatch rather than editing
  the workflow mid-task.

**Definition of "component":** anything documented on its own docs page and reachable from a
`packages/mantle/package.json` export. A module-internal primitive imported only by relative path
(`dialog/primitive.tsx`, `list/primitive.tsx`) or an internal engine directory with no export (`chart/`) is
**not** a component: no docs page, no nav entry, no export map entry. See [§1.2](#12-ship-the-smallest-public-surface).
Hooks (`./hooks`), utilities (`./utils`, `./cx`, `./color`, …), and types (`./types`) are outside this spec.
They follow CONVENTIONS.md and their own docs routes.

---

## 0. Principles

These decide the questions the rest of the spec only mechanizes. Each is a rule with a consequence, not a
slogan. They are how a component meets the seven goals of the [north star](./docs/north-star.md): correct,
accessible, least surprising, fast, delightful, clean, and efficient.

1. **Semantic HTML, then everything else.** The right element is the starting point: `Button` renders a
   `<button>`, `Checkbox` a real `<input type="checkbox">`, `Kbd` a real `<kbd>`. Enhancement is layered on
   top and every enhancement names its fallback (`Accordion`'s `hidden="until-found"` and `interpolate-size`
   both degrade cleanly). If a component needs JavaScript to do what an element already does, start over.
   Add the least JavaScript that meets a named product or site need. `Dialog`, `AlertDialog`, and `Sheet`
   each render a native `<dialog>`. `Popover`, `DropdownMenu`, `Tooltip`, and `HoverCard` each render a native
   `popover`. `RadioGroup` renders native radios. Native `<details>` and `<select>` do not meet the need today, so
   `Accordion` and `Select` are mantle's own.
   Measure each new or rewritten interactive part against a hand-written native floor ([§3.9](#39-performance)).
2. **Own the behavior.** Hand-roll where the platform is enough (`Accordion`, `Field`). Where the behavior
   is genuinely hard, put it in a mantle behavior hook under `behaviors/` that follows the APG pattern. Then
   mantle owns the performance and accessibility contract. A component ships only the code it needs. New
   work adds no headless library. An engine that renders no UI, such as TanStack Table for `DataTable`, can
   stay. Every foundation sits behind the same house API: flat namespace, `asChild`, `data-slot`, consumer
   `className` merged last.
3. **One component per user intent.** Name the intent in a sentence. A variant is a prop or a sibling part,
   never a second public component ([§1.1](#11-one-component-per-user-intent)).
4. **Composition over configuration.** Configuration props handle the common case; `asChild` and children
   handle everything else. Never a prop bag ([§1.7](#17-forbidden-api-shapes)). Take a data prop only when
   behavior must reach items that are not mounted, and even then the data never renders: rows are parts
   ([§1.5](#15-composition-vs-data-driven)).
5. **Make invalid states unrepresentable.** Push contracts into the type system: discriminated unions,
   `satisfies Record<…>` exhaustiveness, a rich `label` that requires `labelText`. What the compiler cannot
   catch fails loudly at runtime ([§3.5](#35-errors-and-invariants)).
6. **Pure cores, thin bindings.** Filtering, selection math, parsing, formatting and validation are exported
   or module-local pure functions, tested apart from rendering. Framework state and DOM stay at the edges.
7. **Accessibility is engineered, then given away.** The promise is not that semantic markup makes
   accessibility free. It is that mantle does the engineering so the consumer gets it free: `Field` threads
   ids through context, `IconButton` makes its screen-reader label required, virtualized rows announce
   `aria-posinset`/`aria-setsize`. Motion defaults are conservative ([§3.6](#36-accessibility-and-motion)).
8. **The first paint is part of the API.** Mantle assumes a server. A marketing site prerenders each page,
   and a product app renders its first document on the server, then routes as a single-page app. If a
   component renders wrong for one frame, that is a bug ([§3.7](#37-ssr-and-first-paint)).
9. **Tailwind is the design language.** No theme object, no CSS-in-JS. One authored class must be correct in
   all four resolved themes ([§5.4](#54-design-tokens)). Consumer `className` always wins, via `cx`.
10. **Performance happens before the browser.** Prefer work that never reaches the client (`CodeBlock`
    highlights at build time). Prefer platform mechanisms over listeners (CSS scroll-driven animations over
    scroll handlers). Avoid unremovable module side effects ([§1.7](#17-forbidden-api-shapes)).
11. **Safe defaults.** A default is the library exercising judgment for the consumer:
    `Button` defaults `type="button"`; `AlertDialog.Action` deliberately does not dismiss; wrapped handlers run
    the consumer's callback first and bail on `preventDefault()`. The right use takes the least effort, and a
    wrong use meets a type error, an `invariant`, or a lint rule
    ([fall into the pit of success](./docs/principles/fall-into-the-pit-of-success.md)).
12. **Docs are executable contracts.** JSDoc and docs examples feed the published types, `llms.txt`, and the
    component manifest that agents read. They are reproduced verbatim: one recorded migration copied a docs
    pattern into ~57 call sites before the docs were fixed. Maintain examples with the same care as API.
13. **Decisions get recorded.** A contested trade-off lands in `decisions/` with alternatives and honest
    negative consequences ([§1.8](#18-write-a-decision-doc-when-the-answer-was-contested)).
14. **A translated page is still your page.** A translation engine reparents the text nodes React holds. A part
    that renders anything beside a consumer's `children` then turns that consumer's next update into a thrown
    `DOMException` and a blank page. The part owns the fix, and the call site cannot see the problem
    ([§3.8](#38-browser-translation)).
15. **Behavior is built in.** When a behavior has one right answer, the component does it with no prop. A
    prop is for a product decision that a named app makes differently, and a preference of the person at the
    screen is state ([§1.9](#19-build-the-behavior-in-before-you-add-a-prop)).

---

## 1. Before you scaffold

Answer all of these _before_ writing code. Every one is expensive to change after release. Then ask what the
design does to each goal of the [north star](./docs/north-star.md), and choose the design that meets all seven.
Post the result as an API sketch, and wait for approval before you write code ([§1.12](#112-sketch-the-api-then-wait)).

### 1.1. One component per user intent

Name the intent in a sentence: "click an item to act or navigate" (`List`) vs "check items to select"
(`SelectableList`); "pick one of a few known options" (`Select`) vs "type to filter many" (`Combobox`) vs
"pick several" (`MultiSelect`). If an existing component already answers that intent, extend it. A variant is
a prop or a sibling part, never a new public component. State the sibling boundary in the JSDoc so it ships
with the component. If the proposed docs page would mostly redirect readers to siblings, the component should
not be public.

The same discipline applies to props: when `DataTable` needed empty states and pagination, the answer was
documented recipes built from existing parts, not new built-in API. Ask whether the gap is documentation
before adding surface.

### 1.2. Ship the smallest public surface

Publishing later is additive and non-breaking; un-shipping after release is breaking forever. Default to
module-internal and publish on demand.

| Kind                                        | `package.json` export | Docs page | Nav entry              |
| ------------------------------------------- | --------------------- | --------- | ---------------------- |
| Public component                            | required              | required  | `componentsByCategory` |
| Preview component (unstable API)            | required              | required  | `previewComponents`    |
| Internal primitive backing other components | forbidden             | forbidden | forbidden              |
| Layout (page/viewport structure)            | required              | required  | `layoutPages` (§2.4)   |

**Stable or preview.** A public component ships stable. Preview is an exception that someone chooses, and the
choice needs evidence. Layouts have no preview kind.

- **Proven in production → stable.** The code already runs in a shipped product: it is hoisted out of the
  ngrok frontend repo or another ngrok app, or extracted from a part of a stable mantle component. `Panel`
  came out of `AppLayout.SidePanel` and should have started stable. Product use has already tested the API,
  so preview adds a later rename and changeset for no gain.
- **New, unproven API → ask the requester.** Say which way you recommend and why. If you cannot ask (for
  example, another agent sent the task), ship stable, or ship preview only when you can name the part of the
  API you expect to change.
- Do not copy the status of the last component that landed. It is evidence about that component only.

The check: the PR that adds a public component states "stable" or "preview" and the evidence. That is the
production code it came from, the requester's answer, "no requester to ask" for stable, or, for preview, the
API you expect to change.

Two shapes of internal primitive, with different build consequences:

- **A file inside a component directory** (`dialog/primitive.tsx`, `list/primitive.tsx`): imported by
  relative path, never re-exported from `index.ts`. Nothing else to do.
- **A whole directory** (`chart/`): tsdown auto-discovers component directories, so it must also be added to
  `doNotPublish` in `packages/mantle/tsdown.config.ts` or the build publishes a subpath for it
  ([§2.3](#23-export-map-and-build-configuration)).

### 1.3. Name parts for the DOM and ARIA they emit

- The outermost part is **always** `Root`, even when the compound has no separate state owner and `Root` _is_
  the whole component. Consumers must never learn which part is outermost per component.
- Parts take the web platform's vocabulary for what they render: a `List` has `Item`s (`<li>`,
  `role="listitem"`), a `Table` has `Row`s (`<tr>`, `role="row"`), a `DescriptionList` has `Term`s and
  `Details` (`<dt>`, `<dd>`). Follow the standards vocabulary, not another library's convention.
- Props read as the ARIA/DOM they set: `current` → `aria-current`, not `isActive`. Props must not collide
  semantically with sibling props (`textValue` beside `value` was rejected in favor of `labelText`).
- Where WAI-ARIA offers competing patterns, the component makes the choice: `role="list"` for action and
  navigation items. Interactive content and multiple tab stops per item are fine, since the
  no-interactive-content restriction belongs to `listbox`, not `list`. Reach for the APG grid only when rows
  carry selection state with real controls (`aria-selected` is invalid on `listitem`) or need a single tab stop
  over a large virtualized collection. Do not default to grid: screen readers announce grids as tables, and
  short lists of links belong in the page's tab order.
- Renames must go all the way through: props, types, `data-slot` values, tests, docs, internals. A
  half-renamed API is worse than either name.

### 1.4. ARIA pattern words are earned, not borrowed

`Menu`/`MenuItem`, `Listbox`/`Option`, `Tab`/`TabPanel`, `Tree`/`TreeItem`, `Grid`/`Row`/`Cell`, `Dialog`,
`Toolbar`, and `Combobox` are reserved. Split a candidate name into PascalCase segments and match **whole
segments, not substrings**: `MenuItem` and `SidebarMenuButton` both hit `Menu`, while `Table` does not hit
`Tab` and `Optional` does not hit `Option`.

A hit is a question, not yet a violation. Before using one (alone as `.Menu`, as a qualifier in `.MenuItem`, or
inside a composite such as `.SidebarMenuButton`), both must be true:

1. **The role is emitted:** natively (`<tr>`, `<dialog>`, `<table>`), or explicitly by mantle's own
   behavior code (`DropdownMenu`, `Tabs`, `Select`).
2. **The pattern's keyboard contract is implemented:** roving focus / single tab stop, arrow keys, typeahead,
   `Escape` to dismiss, as the APG pattern requires. Mantle's own behavior code with a keyboard test satisfies
   this; a hand-rolled `<ul>` with `role="menu"` and no key handling does not.

Outcomes:

- **Both hold** → the pattern's vocabulary _is_ the right name. `DropdownMenu.Item` really is a
  `role="menuitem"` inside a `role="menu"`. Do not invent a euphemism to dodge the reserved word.
- **Neither holds** → **rename the part.** A `<ul>` of navigation links is a `List` of `Item`s, even when the
  library whose mechanics you ported calls that markup a menu. A longer name is not an escape hatch:
  `SidebarMenuButton` promises a menu as loudly as `Menu` does.
- **Role emitted, keyboard contract missing** → a bug. Either implement the contract or drop both the role and
  the name. Report it; do not pick for the author.

A word may also name a pattern the part only _participates_ in: `Command.DialogTrigger` earns `Dialog` because
it opens a native modal `<dialog>`, which makes the page inert and closes on `Escape`. Ask the two
questions of the pattern being referenced.

**Never resolve a mismatch by adding the role.** Adding `role="menu"` to make a name honest destroys the
list's natural tab order and promises roving focus and typeahead that are not there. Mechanics are worth
porting from the ecosystem; vocabulary is re-derived from what the component emits.

### 1.5. Composition vs data-driven

Compose children when every behavior derives from the authored children (`Table`, `List`). Take a data prop
when collection-level behavior (filtering, select-all, counts) must operate over items that may not
be mounted or even created (`DataTable`'s `data`, `SelectableList`'s `options`). Keep the data a thin
description (a value, its text, a disabled flag).

A data prop feeds behavior; it never renders. No part may render the rows, the empty state, or the chrome
around them from data on its own. Each is a part the consumer composes. A collection whose behavior derives from
authored children (`Table`, `List`) takes its row parts as direct children. When the rows come from data, a
function child returns each row part:

```tsx
<Query.Content>
	<Query.List>{(suggestion) => <Query.Item suggestion={suggestion} />}</Query.List>
	<Query.Empty />
	<Query.Footer>
		<Query.Legend />
	</Query.Footer>
</Query.Content>
```

`Query` first shipped `Query.Content` as a closed box that rendered all four from `Root`'s `items` (#1622), and
#1633 broke it into parts. An `items`, `options`, or `rows` prop that renders is the same defect.

**Never** read collection facts off children via prop-sniffing or `cloneElement` injection. Pass data or
index-based callbacks. Element sniffing only sees the outermost composed child and fails silently the moment a
consumer wraps it.

**Do not virtualize a new collection.** A virtualized list hides its rows from find-in-page and from the server
HTML, and it usually patches a page that shows too much at once. Design for pagination, search, or a filter
instead. `List` and `SelectableList` keep the virtualization they ship.

### 1.6. Make invalid states unrepresentable

Prefer a union type over a runtime check. `Accordion`'s `type` discriminates `value`/`onValueChange` between
`string` and `string[]`. `SelectableList` requires `labelText: string` the moment `label` becomes a rich
`ReactNode`, so a filter that would silently stop matching is a compile error. `Badge`'s palette tables are
exhaustiveness-checked with `satisfies Record<Color, string>`, so a new color cannot ship half-styled.

Avoid optional-property-heavy "bag of props" types where states are mutually exclusive.

### 1.7. Forbidden API shapes

| Never                                                              | Instead                                                                                                                                                                             |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nested namespace (`Command.Dialog.Root`)                           | Flatten into member names (`Command.DialogRoot`)                                                                                                                                    |
| Prop-bag passthrough (`contentProps`, `triggerProps`, `slotProps`) | Expose the internal element as a compound part                                                                                                                                      |
| Re-exporting another mantle namespace under yours                  | Let consumers import that primitive directly                                                                                                                                        |
| `Component.displayName = "…"`                                      | Nothing: React DevTools infers the name from the function                                                                                                                           |
| `forwardRef`                                                       | `ref` is a regular prop (React 19+)                                                                                                                                                 |
| `React.FC` / `FC`                                                  | Inline function types                                                                                                                                                               |
| Boolean-bag prop types where states are mutually exclusive         | Discriminated unions that make invalid states unrepresentable                                                                                                                       |
| Reading collection facts off children (`cloneElement`, prop-sniff) | A data prop or index-based callbacks                                                                                                                                                |
| A part that renders rows, an empty state, or a footer from data    | One part each; rows from a function child ([§1.5](#15-composition-vs-data-driven))                                                                                                  |
| A deprecated API from a dependency                                 | The current replacement (or a `// Why:` comment naming the constraint)                                                                                                              |
| An import from a router or app framework (`react-router`, `next`)  | A structural type for the fields you read, `asChild` for the framework's element, and the glue in an `apps/www` recipe ([docs/framework-boundary.md](./docs/framework-boundary.md)) |

Two of these are non-obvious enough to justify:

- **`displayName`.** A top-level `Root.displayName = "Foo.Root"` is a module side effect bundlers (verified
  with Vite 8 / Rolldown) cannot eliminate, so unused components and their transitive dependencies stay pinned
  in consumer bundles: a dialog-only consumer bundle measured **11% smaller** without them (#1346). It is the
  reflexive habit when porting a compound from another library to the form [§3.4](#34-compound-namespace) asks for. Nothing
  reads it at runtime.
- **Prop bags.** A `*Props` object prop hides the element it configures, defeats autocomplete-driven
  discovery, and grows without bound. Needing to reach an internal element means the component is a compound
  and that element is a part, even when the part is a thin forwarding wrapper (see
  `decisions/2026-07-15-theme-switcher-compound-api.md`, where `contentProps` became `ThemeSwitcher.Content`).

### 1.8. Write a decision doc when the answer was contested

If the API shape was argued over, or a reviewer will ask "why not the obvious thing?", add
`decisions/<YYYY-MM-DD>-<slug>.md` with the alternatives considered and the honest negative consequences, and
link it from the JSDoc or docs page. Existing examples:
`decisions/2025-07-16-compound-component-named-exports.md` (namespaces over separate part imports),
`decisions/2026-11-15-tree-shakeable-compound-components.md` (module namespaces, so an unused part tree-shakes), `decisions/2026-07-04-list-family-api-design.md` (naming and composition),
`decisions/2026-07-08-docs-information-architecture.md` (docs categories),
`decisions/2026-07-15-theme-switcher-compound-api.md` (parts over prop bags).

### 1.9. Build the behavior in before you add a prop

A prop is API that mantle keeps, and a behavior behind a prop is off in each app that does not set it.
[Build the behavior in](./docs/principles/build-the-behavior-in.md) is the rule, with the full list of
questions. For a component, ask them before you add a prop, a part, or a recipe:

| The difference is                                               | It ships as                                                             |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| None: one answer keeps the layout, the focus, or the ARIA right | Built-in behavior, with no prop and no opt-out                          |
| A preference of the person at the screen                        | State that starts from the system or the layout; an action sets it      |
| A size, a color, or a breakpoint                                | A CSS variable or a theme token ([§5](#5-css-variables-are-api))        |
| What the part renders                                           | Children, `asChild`, or a part ([§1.5](#15-composition-vs-data-driven)) |
| A product decision that a named, shipped app makes differently  | A prop, with the app named in the pull request                          |

- **A behavior that needs two components is still built in.** The parts find each other through an internal
  context, in each order that an app can nest them. `AppLayout.SidePanel` asks the nearest `Sidebar.Root` for
  the sidebar's width this way. The app wires nothing.
- **State follows the system until the person acts.** `ThemeSwitcher` follows the system theme until a click
  sets light or dark. `Sidebar.Root` yields to an open side panel until `Sidebar.Trigger` overrides it. The
  callback (`onOpenChange`) reports the person's action only, so a cookie keeps the preference and not the
  automatic state.
- **A recipe that each app copies is a missing default.** A recipe is for router glue and app data
  ([docs/framework-boundary.md](./docs/framework-boundary.md)). When a second app copies behavior from a
  recipe, move the behavior into the component and delete it from the recipe.
- **When you are not sure, ship no prop.** To add a prop later is a `patch`. To remove one is a breaking
  `minor` with a migration guide.

### 1.10. Follow the browser

Match what the native element does unless a named product need says otherwise
([follow the platform](./docs/principles/follow-the-platform.md)).

- **Only the dialog family is modal by default.** `Dialog`, `AlertDialog`, `Sheet`, and parts built on them
  make the page inert. A menu, a popover, and a picker leave the page live. `DropdownMenu` takes `modal` as an
  opt-in.
- **Dismissal follows the element the part enhances.** A float (`Popover`, `DropdownMenu`) closes when an
  outside primary press ends, as a native `popover` does. `Select` and `MultiSelect` close on the press, as a
  native `<select>` does. `Combobox` closes when its input loses focus.
- **A safer ecosystem default wins, with a reason.** `Button` defaults to `type="button"`, not the native
  `submit` ([§0](#0-principles) item 11). The JSDoc names the reason for each such default.
- **A departure cites a primary source.** Name the section of the HTML Standard, the ARIA Authoring Practices
  Guide (APG), or the Web Content Accessibility Guidelines (WCAG), and claim no more than it says. "Common
  guidance" is not a source.
- **A default flip is a contract change.** In the same change, find each test, doc, and JSDoc line that names
  the old default. Make each one pass the value it depends on, or delete it.

### 1.11. Prop vocabulary

A consumer who knows one mantle component can predict the props of the next. Each kind of state in a new
or changed API takes one triple of names (lint: `mantle/prop-vocabulary`):

| State                     | Controlled   | Uncontrolled        | Change callback      |
| ------------------------- | ------------ | ------------------- | -------------------- |
| The chosen value          | `value`      | `defaultValue`      | `onValueChange`      |
| A toggle                  | `checked`    | `defaultChecked`    | `onCheckedChange`    |
| Open or closed            | `open`       | `defaultOpen`       | `onOpenChange`       |
| Filter text beside a pick | `inputValue` | `defaultInputValue` | `onInputValueChange` |

- A callback gets the new value, not an event. `onChange` stays the DOM event.
- The value is a `string` for one choice and a `string[]` for several. The component decides which; no
  `multiple` flag. `Accordion`'s `type` is the exception: one component serves both intents, and the union
  types the value for each ([§1.6](#16-make-invalid-states-unrepresentable)).
- A toggle's third state is `"indeterminate"`. ARIA's `"mixed"` appears only on the attribute.
- `inputValue` is only for a part that holds a selection and text together (`Combobox`, `MultiSelect`). A plain
  text field uses `value`.
- No `setX` props. A new kind of state gets its own `x`, `defaultX`, and `onXChange`.
- A behavior hook takes the same option names as its component.
- A rename keeps the compound API and ships a codemod ([VERSIONING.md](./VERSIONING.md)).

Some shipped props predate the table: `OtpInput.Root`'s `onChange(value)`, `Select`'s deprecated `onChange`,
`CodeBlock`'s `activeTab`, `SelectableList`'s `query`, `PasswordInput`'s `showValue`, `Sidebar`'s
`openMobile`, `Slider`'s numeric `value` with an array `onValueChange`, and `Calendar`'s `mode`, `selected`,
and `onSelect` (react-day-picker's names). Do not copy them into new work. Rename one only in a breaking change with a codemod.

### 1.12. Sketch the API, then wait

A new or changed public API (a prop, a part, a hook option, a data attribute, or an exported type) starts as a sketch, not as code. A CSS variable that a consumer sets is public API too ([§5](#5-css-variables-are-api)). This section also governs hooks, utilities, and types, which the rest of this spec does not. Post the sketch where Cody reads it: the thread, the issue, or the PR description. When another agent sent the task, send the sketch back to it to relay to Cody. Write no code for that API until Cody approves the sketch. Approval is a yes from Cody (`@cody-dot-js` on GitHub) to that version of the sketch. A question back is not approval. A ticket that names a prop, a request that states the exact API, a brief from another agent, and a small diff are not approval. Put the approved sketch in the PR description, or link it when a reviewer can open the link, so a reviewer can compare the diff to it. A bug fix that changes no API needs no sketch.

A sketch has two parts:

1. **Usage:** the call site that a consumer writes, with each new prop, part, or option in place. For a data attribute or a CSS variable, show the selector or the rule that a consumer writes, and when it matches. Show one call site for each form when two forms cannot appear together.
2. **Decisions to veto:** one line for each choice that another shape makes differently, with the shape you rejected. Name each of these that applies: a part or a prop, the type of an unknown value, who writes the text that a user reads. Always name the changeset bump.

Shape the API with these rules before you sketch it. Each rule corrects a shape that the smallest diff gives:

- **A part, not a prop on `Root`.** A new thing inside a compound that a consumer can place, wrap, or omit is a part, also when the part renders nothing and only gives `Root` a fact through context. A prop on `Root` is the smallest diff, but then `Root` gets one more switch for each request, and the consumer cannot place, wrap, or omit the thing. A component that is one element, such as `PaginationRange`, can take the text it renders as a prop.
- **No boolean flag for a state of the data.** A prop such as `isLoading` or `isEmpty` switches what the component renders for that state. Platform controls such as `asChild` and `modal` are not this kind of flag. Put the state in a value that the component already takes, or make the content of that state a part ([§1.6](#16-make-invalid-states-unrepresentable)).
- **No built-in product copy.** Text that names what the app shows, such as "Loading flags…" or "No reading this hour", comes from the caller, as children or as a `label` prop. Mantle keeps generic text that does not depend on the product, such as a chart's "no data" description or "50 per page".
- **Unknown data is `null`.** A value that is not known yet has a type that says so, such as `total: number | null`. Do not ask for a fake `0`, an empty string, or a required prop that the component ignores in a state. An omitted controlled prop stays `undefined` ([§1.11](#111-prop-vocabulary)).
- **Unsure means no prop** ([§1.9](#19-build-the-behavior-in-before-you-add-a-prop)). Sketch the smallest shape, and list the rest as follow-ups.

Two shapes that Cody rejected:

- **`PaginationRange` while rows load (#1976).** Rejected: an `isLoading` prop, built-in `Loading <plural>…` copy, and a required `total` that the component did not read while it loaded. Approved as a `patch`: `total` takes `null` while the count is not known, and the caller writes the text:

  ```tsx
  <PaginationRange
  	offset={offset}
  	pageSize={pageSize}
  	total={isLoading ? null : count}
  	loadingLabel="Loading flags…"
  />
  ```

- **`BarChart` rows with no reading (#1978).** Rejected: `emptySlotLabel?: string` on `BarChart.Root`. Approved as a `patch` when a second app needed it: a part that renders nothing, and `Root` does not change. The caller writes the label, and a row is empty only when no series has a value, so a `0` stays a reading:

  ```tsx
  <BarChart.Root data={data} xKey="hour" aria-label="Agent traffic by hour">
  	<BarChart.Bar dataKey="requests" label="Requests" color="blue" />
  	<BarChart.EmptySlot label="No reading this hour" />
  </BarChart.Root>
  ```

---

## 2. What a component must ship

### 2.1. Artifacts

The nine every component ships:

| #   | Artifact           | Path                                                                                                     |
| --- | ------------------ | -------------------------------------------------------------------------------------------------------- |
| 1   | Implementation     | `packages/mantle/src/components/<component-name>/<component-name>.tsx`                                   |
| 2   | Re-exports         | `packages/mantle/src/components/<component-name>/index.ts`                                               |
| 3   | Tests              | `<component-name>.test.tsx`, or `.browser.test.tsx` ([§8](#8-tests))                                     |
| 4   | Export map entry   | `packages/mantle/package.json` → `"exports"` → `"./<component-name>"`                                    |
| 5   | Docs page          | `apps/www/app/docs/components/<category>/<component-name>.mdx`                                           |
| 6   | Docs examples      | Page module scope, `~/features/<component-name>-demos.tsx`, or `apps/www/app/examples/<component-name>/` |
| 7   | Route registration | `apps/www/app/routes.ts`                                                                                 |
| 8   | Nav registration   | `apps/www/app/components/navigation-data.ts`                                                             |
| 9   | Changeset          | `.changeset/<slug>.md`                                                                                   |

Plus the ones that are conditional or generated. These are the ones most often missed, and one of them fails
_after_ all of [§9](#9-verification) passes:

| Artifact                                                             | When                                                                                         | If omitted                                                                                               |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `apps/www/app/utilities/__snapshots__/components-surface.json`       | always: any new component, or any edit to a docs `description`, JSDoc summary, or `@example` | CI's Vibe Check fails. Regenerate with `pnpm -F @app/www test -u` and commit it                          |
| `doNotPublish` in `packages/mantle/tsdown.config.ts`                 | adding an internal engine _directory_ (`chart/`)                                             | tsdown publishes a subpath for a directory that must have none                                           |
| `importPathOverrides` in `packages/mantle/scripts/agent-manifest.ts` | the docs slug is not also the export key ([§2.2](#22-naming))                                | the agent manifest build fails, because the slug names a subpath `package.json` does not export          |
| `previewExamples` in `apps/www/app/features/preview-registry.ts`     | the docs page runs a shell demo in an `Example`                                              | the `example` prop fails typecheck                                                                       |
| `components/<component-name>/<component-name>-parts.ts`              | a compound component ([§3.4](#34-compound-namespace))                                        | the namespace has no parts module, and an object literal in its place fails `mantle/no-namespace-object` |
| `apps/www/app/docs/<page>.examples.tsx`                              | the docs page has a page example ([§7.3](#73-examples-must-be-live-and-complete))            | `page-examples.test.tsx` fails, and the preview frame shows a 404                                        |

### 2.2. Naming

Naming is mechanical, from one input:

| Form               | Casing     | Used for                                                   |
| ------------------ | ---------- | ---------------------------------------------------------- |
| `<component-name>` | kebab-case | Directories, files, export keys, route slugs, import paths |
| `<ComponentName>`  | PascalCase | The exported component / namespace identifier, types       |
| `<Display Name>`   | Title Case | Docs `title:` frontmatter, nav label, route lookups        |

**Family directories are the exception.** A component may ship inside an existing directory when it shares
that family's build entry: `IconButton` and `ButtonGroup` in `button/`, `PasswordInput` in `input/`,
`ProgressBar` and `ProgressDonut` in `progress/`. Then artifacts 1–4 belong to the family: the export key
stays the family's (`./button`), the implementation is `components/<family>/<component-name>.tsx`, tests are
`components/<family>/<component-name>.test.tsx`, and the docs slug stays `<component-name>`. A directory that
exports several documented components may name its files after those parts (`progress/progress-bar.tsx`,
`progress/progress-donut.tsx`) as long as `index.ts` is the single entry point. **A family-directory component
must register in `importPathOverrides`** ([§2.4](#24-nav-and-route-registration)).

### 2.3. Export map and build configuration

Alphabetical among siblings, exactly this shape:

```json
"./<component-name>": {
	"@ngrok/src-live-types": "./src/components/<component-name>/index.ts",
	"types": "./dist/<component-name>.d.ts",
	"import": "./dist/<component-name>.js"
}
```

tsdown auto-discovers component directories, so there is no entry list to edit, but one build-config file
is hand-maintained:

- **`packages/mantle/tsdown.config.ts` → `doNotPublish`.** An internal engine directory must be listed here
  (see `chart`) or tsdown builds and publishes a subpath for it.

### 2.4. Nav and route registration

A component missing from `navigation-data.ts` is invisible to the sidebar, the command palette, the search
index, `/api/components.json`, `llms.txt`, and the agent manifest. It effectively does not exist.

Categories are `Actions`, `Charts`, `Data Display`, `Feedback`, `Forms`, `Navigation`, `Overlays`,
`Primitives`, and `Structure`. Pick what the component _is_ in the UI. Membership tests live in
`decisions/2026-07-08-docs-information-architecture.md`. Use the category's slug from `componentCategorySlugs`
as the `<category>` URL segment. Page/viewport structure primitives are Layouts, not Structure.

**Stable component:**

- `apps/www/app/routes.ts`: add `"components/<category>/<component-name>"` to the `docsPages` array, alphabetical within its category block. The route module is the MDX file itself. `markdownAliasRoutes` derives the `.md`/`.mdx` aliases from the same entry.
- `navigation-data.ts`: add `<Display Name>` to its category array in `componentsByCategory`, and the route to
  `prodReadyComponentRouteLookup` (both alphabetical). `prodReadyComponents` is derived; never edit it.
- If the docs slug leaf is not also the `@ngrok/mantle/*` import subpath (a family-directory component), add
  `"components/<category>/<component-name>": "@ngrok/mantle/<export-key>"` to `importPathOverrides` in
  `packages/mantle/scripts/agent-manifest.ts`. Without it the manifest build fails, because the slug names a
  subpath absent from `package.json#exports`.

**Preview component:** `previewComponents`, `previewComponentsRouteLookup`, and
`previewComponentCategoryLookup`; docs at `docs/components/preview/<component-name>.mdx`; the
`"components/preview/<component-name>"` entry in `docsPages`; and the page's header carries `isPreview`
([§7.2](#72-required-structure-in-order)).

**Layout:** docs at `apps/www/app/docs/layouts/<layout-name>.mdx`, the bare `"<layout-name>"` slug in the
`layoutsPages` array in `apps/www/app/routes.ts` (the array adds the `layouts/` prefix itself), and entries in
`layoutPages`, `layoutRoutes`, and `layoutDescriptions`. Layouts are not in `componentsByCategory`.

### 2.5. Changesets

[VERSIONING.md](./VERSIONING.md) decides the bump, and it outranks any semver habit from another repo:
mantle is `0.x`, so there is no major, and additive changes are a `patch`. The component-shaped rows:

| Change                                              | Bump                                                                         |
| --------------------------------------------------- | ---------------------------------------------------------------------------- |
| New top-level component                             | `minor`                                                                      |
| Preview → stable promotion                          | `minor`                                                                      |
| Breaking rename or removal                          | `minor`, a migration guide, and a codemod ([VERSIONING.md](./VERSIONING.md)) |
| New part, prop, data attribute, or CSS variable     | `patch`: additive, so a consumer does nothing                                |
| Bug fix, behavior fix, styling fix, JSDoc-only edit | `patch`                                                                      |
| Docs-site-only change (`apps/www/**`)               | none: `@app/*` is ignored in `.changeset/config.json`                        |
| Change to a component not yet released              | none: fold the description into that component's own changeset               |

An edit to `packages/mantle-vite-plugins` needs its own changeset for that package.

The changeset body is release-note prose for consumers: what the component is, what its parts do, what its
public CSS variables and data attributes are, and the docs URL. Write it for someone reading the changelog,
not for the reviewer of this PR.

---

## 3. Implementation rules

CONVENTIONS.md covers general style ([TypeScript](./CONVENTIONS.md#typescript),
[className](./CONVENTIONS.md#classname-composition),
[readability](./CONVENTIONS.md#readability--maintainability)). Component-specific requirements:

### 3.1. Required

- Server code is the default. `"use client";` goes on the first line only when the file uses hooks, DOM event
  handlers, browser APIs (`document`, `window`, storage), or context. Keep markup, types, and class helpers in
  modules without it, and put only the interactive leaf in a client module. The one exception is the next rule.
  When a standalone component needs client code only for an optional feature, that feature is the client leaf.
- A compound component follows the same rule: each part that holds no state, effect, handler, or context is
  server code, and only the interactive part goes in its own client module, such as `Table.Root` in
  `table-root.tsx`. A part that needs a value from another part reads it from a data attribute or a CSS custom
  property that the other part sets, not from context, so the value crosses a server boundary. CSS reaches only
  DOM descendants, so a portal must target a node inside the part that sets the value. Why:
  a page that renders only the static parts ships no JavaScript for them. Two server parts that render the same
  root tag arrive over Flight as the same element type, so a swap in one slot reuses the DOM node. That is
  safe: the consumer keys a slot whose part changes, as
  [docs/browser-translation.md](./docs/browser-translation.md) says, and the Flight swap test in
  `mantle-vite-plugins` checks that a keyed swap of each same-tag pair survives a translated page. A Client Component that needs a part as a prop imports it itself; React throws if a server
  page passes one. No client part may read a server part's props or type; the
  `mantle/no-server-part-identity` lint rule checks this.
- Nothing ships compiled unless it opts in with `"use memo"`, and only a measured INP gain justifies that. See
  [CONVENTIONS.md § React Compiler](./CONVENTIONS.md#react-compiler).
- Keep every public name and every rendered pixel the same when you split a part. A split that changes the API or
  the DOM needs an [API sketch](#112-sketch-the-api-then-wait) first.
- The build fails when an export changes between server and client code (`scripts/preserve-use-client.ts`).
  `server-exports.json` lists the server exports of each entry, including each part of a compound component.
  When a part becomes server code, run `MANTLE_WRITE_SERVER_EXPORTS=1 pnpm -F @ngrok/mantle run build` and commit the file. Why `-F`: the root build runs Turbo, which drops the variable.
  It also fails when a subpath exports a plain helper from a client chunk.
- Use only React APIs that React 19.0 ships, because the peer range is `^19`. Local tests run a newer React and
  stay green on a 19.2 API such as `useEffectEvent`. (lint: `no-restricted-imports`)
- Named exports only, no default exports. Relative imports ending in `.js` (`../../utils/cx/cx.js`).
- `type`, not `interface`. Props based on `ComponentProps<…>`, which already includes `ref`. Never
  `HTMLAttributes<…>` alone, which does not.
- No `any`, no type assertions (`as Type`) outside `as const` / type guards / true framework boundaries, no
  non-null assertions (`value!`). `== null` / `!= null` for nullish checks.
- `className` composed with `cx` from `../../utils/cx/cx.js`, with the consumer's `className` **last** so
  their classes win. No string interpolation, `+`, or ternaries inside `className`.
- Business logic (transformations, parsing, formatting, validation, state derivation) lives in small pure
  functions, testable without rendering.

### 3.2. `data-slot` on every part

Every rendered root element carries a `data-slot`: `<component-name>` for a simple component or a compound
`Root`, `<component-name>-<part>` for every other part. It is a stable styling hook that survives `className`
overrides and `asChild` swaps, so consumers and sibling components may target it.

An `asChild` ancestor passes its own chain down as a `data-slot` prop, so a part that spreads `props` after a
literal `data-slot="…"` loses its slot. Every part **joins instead of clobbering**:

```tsx
import { joinDataSlot } from "../../utils/data-slot.js";

data-slot={joinDataSlot(dataSlot, "theme-switcher-trigger")}
```

Accept the incoming chain via the `WithDataSlot` type from the same module. `joinDataSlot` orders values
ancestors-first so the rendered attribute reads in DOM order.

### 3.3. `asChild` on every part that renders DOM

Every component has an ideal default element, and consumers must be able to swap it. Use `WithAsChild` from
`../../types/as-child.js` and `Slot` from `../slot/index.js`:

```tsx
type FooProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

const Comp = asChild ? Slot : "div";
return <Comp data-slot={joinDataSlot(dataSlot, "foo")} className={cx("…", className)} {...props} />;
```

**A part with no children of its own still takes `asChild`.** Type it `SelfClosingWithAsChild` (same module),
a union that requires `children` exactly when `asChild` is `true` and forbids it otherwise, so
`<Part asChild />` with nothing to clone is a compile error. See `skeleton.tsx`, `code-block.tsx`,
`chart/copy-button.tsx`.

Legitimate exceptions (document the reason in a short comment at the declaration so the next maintainer sees
intent, not oversight):

- **The part takes an element via a prop and clones it** (`Empty.Icon`'s `svg` prop, cloned through
  `SvgOnly`): polymorphism already goes through the prop.
- **The part wraps a third-party primitive that already exposes `asChild` / `render`:** forward to that
  escape hatch instead of re-implementing with `Slot`. When the props type is the primitive's own
  `ComponentProps<typeof Primitive.X>`, this is automatic and needs no comment.

A part that renders no DOM at all (`BrowserOnly`, `Slot`) was never in scope, so it is not an exception.

### 3.4. Compound namespace

A compound component ships its parts as one ES module namespace, so a consumer bundle keeps only the parts it
reads ([decision](./decisions/2026-11-15-tree-shakeable-compound-components.md)). Three files carry it:

```tsx
// my-component.tsx: each part is a top-level declaration with its own JSDoc (§4.2).
export {
	//,
	Root,
	Header,
	MyComponentTitle,
};

// my-component-parts.ts: the namespace members and nothing else, by their namespace names.
export {
	//,
	Root,
	Header,
	MyComponentTitle as Title,
} from "./my-component.js";

// index.ts: the namespace JSDoc sits on the alias.
import * as MyComponentParts from "./my-component-parts.js";

/** The namespace JSDoc (§4.2). */
const MyComponent = MyComponentParts;

export {
	//,
	MyComponent,
};
```

- Never write the namespace as an object literal. A bundler keeps every property of an object that the app
  reads, so the app ships every part and its dependencies. (lint: `mantle/no-namespace-object`)
- **Why the alias:** an editor shows the JSDoc of a `const` on hover, but not the JSDoc of an `export * as`
  statement. The build rewrites the alias to a namespace import in the shipped JavaScript, and fails when a
  component entry does not take its namespace from its parts entry (`packages/mantle/scripts/compound-namespaces.ts`).
- Code inside mantle that renders another component's parts, and every test, imports the parts module:
  `import * as Dialog from "../dialog/dialog-parts.js"`.
- One level deep, always. No nested namespaces, no re-exported foreign namespaces
  ([§1.7](#17-forbidden-api-shapes)).
- Each part's type has an explicit name, not an inferred literal whose shape depends on chasing types through
  external packages.
- Providers and standalone utilities stay as their own named exports of `index.ts` beside the namespace, never
  in the parts module (the Toast/Toaster pattern).
- Leaf components (`Button`, `Icon`) stay standalone exports.

### 3.5. Errors and invariants

Errors are control flow. `console.error` is not error handling.

- A compound part rendered outside its `Root` throws a descriptive `invariant` (`tiny-invariant`) naming the
  required ancestor. It never renders an inert shell.
- `asChild` with the wrong children throws with the reason, as `Anchor` and `Badge` do.
- Prefer explicit failure over a silent fallback or a partial state update. Fail fast when an invariant is
  violated rather than letting invalid state propagate.

### 3.6. Accessibility and motion

- Own the keyboard and ARIA contract the component's name promises ([§1.4](#14-aria-pattern-words-are-earned-not-borrowed)),
  and wire ids through context rather than asking consumers to thread them (`Field`).
- An icon-only control makes its screen-reader label a **required** prop.
- **A part that enhances a native element acts like that element in a consumer's test.** It exposes the
  element's role, name, and state. A consumer finds it with `getByRole` and acts on it with Playwright `click`,
  `check`, `fill`, or `selectOption`, or with Testing Library `user.*`. That holds in jsdom and in a real
  browser, with no `force` and no knowledge of mantle's markup. Never document a `force` workaround for a
  regression; fix the part. A `<component>.consumer.test.tsx` holds this contract
  ([§8](#8-tests)), and a `force` in a mantle test needs a `// Why force:` comment
  (lint: `mantle/require-force-reason`).
- An accessible name comes from the DOM, not from CSS generated content, which jsdom and Testing Library
  cannot read. A default name or live region yields to any name the consumer set, and every idref points at
  an element that exists.
- A virtualized collection announces `aria-posinset` / `aria-setsize` so it still reads as the whole set.
- Any animation or transition honors reduced motion: `usePrefersReducedMotion` (which returns `true` on the
  server and in the hydration render, so nothing animates before the real preference is known) or a
  `motion-reduce:` variant. The library publishes this promise on the Accessibility page; it is untested
  unless you test it ([§8](#8-tests)).
- Any animation or transition follows [docs/motion.md](./docs/motion.md): a strong ease-out, a still control, an
  exit that mirrors its enter, motion that a second input can interrupt, and no motion on an action the user
  repeats many times a day.
- At a 320px viewport, the component wraps, truncates, or scrolls in its own box. It never makes the page scroll
  sideways or clips content ([CONVENTIONS.md § Browser code](./CONVENTIONS.md#browser-code)).
- Interactive state is styled through Tailwind's built-in variants on the attributes the behavior layer
  actually emits (`aria-expanded:`, `data-open:`, `data-[side=top]:`), not through JS-toggled classes.
  `mantle.css` registers no `data-*` custom variants ([§6](#6-data-attributes-are-api)).

### 3.7. SSR and first paint

- If the component renders wrong for one frame, that is a bug. Persist preferences where the server can read
  them (cookie, not just `localStorage`) when the first paint depends on them.
- Client-only work goes through `BrowserOnly` (children as a render function, so it cannot evaluate during
  SSR) or a browser-API hook that declares its server answer. `useIsHydrated` is the sanctioned escape hatch.
- Never branch on `typeof window` inside render.
- A part with no interaction adds no effect, subscription, listener, or state beyond what its accessibility
  contract needs ([§3.6](#36-accessibility-and-motion)), such as the context read or the registration that
  sets `aria-describedby`. A compound component keeps its static parts this lean beside its interactive parts.

### 3.8. Browser translation

A translation engine wraps each text node in a `<font>` and reparents the original node. React later names that
node in an `insertBefore` or a `removeChild`, and its parent no longer owns it. The DOM raises `NotFoundError`,
React re-throws the raw `DOMException`, and the root tears down. The page goes blank.
[docs/browser-translation.md](./docs/browser-translation.md) owns the mechanism and the three
rules that bind every file in the monorepo. A part carries more, because it renders elements beside children a
consumer wrote. The call site cannot see those elements.

**A part never leaves text bare beside a sibling.** Six shapes throw. A parent with no host node of its own
means a portal, a keyed `Fragment`, an array, or a component that returns bare text at its root.

| Shape a part must not emit                                          | What React does to the reparented node         |
| ------------------------------------------------------------------- | ---------------------------------------------- |
| A conditional element renders immediately before bare text          | Inserts before it                              |
| A bare text child unmounts while an element sibling stays mounted   | Removes it                                     |
| A child flips between a string and an element while a sibling stays | Removes it, then inserts the element           |
| A keyed list re-sorts in front of bare text                         | Inserts a moved element before it              |
| A parent with no host node of its own holds bare text directly      | Removes each of its children by itself         |
| Any unconditional element renders beside a consumer's `children`    | Removes the consumer's node on their next swap |

The last row is the one a review misses, and it is why this section is a component rule rather than consumer
guidance. React repairs a **lone** string, number, or `bigint` child through `setTextContent`, which wipes the
`<font>` and heals the subtree. One permanent sibling takes that repair away from children the part does not own. The
consumer then follows the rule the docs publish, swaps their own child, and still gets a blank page. A permanent
sibling is the same defect as a conditional one. The 2026-09-14 audit found the shape in ten shipped parts.

Three cures work, and the sibling picks one:

- **Wrap the text in an element.** The default. The wrapper is a `<span>` carrying its own `data-slot`, and
  inside a flex container it takes `className="contents"` so every child stays a flex item of the parent. When a
  consumer can fill the wrapper, its slot is public API: name it `<component-name>-label`, and document it in
  both the JSDoc and the API reference ([§6](#6-data-attributes-are-api)).
- **Move the element after the text.** The mount becomes an `appendChild`, which is safe. Prefer it for a
  decorative element that sits out of flow, because it adds no DOM. It cures an insert and not a removal, so a
  part whose text can still unmount wraps as well.
- **Mount the element unconditionally and write text into it.** A `textContent` write is safe and self-healing.
  Prefer it for an `sr-only` announcer, which costs no layout.

A wrapper is a new child, so read the part's own CSS before you add one. `:nth-child`, `:first-child`,
`:last-child`, `has-[… :first-child]`, and every `[&>…]` child combinator shift under it, because the consumer's
element becomes a grandchild. Widen each one in the same edit, scoped to the new slot
(`[&>[data-slot=tabs-trigger-label]>svg]:size-5`), never with a `:where()` form that drops specificity to
`(0,0,0)` and hands the cascade to a consumer's own class. `Input`, `SplitButton`, and `Sidebar.SwitcherTrigger`
carry positional selectors of that kind today.

Pin the wrapper with a `translateTextNodes` regression test that drives the update which used to throw
([§8](#8-tests)). A `data-slot` assertion is not a substitute: it stays green when the wrapper moves after the
sibling or turns conditional.

**A part that renders code, a key, a filename, an ID, or a passcode sets `translate="no"`.** When the part can
never hold prose, lock it: `Omit<ComponentProps<…>, "translate">`, plus the attribute stamped after the props
spread. When the part can hold prose, keep the prop and document the default in the JSDoc and the API reference.

The attribute classifies content. It is never the cure for a shape in the table above: fix the structure, then
set `translate="no"` only when the content also belongs on that list. A part that sets it on prose, or on
`children` it does not own, fails review.

[The Browser Translation page](./apps/www/app/docs/browser-translation.mdx) publishes which part ships which
cure. Read the roster there rather than restating it here, because an enumerated copy drifts.

### 3.9. Performance

[Fast](./docs/north-star.md#fast) and [Efficient](./docs/north-star.md#efficient) are the goals.
[Do less in the browser](./docs/principles/do-less-in-the-browser.md),
[keep the hot path lean](./docs/principles/keep-the-hot-path-lean.md), and
[redesign before you cache](./docs/principles/redesign-before-you-cache.md) are the methods.

- An input changes what the user sees in the next frame. `aria-expanded`, the label, the icon, and focus change
  on the input, and motion follows ([docs/motion.md](./docs/motion.md) rule 10).
- The first paint is the final paint ([§3.7](#37-ssr-and-first-paint)). Nothing shifts the layout after it: an
  image has its `width` and `height`, and content that loads later has its space from the start
  ([docs/motion.md § Keep the layout still](./docs/motion.md#keep-the-layout-still)).
- Use CSS and the platform before JavaScript: a scroll-driven animation before a scroll listener, a container
  query before a `ResizeObserver`, and `@starting-style` before a "mounted" flag.
- A handler for a scroll, a resize, or a pointer move does layout work one time for each frame at most. Do all
  layout reads together, in one `requestAnimationFrame`. A `ResizeObserver` callback is the exception: it runs
  after layout and before paint, so a read there is free and its result is in the same frame. Do not move that
  read into `requestAnimationFrame`.
- Write a custom property that changes often, such as on each drag frame, on the element that reads it.
  An inherited property restyles each descendant: reset it on the children that do not read it.
- A component that a page holds many times (a row, a cell, a card, a chart) costs its page a measured amount.
  Share one listener or one observer between the instances. Do no work at mount for an instance that is off
  screen.
- **A selector costs each element it can match.** Chromium tries a rule on each element when its last
  compound has no class, id, attribute, or tag (`*`, `:hover`, `:not(.x)`). Keep a class outside `:is()`, so
  that Chromium's ancestor test can skip the rule. Never write:
  - a structural pseudo-class before a combinator (`[&>tr:last-child>*]`);
  - a sibling combinator before a universal subject (`[&+*]`, `[&>tr+tr>*]`);
  - a `*:` or `**:` variant. Write `[&>*]:` or `[&_*]:`;
  - a `::view-transition-*` selector with nothing before it. Write `:where(:root)::view-transition-*`: a
    document transition has these pseudo-elements only on the root. On a page with a 665-line code block, the
    bare form added 22% to the total style recalculation time (#2081);
  - a `:has()` that tests a sibling (`:not(:has(+ *))`, `has-[+tr]:`);
  - a `:has()` before a combinator whose argument reaches past the anchor's children
    (`[&:has(.x)_.line]`, `group-has-[.x]:`, `not-has-[.x]:[&_.y]:`, `not-in-[.a:has(.x)]:`);
  - a state of `:root`, `html`, or `body` before a combinator (`:root:not([data-x]) .part`). Each change
    of the state restyles each element the rule can match: the theme swap's rules restyled 2,100
    elements twice per swap. Put the state on the part. Theme state passes, because a theme change
    restyles the page anyway;
  - a whole selector with a universal subject inside the subject's `:is()` or `:where()`, as
    `space-*`, `divide-*`, and `*:` compile. Write `between:` or `[&>*]:`.

  The two `:has()` cases make Chromium check the argument again for each node inserted under the anchor, and restyle
  each match of the rule under it. On a streamed 665-line code block they restyled about 3,700 elements for
  each insert (#1938, #1940, #1941). Set a data attribute from the component, use a sibling selector, test
  only a chain of children (`group-has-[>input:checked]:`), or put `:has()` on the subject (`has-[.x]:`).

  The lint rules are `mantle/no-structural-combinator` and `mantle/no-unanchored-child-variant`, in
  `packages/mantle/src` and `apps`, and `check:css-selectors` checks stylesheets. A kept exception has a reason with its measured numbers, or says
  why the rule styles one element and nothing streams under its anchor.
  `markdown-restyle.browser.test.tsx` streams an answer with all of `mantle.css` and bounds the elements
  that each update restyles.

- A leaf component imports no second component family, and no module has a side effect on import
  ([§1.7](#17-forbidden-api-shapes)).
- Do not add `useMemo`, `useCallback`, or `memo` for speed. Memoization belongs only where it pays.
  [CONVENTIONS.md § React Compiler](./CONVENTIONS.md#react-compiler) owns where the compiler runs.
- A claim of speed or size gives the base, the branch, the command, and the browser
  ([explain the number](./docs/principles/explain-the-number.md)). Run the base and the branch in turn.
- **Measure a new or rewritten interactive part against a native floor.** The floor is the same UI written by
  hand on platform primitives: `<dialog>` with `showModal()`, a `popover`, native inputs, and one shared
  listener. Report the gap in gzip bytes and in Interaction to Next Paint (INP) at 4× CPU. When the gap stays
  large, name what fills it. Merging does not waive the report.
- **Run one browser benchmark at a time.** Two runs on one machine share its CPU and its memory, and each
  run skews the other. Rotate the order of the base and the branch in each round, report medians, and compare
  numbers only within one run. One 8ms Event Timing step is noise unless a trace confirms it.
- An opt-in API, such as a function child, ships only on a part where a named use case needs it. Measure its
  gzip bytes on each page shape in `bundle-size.json`, and weigh them against the product and marketing
  JavaScript budgets.
- Performance does not win against accessibility. Keep what assistive technology reads, and give the measured
  cost to the author as a decision ([docs/north-star.md](./docs/north-star.md#when-two-goals-pull-apart)).

---

## 4. JSDoc

JSDoc is the API surface for IntelliSense, `llms.txt`, `/api/components.json`, and every agent that reads this
library. It is not optional and it is not a summary of the implementation. It is also snapshot-guarded: the
summary and every `@example` feed `components-surface.json` ([§2.1](#21-artifacts)).

This section owns _what_ the JSDoc must contain. [CONVENTIONS.md § Writing](./CONVENTIONS.md#writing) owns how
its sentences read.

### 4.1. Every exported symbol

Components, hooks, functions, and prop types each need:

1. A description of the **contract** (what it is for, what it guarantees, and which sibling component answers
   the adjacent intent ([§1.1](#11-one-component-per-user-intent)), not implementation commentary. On the
   primary export (the namespace of a compound component, else the component itself), write the boundary as
   two tags. The agent manifest (`dist/agent.json`, `/api/components.json`) extracts them into `useWhen` and
   `siblings`, so an agent can answer "which component" from data:

   ```
    * @useWhen Divide adjacent content without a box, in a row or in a column.
    *
    * @siblings
    * - `Card`: the content needs a border on every side.
    * - `Well`: the content needs a recessed background, not a line.
   ```

   Each `@siblings` item is ``- `Name`: when a consumer reaches for it instead.`` A malformed item fails the
   pack step. If a component or layout has no `@useWhen`, or a `@siblings` item names no component or layout,
   the package test fails. The `find` tool of the docs-site Model Context Protocol (MCP) server ranks intent
   queries by `useWhen`.

2. On the primary export, the **`@do` and `@dont` tags**: one rule per tag, in at least one of each, and at
   most five of each. They are the one source of the "Do and don't" section that opens the docs page
   ([§7.2](#72-required-structure-in-order) item 6). The manifest extracts them into `dos` and `donts`, and
   the MCP `get` and `find` tools print them, so an agent reads them before it writes the component:

   ```
    * @do Use `appearance="filled" intent="neutral"` for the one primary action in a view.
    * @dont Look for a `primary` intent, as in Bootstrap (`btn-primary`) or MUI (`color="primary"`).
    * Mantle has none. `intent="accent"` is for deliberate brand emphasis only.
   ```

   - **Write the `@dont` rules first.** Each one names a habit that another UI library teaches (Bootstrap,
     MUI, shadcn/ui, Chakra, Ant Design) or that the native element suggests, and says what mantle
     wants instead. Name the library when the habit comes from one. Agents and people carry these habits
     over, and the types do not stop them.
   - **Prefer a mistake that type-checks.** A wrong default, a missing opt-in such as `type="submit"`, the
     wrong sibling, or a child where a prop belongs compiles and ships. A prop name that the types reject
     needs a rule only when an agent reaches for it first, such as `primary`.
   - **A `@do` states the mantle way** in one or two sentences, with the exact props or parts.
   - **Keep each rule in one place.** A rule that holds for every component is a house rule in `houseDonts`
     (`packages/mantle/scripts/agent-manifest.ts`), not a tag. A rule for one prop also goes in that prop's
     JSDoc, at the point an agent reads the type: `ButtonIntent` says that there is no `primary` intent.
   - **A family page has no primary export.** When a page documents several exports with no namespace
     that owns them, such as Pagination, Theme, or Icons, its tags go in the module JSDoc at the top of
     the module's `index.ts`. The page, the manifest, and the MCP read that block. A rule that holds for
     one export also goes in that export's JSDoc, so the editor shows it on hover.

3. A `@see` link:
   - Component or compound namespace: `https://mantle.ngrok.com/components/<category>/<component-name>`.
   - A compound part: append that part's API-reference anchor:
     `…/components/feedback/alert#alertroot` for `### Alert.Root`, as `alert.tsx` does.
   - Layout: `https://mantle.ngrok.com/layouts/<layout-name>`.
4. On a public export (one a `package.json#exports` subpath reaches), one short `@example` with realistic props and the key expected behavior. A compound namespace carries two
   ([§4.2](#42-compound-components-one-tree-on-the-namespace)). Put each further variant on the docs page.
5. A CSS-variable table when the symbol reads or sets a public variable ([§5](#5-css-variables-are-api)).
6. A data-attribute table for any documented `data-*` it stamps ([§6](#6-data-attributes-are-api)).

Every prop in a props type gets its own doc comment, including its `@default` where one exists, and a note
when the prop is required-with-no-default on purpose.

### 4.2. Compound components: one tree, on the namespace

- The JSDoc on the **namespace alias** in `index.ts` ([§3.4](#34-compound-namespace)) carries two `@example`
  blocks, in order: a `Composition:` ASCII tree in a plain fence, then a full-tree JSX usage example. This is
  the only full tree in the source. The agent manifest (`agent.json`) and the MCP `get` tool read it from here.
- **Each part declaration carries one short snippet**: the part inside its direct parent, and inside each
  ancestor whose context it reads, with the props that matter for that part, in about 10 lines or fewer. Never repeat the full tree on a part. A hover on a part
  shows its summary, its snippet, and its `@see` anchor, and the namespace and the docs page show the whole
  shape.
- **Variant and long examples go on the docs page**, as a live `<Example>` ([§7.3](#73-examples-must-be-live-and-complete)), not in
  JSDoc. The MCP `read_docs` tool and the docs site serve them.
- The tree uses real box-drawing characters (`├` U+251C, `─` U+2500, `└` U+2514, `│` U+2502) with 4-char
  per-level indentation, and must match the docs page's `## Composition` tree exactly.

````tsx
/**
 * A brief description of the component.
 *
 * @see https://mantle.ngrok.com/components/<category>/my-component
 *
 * @example
 * Composition:
 * ```
 * MyComponent.Root
 * ├── MyComponent.Header
 * │   └── MyComponent.Title
 * └── MyComponent.Body
 * ```
 *
 * @example
 * ```tsx
 * <MyComponent.Root>
 *   <MyComponent.Header>
 *     <MyComponent.Title>Title</MyComponent.Title>
 *   </MyComponent.Header>
 *   <MyComponent.Body>Body content</MyComponent.Body>
 * </MyComponent.Root>
 * ```
 */
````

Update every copy of the tree when a part is added, removed, or renamed.

---

## 5. CSS variables are API

A CSS variable a consumer or a sibling component is meant to set is **public API** and carries the same
documentation burden as a prop.

### 5.1. Naming and reading

- Name public variables `--{component}-{property}` (`--icon-button-border-radius`).
- **Always read with an explicit fallback**: `var(--icon-button-border-radius, 0.375rem)`.
- **Private** variables a component only uses internally are not API: prefix them `--_`
  (`--_scroll-fade-left`) and leave them out of the API reference.

### 5.2. Documenting

Every public variable appears in **both** places. A missing entry in either is a violation:

1. The owning part's JSDoc, as a markdown table (see `alert.tsx`).
2. The docs page's API reference, beside that part's props table.

Both use these columns:

| CSS Variable                  | Default    | Description                                                                    |
| ----------------------------- | ---------- | ------------------------------------------------------------------------------ |
| `--icon-button-border-radius` | `0.375rem` | The border radius. `ButtonGroup`'s panel appearance tightens it to `0.125rem`. |

The **documented default is the value a consumer actually observes**: the fallback when nothing sets the
variable, or the value the owning part sets on itself. `Alert.Root` sets `--alert-control-*` from its `intent`,
so the documented defaults are `var(--color-<intent>-700)` and friends. The `currentColor` fallbacks in the
class strings are only render-safety.

### 5.3. Ownership and direction

- **Document it under the part that reads it.** When one component owns a variable and a sibling reads it
  (`ButtonGroup`'s panel appearance tightening `IconButton`'s radius), both document it, and the reader's entry
  says "read, not owned".
- **Direction constraint:** custom properties inherit parent → child only, so a variable can never carry a
  value from a composed child up to its parent's paint. When a child must influence a parent, use an enumerated
  prop that renders a data attribute and gate the parent's styles with `has-data-[…]`. Say so in the docs when
  the natural instinct would be to set the variable on the wrong element.

### 5.4. Design tokens

A token the component _paints_ with (not a consumer-settable knob) is not a CSS-variable API entry. It is a
design token, and it needs a value in **both** theme blocks of `packages/mantle/src/mantle.css` (LIGHT DEFS and
DARK DEFS) or it resolves to nothing outside light mode. No §9 command catches a missing one. Pin the mapping with a `?raw` test, as
`components/chart/tokens.test.ts` does.

---

## 6. Data attributes are API

- `data-slot` is on every part ([§3.2](#32-data-slot-on-every-part)) and is always targetable.
- Any other `data-*` a component stamps for styling or coordination (`data-open`, `data-orientation`,
  `data-validation`, a per-item id) is documented in the part's JSDoc **and** its API-reference section,
  including the attributes a wrapped third-party primitive emits, since consumers style against those too.
  Both use these columns:

| Data Attribute | Value                | Description                                        |
| -------------- | -------------------- | -------------------------------------------------- |
| `data-open`    | present while open   | Presence-only. Drives the open and exit animation. |
| `data-loading` | present when loading | Presence-only. Style with `data-loading:`.         |

- **Native and ARIA state first.** When the element already carries the state (`disabled`, `hidden`,
  `aria-expanded`, `aria-selected`, `aria-checked`, `aria-disabled`, `aria-current`), stamp no data attribute
  for it, and style with `disabled:`, `aria-expanded:`, and the like. A trigger has `aria-expanded` and no
  `data-state`.
- **A boolean state is presence-only** and takes the name of the ARIA or HTML state it mirrors: `data-open`,
  `data-expanded`, `data-highlighted`, `data-selected`. Stamp `""` when true and **omit the attribute** when
  false. Never `"false"`: Tailwind's `data-selected:` matches attribute presence, so `"false"` still matches.
  Beware `data-x={someBoolean}`: React renders that as `data-x="false"`. Style the false state with
  `not-data-open:`. (lint: `mantle/data-attribute-contract`)
- **A value with several options is an enum** on the root: `data-side="top"`, `data-validation="error"`.
  Style it with the bracket form, `data-[side=top]:`.
- No library names (`data-radix-*`, `data-active-item`, `data-headlessui-*`) and no `data-*` custom variants
  in `mantle.css` (`check:css-selectors`). Internal markers that mantle code reads (`data-mantle-*`,
  `data-value`, `data-closing`) keep their names.

- **Every `data-*` a part renders is documented**, internal markers included (`data-mantle-*`, `data-value`,
  `data-closing`): mantle owns its consumers, so a marker a consumer can see is API. Put the docs-page table
  under the part's `###` heading inside `## API Reference`. The agent manifest reads those tables into each
  component's `dataAttributes`, which `/api/components.json`, `dist/agent.json`, and the MCP `get` tool serve;
  a table elsewhere on the page is not read. (`pnpm run check:data-attributes` fails when a part stamps an
  attribute that its JSDoc or its docs page leaves out.)

---

## 7. The docs page

One page per component. The page is the component's public contract for humans and LLMs alike, and it has a
plain-markdown twin (`/api/…`, `llms-full.txt`) generated from it.

### 7.1. Page kinds

- **Component page:** `apps/www/app/docs/components/<category>/<component-name>.mdx`. Follows §7.2 exactly.
- **Preview component page:** `docs/components/preview/<component-name>.mdx`, header carries `isPreview`.
- **Layout page:** `apps/www/app/docs/layouts/<layout-name>.mdx`, wired through `layoutPages` /
  `layoutRoutes` / `layoutDescriptions`.
- **Supplementary sub-page:** a routed deep-dive under a component's own folder
  (`data-display/code-block/folding-by-language.mdx`). It gets a route but no nav entry, and §7.2 items 6–11 do
  not apply.

### 7.2. Required structure, in order

1. **Frontmatter:** `title: <Display Name>` (Title Case, matching the nav label; this feeds `<title>`,
   `og:title`, JSON-LD, and every `llms.txt` entry) and a one-line `description`.
2. **Imports:** `Example`. The demos live in the page's examples module
   ([§7.3](#73-examples-must-be-live-and-complete)), not in the MDX.
3. **Page title:** `# <Display Name>`, the house default. Use
   `<PageHeader id="<component-name>">Display Name</PageHeader>` when the page needs a copyable hash anchor or
   a lifecycle badge (`isPreview` for preview pages, `isUnreleased` for an unpublished component). Note the
   trade-off: `PageHeader` is currently invisible to `render-mdx-to-markdown.server.ts` and
   `rehype-mdx-doc-handle.ts`, so a page using it loses its H1 in the markdown twin and its level-1 TOC entry
   until those two files learn to handle it.
4. **A lead of one or two sentences.** The first is the frontmatter `description`. An optional second states the
   one decision a reader must know before they copy the example (`Button`: `appearance` and `intent` are
   required). No heading, list, callout, or code block comes between the title and the primary example.
5. **A primary live example** with its code block, directly after the lead. A reader who opens the page sees the
   component above the fold, without a scroll. It shows the simplest use case.
6. **`## When to use`**, directly after the primary example's code block. A few bullets: the jobs the component
   does, and the sibling to use for each job it does not do. It agrees with the `@useWhen` and `@siblings` JSDoc
   tags. Longer guidance (a series limit, density rules, how the parts compose) gets its own section under item 10.

   Then **`## Do and don't`**, the next `##` section, with `<DosAndDonts />` as its only content. The docs build
   writes two lists, Do and Don't, from the `@do` and `@dont` tags of the primary export
   ([§4.1](#41-every-exported-symbol)), into the page and its markdown twin. Never write the rules in the MDX,
   and never add a "Common mistakes" section: a rule goes in a tag, and an example that shows the right way
   goes in the section of the variant it belongs to.

7. **One section for each variant and use case.** A variant is a layout, a part set, or a mode that a reader
   picks for a job: `RadioGroup` has plain radios, a list, and cards, and `SegmentedControl` has text and icon
   segments. Each section has, in order:
   - a `##` heading that names the variant (`###` for a sub-case inside a section)
   - one or two sentences on when to use it and which parts or props it takes
   - a live example
   - a code block with only that variant

   A section holds one live example. Never show two variants in one example or in one section: a reader cannot
   tell which code makes which shape, and the TOC cannot link to one of them. A do/don't pair of examples is two `###`
   sections; its rule goes in the `@do` and `@dont` tags. A prop scale that changes only the look (every `size`, every `intent`) is one variant: one section
   named for the prop, with every value in one example.

8. **`## Composition`:** compound components only. The ASCII tree in a ` ```text showLineNumbers=false `
   fence, identical to the namespace JSDoc's tree. Simple components omit it: there is no tree to draw.
9. **`## Polymorphism`:** required when any part accepts `asChild`. List every part that supports it and when
   a consumer would reach for it. Never title this section "Composition"; that name is reserved for the
   structural tree.
10. **Optional sections:** variants, sizing, accessibility notes, recipes, and the longer guidance item 6 moves
    out. They come after Composition and Polymorphism, before the API reference, and none of them may be named
    "Composition".
11. **`## API Reference`:** one `### <ComponentName>.<Part>` subsection per exported part (`### Alert.Root`,
    `### Card.Header`), each with its props table and, where applicable, its CSS-variable
    ([§5.2](#52-documenting)) and data-attribute ([§6](#6-data-attributes-are-api)) tables. Write the props
    table as `<PropsTable of="Card.Header" />`: the docs build writes it from the part's props type, its JSDoc,
    and its `@default` tags, and a hand-written props table fails the build. Put a description or a default in
    the JSDoc. A note line in the marker, such as ``- `appearance`: Set it once per page.``, adds page text to
    a row, or adds a row for a DOM prop that the part handles.

### 7.3. Examples must be live and complete

Both, for **every** example on the page: primary and secondary (variants, virtualization,
controlled/uncontrolled, polymorphism):

- **Live, in an `Example`.** Every example is one `<Example name="…" title="…">` with its usage block inside
  it. `Example` runs the example in a sandboxed frame with its own document: a Preview/Code toggle, a
  desktop, tablet, and mobile (320px) viewport switch, and a reload button. `name` is a page example,
  `<page path>/<name>`, which renders `<Name>Example` from the page's examples module, or a shell-scale demo
  registered in `apps/www/app/features/preview-registry.ts`. Never render a demo inline in the MDX, and never
  ship a usage block with nothing rendering it, outside the one exception below.
- **Code inside the example.** The usage block goes inside its `<Example>`, with a blank line on each side. Put
  a note about the demo above the `<Example>`. `apps/www/app/utilities/docs-example-fences.test.ts` checks
  every docs page.
- **Server-render exception.** A fence that needs a router or a request loader (a `useMatches()` consumer, a
  cookie read in a loader) may ship with nothing rendering it. The paragraph above it must state why, and
  must link the recipe or the page that renders it for real.
- **Complete and self-contained.** Full component or render: never a fragment, never `…` placeholders, never
  a "only this line changes" diff, never a reference to an identifier that appears nowhere on the page. Data,
  handlers, and state are defined inline or in the page's module scope (a page-level `const fruits = […]` is
  fine). An undefined `switchTo` counts as incomplete. Define it or use `() => {}`.
- **Built from mantle.** Show the component the way a product uses it, and render everything around it with
  mantle components that already exist: `DataTable` or `Table` for rows, `Card` for a card grid, `List` for
  items, `DescriptionList` for key-value pairs, and `Empty` for an empty or no-results state. Never hand-roll a
  list, a table, or a card from raw elements and utility classes. Humans and agents copy demos verbatim
  ([§0](#0-principles) item 12), so a one-off shape in a demo becomes a one-off in product code and reads as a
  blessed pattern. If no mantle component fits the surround, leave the surround out.

Define each example as an `export function <Name>Example()` in the page's examples module,
`apps/www/app/docs/<page path>.examples.tsx`, beside the `.mdx`. The key `components/actions/button/size`
renders `SizeExample` from `components/actions/button.examples.tsx`. Its root is a `PreviewCanvas`, which
takes the classes that lay out the demo; the frame grows to the canvas height. Add `min-h-160` to the canvas
when the demo opens an overlay (a menu, a dialog, a toast), so the overlay has room in the frame. Data and
helpers the examples share live in the same module. Move a demo to `~/features/<component-name>-demos.tsx`
(plural, the canonical suffix for new files) when it is large, shared across pages, or worth unit-testing, or
to `apps/www/app/examples/<component-name>/` when it is a multi-file example app, and render it from the
example. Keep the live example and its code block in sync; the live one may use a larger
generated dataset. Icons come from `@ngrok/mantle-icons`.

### 7.4. Prose rules

Sentence-level style (voice, tense, sentence length, noun stacks, banned filler) is
[CONVENTIONS.md § Writing](./CONVENTIONS.md#writing). These bullets are what the docs prose must cover.

- Explain the _why_ behind non-obvious API, especially anything a reader would otherwise "fix": a fake router
  in a demo, a deliberate absence of a part, an intentional ARIA choice.
- Link to sibling components and layouts by their docs URL rather than repeating their rules.
- Do not document internals a consumer cannot reach.

### 7.5. Enforcement

This section is the source of truth for the docs page. `/scaffold-component` writes a page in this shape,
`/audit-component` checks it, and a test fails CI on the rules a parser can check. When you change a rule here,
change its check in the same PR.

| Rule                                                      | Check                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Title, lead, primary example, `## When to use` (§7.2 4–6) | `apps/www/app/utilities/docs-example-fences.test.ts` ("opens with the title, a lead, …") |
| `## Do and don't` from the JSDoc tags (§7.2 6, §4.1)      | `docs-example-fences.test.ts` ("opens its guidance with Do and don't, …")                |
| One live example per section (§7.2 item 7)                | `docs-example-fences.test.ts` ("holds one live example in each section")                 |
| Code inside each `<Example>` (§7.3)                       | `docs-example-fences.test.ts` ("puts each example's code inside its <Example>")          |
| Each example framed, and its key resolves (§7.3)          | `apps/www/app/features/page-examples.test.tsx`                                           |
| Section order, Composition tree, API reference (§7.2)     | `/audit-component`                                                                       |
| Live, complete, built from mantle (§7.3)                  | `/audit-component`                                                                       |
| Lead length in sentences, prose (§7.2 item 4, §7.4)       | `/audit-component`; the test checks only that the lead is one paragraph                  |

oxlint does not parse MDX, so these checks are Vitest tests over the MDX syntax tree. `check:changed` and CI
run them with the `@app/www` tests.

---

## 8. Tests

Colocated with the source. Default to happy-dom (`<component-name>.test.tsx`); use browser mode
(`<component-name>.browser.test.tsx`) only when the test depends on a real-browser API happy-dom does not
implement (see [docs/testing.md → When to reach for browser mode](./docs/testing.md#when-to-reach-for-browser-mode)).

Minimums:

- Renders with the documented minimal usage.
- `className`, `ref`, and arbitrary `data-*` reach the rendered root; `data-slot` is present, and joined where
  a part wraps another.
- For every `asChild` part: the swap renders the child **and** merges classes, data attributes, and the ref.
  (`breadcrumb`, `button`, `icon-button`, `list`, and `slot` do this today; most other `asChild` tests assert
  only classes and `data-slot`.)
- The ARIA and keyboard contract the API promises: roles, `aria-current` / `aria-expanded` / `aria-controls`
  wiring, focus movement, keyboard shortcuts.
- A part that enhances a native element or an ARIA pattern has a `<component>.consumer.test.tsx`: one test
  that drives the main use with `getByRole` and `user.*` only, as a consumer's suite does
  ([§3.6](#36-accessibility-and-motion)). The `consumer` project runs it in plain jsdom with no shims. When it
  fails on a missing API, guard the call in the part; never add a shim to the project.
- Reduced motion, if the component animates.
- Business logic and its edge cases: state machines, parsing/formatting, validation, conditional rendering.
- Every bug fix adds a regression test that fails before the fix and passes after.
- **Every event handler, controlled prop, and documented keyboard contract is driven by a real event.**
  `await user.click(…)` / `await user.keyboard("{ArrowDown}")`, then assert the callback arguments **and** the
  resulting DOM/ARIA state. A component whose value is interaction is not covered by a render that hardcodes
  `open` or `defaultValue` and checks attributes: that tests its initial markup. This includes `disabled` and
  `readOnly` guards, controlled _and_ uncontrolled paths, dismissal, and any select/sort/expand cycle.
- Every documented data attribute and CSS variable is asserted, since [§5](#5-css-variables-are-api) and
  [§6](#6-data-attributes-are-api) make them public API. Where a selector in another file consumes one
  (`has-data-*`, `group-data-*`, `group-has-[…]`, `[&>.…]`), one test renders both sides together and asserts
  the producer emits what the consumer selects.
- SSR-only branches and first-paint behavior ([§3.7](#37-ssr-and-first-paint)) are asserted with
  `renderToString`; post-mount state cannot observe the render path.
- Translation safety ([§3.8](#38-browser-translation)): a locked `translate="no"` is asserted on the rendered
  element, and a label wrapper is driven against a translated DOM: `translateTextNodes` from
  `../../test-utils/translate-text-nodes.js`, then the update that used to throw.

Every test must be able to fail: name the one-line implementation change it would catch. That change is a
wrong behavior, not an edit to a constant the test copies. Add a case only when it reaches a branch, a
boundary, or a lookup entry no sibling reaches. Mock the environment (`matchMedia`, `ResizeObserver`, the
clipboard), never a mantle part; a module wrapper that is the one observable trace needs a `// Why:`
comment. See [docs/testing.md](./docs/testing.md) for the full rules on that, on
[tautological and change-detector tests](./docs/testing.md#no-tautological-tests-no-change-detector-tests),
on [one test per branch](./docs/testing.md#one-test-per-branch), on
[mocking](./docs/testing.md#mock-the-environment-not-the-tree), on why Tailwind utility-string assertions are
not coverage, and on determinism.

Never: rendered-HTML snapshots (`toMatchInlineSnapshot` is fine for serialized data shapes), `*.test.*` files
under `apps/www/app/routes/`, browser mode for something happy-dom can already do, Tailwind utility-string
assertions standing in for behavior, an assertion that a class is absent, arbitrary `setTimeout` waits,
`toBeDefined()` / `not.toThrow()` as a test's only assertion, a `getBy*` query wrapped in `toBeDefined()` /
`not.toBeNull()`, a mocked part's props read through a capture, a constant asserted against a copy of
itself, a `tagName` or child count where the markup is not the contract, or a second case that reaches a
branch a sibling already reaches.

---

## 9. Verification

From the workspace root, once a coherent chunk of work is done and again before reporting completion:

1. `pnpm -w run lint`: 0 errors
2. `pnpm -w run fmt:check`: clean (`pnpm -w run fmt` to fix)
3. `pnpm -w run typecheck`: 0 errors
4. `pnpm -w run test`: all pass. Run it **unscoped**: the `@app/www` suite is the only automated enforcement
   of §4 and §7 (`agent-surface-drift.test.ts` snapshots the component manifest;
   `agent-manifests.server.test.ts` asserts each export's JSDoc survives extraction), and `-F @ngrok/mantle`
   cannot reach it.
5. `pnpm -w run build -F @ngrok/mantle`: succeeds (the only thing that exercises `.d.ts` emit, and so the only
   thing that catches `TS2883` from [§3.4](#34-compound-namespace))

Then commit the generated file these produce: `apps/www/app/utilities/__snapshots__/components-surface.json`
(regenerate with `pnpm -F @app/www test -u`).

Nothing in this list catches a token missing from the non-light themes. Check [§5.4](#54-design-tokens) by
hand.

---

## 10. Auditing an existing component

This is what `/audit-component` runs, and it is the same list a human uses to review a diff. It reports; it
does not sweep ([Scope and status](#scope-and-status)).

### 10.1. Classify

Read every non-test `.tsx` in `packages/mantle/src/components/<component-name>/` (or, for a
family-directory component, `components/<family>/<component-name>.tsx`;
[§2.2](#22-naming)). Fall back to any `.tsx` in the directory when the filename differs
(`icons/`, `pagination/`, `progress/`, `theme/` have no `<dir>/<dir>.tsx`).

- `index.ts` imports a `<name>-parts.ts` module ([§3.4](#34-compound-namespace)) → **compound**; otherwise
  **simple**.
- Detect `asChild` support (imports `Slot`, or accepts `asChild` on any part). It decides whether the docs
  page needs `## Polymorphism`.
- Audit every directory with a `packages/mantle/package.json` export. Skip export-less directories (today only
  `chart`) and `*/primitive.tsx` files. They are internal by design ([§1.2](#12-ship-the-smallest-public-surface)).

### 10.2. Check

Walk the spec in order and record every violation with a file:line:

| Area           | Sections                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------ |
| Surface & API  | [§1.1](#11-one-component-per-user-intent)–[§1.7](#17-forbidden-api-shapes)                 |
| Implementation | [§3](#3-implementation-rules)                                                              |
| Translation    | [§3.8](#38-browser-translation), plus [§6](#6-data-attributes-are-api) for each label slot |
| JSDoc          | [§4](#4-jsdoc), plus [§5.2](#52-documenting) and [§6](#6-data-attributes-are-api)          |
| Docs page      | [§7](#7-the-docs-page)                                                                     |
| Wiring         | [§2](#2-what-a-component-must-ship)                                                        |
| Tests          | [§8](#8-tests)                                                                             |

Translation is a shape check, not a token check, so it needs its own pass over the JSX. Ask one question of
every part: does anything render beside the `children` this part receives? An icon, an indicator, a caret, a
checkmark, a portal, and a sibling that CSS hides all count. When the answer is yes and the part does not wrap
those children in an element, record the part. Record every `[&>svg]` or `[&>span]` selector in the same file
beside it, because a wrapper makes the consumer's element a grandchild and breaks that selector.

### 10.3. Fix

**Auto-fixable: apply directly.** These are mechanical and reversible:

- Missing or incorrect `@see` URL, or a part-level `@see` missing its anchor.
- Missing `Composition` `@example` tree on the namespace JSDoc → derive it from the parts module and the
  existing JSX example, insert as the first `@example`.
- Missing `## Composition` on the docs page → derive from the namespace, insert before `## Polymorphism` /
  `## API Reference`.
- A section titled `Composition` that actually describes `asChild` → rename to `## Polymorphism`. Describing
  something else → rename to a content-accurate title (ask if unclear).
- A full-tree `@example` on a part declaration → replace it with a short snippet of the part inside its
  direct parent ([§4.2](#42-compound-components-one-tree-on-the-namespace)).
- Prose, a heading, a list, or a code block between the page title and the primary example → keep the lead
  ([§7.2](#72-required-structure-in-order) item 4), and move the rest below the primary example: short
  guidance into `## When to use`, and long guidance into its own optional section.
- Two live examples in one section → split it: one heading, use-case sentence, example, and code block for each
  variant ([§7.2](#72-required-structure-in-order) item 7).
- A missing `## When to use` → write it from the `@useWhen` and `@siblings` JSDoc tags, and place it after the
  primary example's code block.
- A missing `## Do and don't`, or a "Common mistakes" section → write the `@do` and `@dont` tags on the primary
  export ([§4.1](#41-every-exported-symbol)), and put `<DosAndDonts />` in a `## Do and don't` section after
  `## When to use`. Move each example of the right way into the section of its variant.
- A usage code block with nothing live above it, or written as a fragment → add a live example and rewrite the
  block to be complete, modeled on the page's existing complete examples.
- Missing route in `routes.ts`, missing nav entry in `navigation-data.ts`, or a missing
  `importPathOverrides` entry → insert in alphabetical order.
- A stale generated file → regenerate ([§9](#9-verification)).

**Needs author judgment: report and wait.** Anything that changes public API, runtime behavior, or
accessibility semantics:

- Adding a `package.json` export. Publishing is irreversible ([§1.2](#12-ship-the-smallest-public-surface)).
  An export-less directory is usually internal on purpose, not an oversight.
- A missing JSDoc description or `@example` where the content is non-obvious.
- Refactoring a non-namespace exported object into a compound namespace ([§3.4](#34-compound-namespace)).
- Adding `asChild` to a part that lacks it, or adding a missing test file.
- A part that renders an element beside the `children` it receives and does not wrap them
  ([§3.8](#38-browser-translation)). The wrapper is a DOM change: it makes a consumer's own element a
  grandchild, so every `[&>…]` selector reaching into the part needs widening in the same edit. The new slot is
  public API from its first release. Report the part, the selectors, and the proposed slot name.
- A component or part borrowing an unearned ARIA pattern word → propose the standards-vocabulary rename with
  the markup and keyboard evidence behind it. Renames are breaking and must go all the way through.
- A prop whose name does not read as the DOM/ARIA it emits (`isActive` → `current`).
- A part that renders rows, an empty state, or a footer from data ([§1.5](#15-composition-vs-data-driven)) →
  propose the parts and the composed tree.
- A part that emits an ARIA role without implementing that pattern's keyboard contract → the author chooses
  between implementing the contract and dropping both the role and the name.

**Never auto-fix a naming violation by changing the markup.** Adding an ARIA role, a keyboard handler, or
`tabIndex` to make an unearned pattern word honest is not a fix. It changes runtime behavior and
accessibility semantics to preserve a name that should change instead.

### 10.4. Report

Group violations by area, mark each auto-fixable or author-judgment, apply the auto-fixable ones, run
[§9](#9-verification), and add a changeset: `patch` for JSDoc/comment-only changes, none if only
`apps/www/app/docs/**`, `navigation-data.ts`, or `routes.ts` changed ([§2.5](#25-changesets)).

---

## 11. Review checklist

Run this against the diff before calling a component done. Each line is a defect if it fails, scoped per
[Scope and status](#scope-and-status).

**Surface**

- [ ] Answers one user intent no existing component already answers; the primary export's JSDoc names the
      sibling boundary in `@useWhen` and `@siblings` tags.
- [ ] Nothing is public that could have stayed module-internal.
- [ ] A PR that adds a public component states stable or preview and the evidence ([§1.2](#12-ship-the-smallest-public-surface)).
- [ ] Each new or changed public API matches the sketch that Cody approved; no prop on `Root` does the job of a
      part, no boolean flag for a state of the data, no built-in product copy, and an unknown value is `null`
      ([§1.12](#112-sketch-the-api-then-wait)).
- [ ] Each new prop names the shipped app that needs it; a behavior with one right answer has no prop
      ([§1.9](#19-build-the-behavior-in-before-you-add-a-prop)).
- [ ] Outermost part is `Root`; every part name is the web-standards term for what it renders.
- [ ] No unearned ARIA pattern word anywhere in the component or part names.
- [ ] Props read as the ARIA/DOM they emit; no prop-bag passthrough props.
- [ ] State props use the vocabulary of [§1.11](#111-prop-vocabulary); defaults follow the browser, and only the
      dialog family is modal ([§1.10](#110-follow-the-browser)).
- [ ] No data prop renders: rows, empty state, and footer are parts, and rows from data come from a function child.
- [ ] Namespace is one level deep: a `<name>-parts.ts` module, aliased in `index.ts` ([§3.4](#34-compound-namespace)).
- [ ] No `forwardRef`, no `React.FC`, no `displayName` assignment.
- [ ] Mutually exclusive states are a discriminated union, not a boolean bag.
- [ ] A breaking change ships its migration guide and codemod, or the guide says `manual:` with a reason
      ([VERSIONING.md](./VERSIONING.md), the `write-migration` skill).
- [ ] Nothing imports a router or app framework; router state enters through a structural type and the glue is an
      `apps/www` recipe.

**Code**

- [ ] `"use client"` only on interactive leaves, and `server-exports.json` updated; named exports; `.js`-suffixed relative imports; `ComponentProps<…>`-based
      props.
- [ ] `data-slot` on every part, joined where wrapping.
- [ ] `asChild` on every DOM-rendering part (`SelfClosingWithAsChild` where there are no children), or a
      commented exception.
- [ ] `className` composed with `cx`, consumer's last; no `any`, type assertions, or non-null assertions;
      `== null` for nullish checks.
- [ ] Invariants throw descriptively; no `console.error` as handling.
- [ ] Animation honors reduced motion; SSR renders the final paint.
- [ ] At a 320px viewport, nothing makes the page scroll sideways or clips content.
- [ ] An input changes what the user sees in the next frame, and nothing shifts the layout after the first paint
      ([§3.9](#39-performance)).
- [ ] No listener or state does a job that CSS or the platform does; a handler for a scroll, a resize, or a
      pointer move does layout work one time for each frame at most.
- [ ] A part that a page holds many times shares its listeners and observers, and does no work at mount while
      it is off screen.
- [ ] No part leaves text bare beside a sibling: no element mounts in front of it, no keyed list re-sorts in
      front of it, no text child unmounts while a sibling stays, no child swaps between a string and an element,
      and no portal, keyed `Fragment`, array, or text-returning component holds bare text directly.
- [ ] Every part that renders an unconditional element beside the `children` it receives wraps them, and every
      `[&>…]` selector the wrapper displaced is widened in the same edit.
- [ ] Code, keys, filenames, IDs, and passcodes carry `translate="no"`, locked when the part can never hold
      prose.

**Docs**

- [ ] JSDoc on every export: contract description, `@see` (with part anchor); one `@example` on each public
      export; per-prop docs with defaults.
- [ ] Compound: composition tree first, then full-tree JSX, on the namespace only; each part has a short
      snippet.
- [ ] Every public CSS variable documented in **both** the JSDoc and the docs-page API reference, with the
      default a consumer actually observes. Private variables use `--_` and stay undocumented.
- [ ] Every `data-*` the component renders appears in the JSDoc and in a `Data Attribute` table under the
      part's heading in the API reference; boolean states use presence semantics.
- [ ] Every label slot a part renders is documented under that part, in both the JSDoc and the API reference,
      with the wrapper's `display` stated.
- [ ] Docs page has the required sections in order; `title:` is the Title Case display name; every example is
      live and self-contained.
- [ ] The page opens with the title, a lead of one or two sentences, and the primary example above the fold;
      `## When to use` follows that example's code block ([§7.2](#72-required-structure-in-order) items 4–6).
- [ ] The primary export carries `@do` and `@dont` tags, each `@dont` names the habit from another library or
      the native element, and `## Do and don't` with `<DosAndDonts />` follows `## When to use`
      ([§4.1](#41-every-exported-symbol)).
- [ ] Every example builds its surround from existing mantle components, with no hand-rolled list, table, or
      card ([§7.3](#73-examples-must-be-live-and-complete)).
- [ ] Trees in the JSDoc and the docs page match.
- [ ] Each variant and use case has its own section, with one example and its code block
      ([§7.2](#72-required-structure-in-order) item 7).

**Wiring**

- [ ] `index.ts`, `package.json` export (alphabetical), route, and nav entries all present and consistent.
- [ ] `importPathOverrides` if the slug is not the export key; `doNotPublish` if applicable.
- [ ] New tokens have values in both theme blocks of `mantle.css`.
- [ ] Changeset with the right bump and consumer-facing prose.

**Proof**

- [ ] Tests cover render, forwarding, the `asChild` merge triple, ARIA/keyboard, and business-logic edge cases.
- [ ] A consumer can find and act on each native-enhancing part by role, with no `force`
      ([§3.6](#36-accessibility-and-motion)).
- [ ] A rewrite matches the last release in each way a user acts: role, label, and text clicks, the keyboard,
      text selection, and the screen-reader outline and stops, in Chromium, Firefox, and WebKit. A difference
      is a regression until the maintainer approves it, and the migration guide then says why.
- [ ] Every part that wraps children, portals them, or locks `translate="no"` has a `translateTextNodes`
      regression test that drives the update which used to throw.
- [ ] All five verification commands pass, and `components-surface.json` is regenerated **and committed**.
- [ ] Each claim of speed or size gives the base, the branch, and the command.
- [ ] The PR description has the north-star pass ([docs/north-star.md](./docs/north-star.md#how-to-use-the-goals)).

---

## Reference

- [CONVENTIONS.md](./CONVENTIONS.md): general code style, TypeScript, prose, package management.
- [docs/testing.md](./docs/testing.md): the test rules and tooling for every package.
- [AGENTS.md](./AGENTS.md): the task router that sends component work here.
- [Philosophy](./apps/www/app/docs/philosophy.mdx): the long-form rationale §0 distills.
- `decisions/`: the argued-over decisions, including
  `2025-07-16-compound-component-named-exports.md` (namespaces over separate part imports),
  `2026-11-15-tree-shakeable-compound-components.md` (module namespaces),
  `2026-07-04-list-family-api-design.md` (naming and composition),
  `2026-07-08-docs-information-architecture.md` (categories),
  `2026-07-15-theme-switcher-compound-api.md` (parts over prop bags).
- Workflows implementing this spec: `.claude/commands/scaffold-component.md`,
  `.claude/commands/audit-component.md`, `.claude/commands/promote-preview-component.md`, and, for a
  breaking `minor`, `.claude/commands/scaffold-migration.md` with the `write-migration` skill.
- **Shapes worth copying, with their known gaps.** Copy compound-namespace JSDoc from `alert` or `card`. Copy
  docs-page structure from `list` or `selectable-list`. Copy the
  CSS-variable tables from `alert` and `icon-button`. Do **not** copy: `card` and `dialog` ship no test file;
  `code-block` emits `data-highlighted="false"` against [§6](#6-data-attributes-are-api) and uses `…`
  placeholders in its code blocks against [§7.3](#73-examples-must-be-live-and-complete); `dialog`, `empty`,
  and `code-block` predate §7.2's section order.
