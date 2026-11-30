import { jsxNoConditionalBeforeText } from "./jsx-no-conditional-before-text.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("jsx-no-conditional-before-text", jsxNoConditionalBeforeText, {
	valid: [
		// A text to blank swap is a text update, not an insert.
		'<p>{on ? "Save" : " "}Total</p>',
		// Two fragments that reuse their element update in place.
		"<p>{on ? <><b />On</> : <><b />Off</>}Total</p>",
		// An explicit key after spreads wins.
		'<button>{on ? <i {...a} key="fixed" /> : <i {...b} key="fixed" />}Save</button>',
		// Known gap: a dynamic key is most often a stable id.
		"<p><i key={selectedId} />Save</p>",
		// An explicit space is a blank text node, which no engine moves.
		'<p>{on && <i />}{" "}Save</p>',
		'<p>{on && <i />}&nbsp;{"Save"}</p>',
		// React reads `key={1}` and `key="1"` as the same key.
		'<button>{on ? <i key={1} title="on" /> : <i key="1" title="off" />}Save</button>',
		// A portal and a comparison render no node in place.
		"<p>{on && <i />}{createPortal(<b>Dialog</b>, target)}</p>",
		"<p>{on && <i />}{on === true}</p>",
		// A map over an array literal never gains or loses a row.
		"<p>{[1, 2].map((n) => <i key={n} title={title} />)}Save</p>",
		// Control: the blank text node is the insert anchor, and no engine moves it.
		'<button>{on && <i />} {"Save"}</button>',
		// React updates a same-type, same-key element in place, so nothing inserts.
		'<button>{on ? <i title="on" /> : <i title="off" />}Save</button>',
		// An empty fragment holds no node, so nothing inserts before the text.
		"<button>{open && <></>}Save</button>",
		// Optional chaining keeps the `.map()` exemption.
		"<div>{on && <i />}{rows?.map((row) => <b key={row.id} />)}</div>",
		// A static expression value is still `translate="no"`.
		'<button translate={"no"}>{on && <i />}Save</button>',
		// The documented fix: the icon now inserts before an element sibling.
		'<button>{icon && <Icon svg={icon} />}<span data-slot="button-label">{children}</span></button>',
		// Moving the element after the text turns the mount into an `appendChild`.
		"<button>{children}{icon && <Icon svg={icon} />}</button>",
		// A lone expression child goes through `setTextContent`, which repairs the subtree.
		"<button>{children}</button>",
		"<button>{label && label}</button>",
		// An unconditional element never mounts, so nothing inserts before the text.
		"<button><Icon svg={icon} />{children}</button>",
		// A conditional element before another conditional element inserts before an element.
		"<button>{icon && <Icon svg={icon} />}{badge && <Badge />}</button>",
		// A container holding a plain element is an element, not text.
		"<button>{icon && <Icon svg={icon} />}{<Label />}</button>",
		// A branch that renders nothing is not a text node, so the following child holds either an
		// element or no node. `chart/primitive.tsx` is full of this shape.
		"<button>{icon && <Icon svg={icon} />}{footer == null ? null : <div>{footer}</div>}</button>",
		"<button>{icon && <Icon svg={icon} />}{open ? <Panel /> : null}</button>",
		// Text before the conditional element is the safe order.
		"<button>Submit{icon && <Icon svg={icon} />}</button>",
		// A `.map()` whose callback returns an element renders elements or nothing
		// (`chart/tooltip.tsx`).
		"<div>{total && <Total />}{points.map((point) => <Row key={point.key} />)}</div>",
		"<div>{total && <Total />}{points.map((point) => (open ? <Row key={point.key} /> : null))}</div>",
		// The engine skips a subtree under `translate="no"`, so it reparents no text node there
		// (`code-block.tsx`).
		'<button translate="no">{icon && <Icon svg={icon} />}Save</button>',
		'<pre translate="no"><code>{lines.map((line) => <>{line.first && <Gap />}{line.text}</>)}</code></pre>',

		// Known gap: a child the rule cannot read statically does not count as text. `{children}`
		// and `{label}` hold an element at many call sites, so a report there is often wrong.
		"<button>{icon && <Icon svg={icon} />}{children}</button>",
		"<button>{icon && <Icon svg={icon} />}{item.label}</button>",
		"<button>{icon && <Icon svg={icon} />}{translate('submit')}</button>",
		"<div>{total && <Total />}{points.map((point) => point.label)}</div>",
		"<div>{total && <Total />}{points.map((point) => { return <Row />; })}</div>",
		// The engine leaves `code` and SVG text untranslated, so nothing there is reparented.
		"<code>{on && <i />}Save</code>",
		"<svg><text>{on && <tspan />}Save</text></svg>",
		// Mantle's `Code` and `Kbd` carry `translate="no"` by default.
		"<Code>{on && <i />}Save</Code>",

		// React places a node and the nodes after it in one commit, and the insert skips the new
		// ones. Text that only the new branch renders is never a node the engine moved.
		"<p>{on ? <>Use <a /> here.</> : <>Done.</>}</p>",
		// Two children with one guard mount together, so the text is new when the element mounts.
		'<p>{type && <i />}{type && " · used"}</p>',

		// Mantle's sidebar rows wrap each run of text in a `<span>`, so no bare text reaches the DOM.
		"<Sidebar.ItemButton>{icon && <svg />}Servers</Sidebar.ItemButton>",
		"<Sidebar.ItemButton><>{icon && <svg />}Servers</></Sidebar.ItemButton>",

		// React reuses a keyed element from the other branch, so the insert names it, not the text.
		'<p>{on ? <><i /><b key="anchor" /></> : <><b key="anchor" /></>}Save</p>',
		// Every outcome is one `<i>`, which React updates in place.
		'<p>{(on && <i title="on" />) || <i title="off" />}Save</p>',
		// React turns a key into a string, so `1` and `"1"` are one key.
		'<p><i key={on ? 1 : "1"} />Save</p>',
		// The parent remounts whole with its children, so no insert names the old text.
		'<p key={on ? "open" : "closed"}>{on && <i />}Save</p>',
		"{on && <p>{on && <i />}Save</p>}",
		// React hoists `meta` into `<head>`.
		'<p>{on && <meta name="description" content="Status" />}Save</p>',
		// `&#32;` is a space, and a blank text node is a safe anchor.
		'<p>{on && <i />}&#32;{"Save"}</p>',
		// With `asChild`, the row wraps the text of its child element.
		'<Sidebar.ItemButton asChild><a href="/">{on && <i />}Inbox</a></Sidebar.ItemButton>',
		// `Kbd` stamps `translate="no"` after its props spread.
		'<Kbd {...{ translate: "yes" }}>{on && <i />}F1</Kbd>',
		// A `Suspense` fallback renders in place, so it inherits `translate="no"`.
		'<div translate="no"><Suspense fallback={<p>{on && <i />}Loading</p>}><Content /></Suspense></div>',

		// React hoists `title`, and a `link` before the text is the anchor.
		"<div>{on && <title>Inbox</title>}Save</div>",
		'<div>{on && <i />}<link rel="stylesheet" href="/print.css" />Save</div>',
		// Google Translate skips an element with the `notranslate` class.
		'<p className="notranslate">{on && <i />}Save</p>',
		// A spread with no `translate` key keeps the part's default.
		'<CodeBlock.Title {...{ id: "file" }}>{on && <i />}Filename</CodeBlock.Title>',
		// An index key over a fixed-length list never changes.
		"<p>{[first, second].map((value, index) => <i key={index} title={value} />)}Save</p>",
		// Two nested fragments with one key match child by child.
		"<p>{on ? <><><i />Yes</></> : <><><i />No</></>}Total</p>",
		// The guard that mounts the icon also replaces the enclosing element.
		'<section key={on ? "a" : "b"}><p>{on && <i />}Save</p></section>',
		"on ? <p>{on && <i />}Save</p> : <hr />",
		// A later spread sets the key on every render.
		'<p><i key={on ? "a" : "b"} {...{ key: "fixed" }} />Save</p>',
		// React renders no `noscript` content on the client.
		"<noscript><p>{on && <i />}Enable JavaScript</p></noscript>",
		// A sidebar row wraps the text of fragments a block-bodied `.map()` returns.
		"<Sidebar.ItemButton>{rows.map((row) => { return <>{row.active && <i />}Inbox</>; })}</Sidebar.ItemButton>",

		// A braced string is the same static class.
		'<p className={"notranslate"}>{on && <i />}Save</p>',
		// Object rows with literal ids never move.
		'<p>{[{ id: "a" }, { id: "b" }].map((row) => <i key={row.id} title={title} />)}Save</p>',
		// The ternary changes on the same value as the host's key, so the host remounts.
		'<button key={busy ? "sending" : "idle"}>{busy ? <i /> : <b />}Save</button>',
		// A sidebar row wraps fragments that an `if` returns.
		"<Sidebar.ItemButton>{rows.map((row) => { if (row.visible) return <>{row.active && <i />}Inbox</>; return null; })}</Sidebar.ItemButton>",
		// Mantle's `Code` renders a native `code`, which the engine skips.
		"<Code translate={undefined}>{on && <i />}Filename</Code>",
		// A literal `false` never renders its right side.
		"<button>{false && <i />}Save</button>",
		// React hoists a keyed `title` into `<head>`.
		'<div><title key={busy ? "a" : "b"}>Inbox</title>Save</div>',

		// Two layouts that keep the same icon and text slots update in place.
		"busy ? <button><i />Saving</button> : <button><i />Save</button>",
		// A lone string branch goes through text content, which does not throw.
		"busy ? <button><i />Saving</button> : <button>Save</button>",
		// Two different hosts remount whole.
		"busy ? <span><i />Saving</span> : <button><b />Save</button>",
	],
	invalid: [
		{
			// React reuses the button, so the new icon inserts before the old text.
			code: "busy ? <button><Spinner />Saving</button> : <button><Icon />Save</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: a later spread can replace the `notranslate` class.
			code: '<p className="notranslate" {...{ className: "ordinary" }}>{on && <i />}Save</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: both branches render the same `p`, so React reuses it and inserts the icon.
			code: "on ? <p>{on && <i />}Save</p> : <p>{null}Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: the icon's own key changes while `show` keeps the parent mounted.
			code: '{show && <p>{show && <i key={version ? "b" : "a"} />}Save</p>}',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: the key toggles on another value, so `busy` inserts into a mounted element.
			code: '<p key={compact ? "a" : "b"}>{busy && <i />}Save</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: the guarded side changes on its own while the ancestor stays mounted.
			code: "{show && <p>{show && (busy ? <i /> : <b />)}Save</p>}",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: a spread with a `translate` key can turn translation back on.
			code: '<CodeBlock.Title {...{ translate: "yes" }}>{on && <i />}Filename</CodeBlock.Title>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: `meta` with `itemProp` stays in the body.
			code: '<p>{on && <meta itemProp="name" content="Status" />}Save</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: a key over variables can swap rows, and a swap is an insert.
			code: "<p>{[first, second].map((id) => <i key={id} />)}Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: the guarded side can change on its own while `show` stays on.
			code: '<p>{show && (busy ? <i /> : <b />)}{show && "new"}Save</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: `CodeBlock.Title` takes a `translate` prop, so a spread can turn translation on.
			code: "<CodeBlock.Title {...props}>{on && <i />}Save</CodeBlock.Title>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: text that both branches render is reused, so the new element inserts before it.
			code: "<p>{on ? <><a />Done.</> : <><b />Done.</>}</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: two different guards flip on their own.
			code: '<p>{icon && <i />}{type && " · used"}</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: a blank text node that mounts is an insert too.
			code: '<p>{on && " "}{"Save"}</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// The new first element inserts before the branch's own text.
			code: "<button>{busy ? <><i />Loading</> : <><b />Save</>}</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Decide by children, not by how the fragment is spelled.
			code: "<p>{on ? <React.Fragment><i /></React.Fragment> : <React.Fragment />}Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A conditional callback makes a fixed list change.
			code: "<p>{[1, 2].map((n) => n === active && <i key={n} />)}Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			code: "<p>{[1, 2].map((n) => <i key={`${n}-${version}`} />)}Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A fragment with a conditional key remounts its children.
			code: '<p><React.Fragment key={on ? "a" : "b"}><i /></React.Fragment>Save</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: `&nbsp;` joined to text is one text node.
			code: "<p>{on && <i />}&nbsp;Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// An insert inside a fragment lands before the next node after it.
			code: "<p><>{on && <i />}</>Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A spread can carry a key, so the two elements can differ.
			code: "<button>{on ? <i {...a} /> : <i {...b} />}Save</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A conditional key remounts the element.
			code: '<p><i key={on ? "on" : "off"} />Save</p>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// An empty list renders no node, so the insert anchor is the text.
			code: "<div>{on && <i />}{rows.map((n) => <b key={n} />)}Save</div>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// `{null}` renders no node, so it does not separate the insert from the text.
			code: "<button>{icon && <Icon />}{null}Save</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A fragment owns no host node, so the text inside it is bare text.
			code: "<div>{on && <i />}{rows.map((row) => <>Row</>)}</div>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A conditional inside a map callback mounts an element.
			code: "<p>{rows.map((r) => r.show && <i key={r.id} />)}Save</p>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A list that gains a row inserts it before the next host sibling.
			code: "<div>{items.map((item) => <b key={item} />)}Save</div>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A type annotation changes nothing at runtime.
			code: "<button>{(on && <i />) satisfies ReactNode}Save</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Control: a different key remounts the element.
			code: '<button>{on ? <i key="a" /> : <i key="b" />}Save</button>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// In JSX the last assignment wins, so the spread re-enables translation.
			code: '<button translate="no" {...{ translate: "yes" }}>{on && <i />}Save</button>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// The nearest `translate` decides, and `yes` re-enables translation.
			code: '<div translate="no"><aside translate="yes"><button>{on && <i />}Save</button></aside></div>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A portal mounts elsewhere, so it does not inherit the attribute.
			code: '<div translate="no">{createPortal(<p>{on && <i />}Save</p>, node)}</div>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// An element in a prop renders where the component puts it, not under this element.
			code: '<Popover translate="no" content={<p>{on && <i />}Save</p>} />',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Whitespace-only JSX text between the two children does not separate them.
			code: ["<button>", "\t{icon && <Icon svg={icon} />}", "\tSave", "</button>"].join("\n"),
			errors: [{ messageId: "conditionalBeforeText", line: 3 }],
		},
		{
			// A JSX comment renders nothing, so it does not separate them either.
			code: "<button>{icon && <Icon svg={icon} />}{/* the label */}Save</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			code: "<button>{icon && <Icon svg={icon} />}Submit</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// The report underlines the text itself, not the newline and indent the `JSXText` span
			// swallows. Without the trim this lands on line 2, at the column just past `/>}`. The
			// columns are zero-based, so 1 to 7 spans `Submit` past the leading tab.
			code: ["<button>", "\t{icon && <Icon svg={icon} />}", "\tSubmit", "</button>"].join("\n"),
			errors: [
				{ messageId: "conditionalBeforeText", line: 3, column: 1, endLine: 3, endColumn: 7 },
			],
		},
		{
			code: "<button>{icon && <Icon svg={icon} />}{`Hi ${name}`}</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A ternary with one element branch still mounts and unmounts an element.
			code: "<button>{open ? <CaretUp /> : null}Save</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Swapping one element for another is still an insert. React places the new fiber with
			// `insertBefore(next, hostSibling)`, and that sibling is the reparented text node.
			code: "<button>{open ? <CaretUp /> : <CaretDown />}Save</button>",
			errors: [{ messageId: "conditionalBeforeText", column: 44 }],
		},
		{
			// A fragment reparents its children into the same host element.
			code: "<>{icon && <Icon svg={icon} />}Save</>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// A conditional whose branches mix an element and text can insert before the text.
			code: "<button>{open ? <CaretUp /> : 'closed'}Save</button>",
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Only `translate="no"` stops the engine. Any other value leaves the subtree translatable.
			code: '<button translate="yes">{icon && <Icon svg={icon} />}Save</button>',
			errors: [{ messageId: "conditionalBeforeText" }],
		},
		{
			// Each offending pair reports once, so a three-child run reports twice.
			code: "<button>{icon && <Icon />}Save{badge && <Badge />}Total</button>",
			errors: [{ messageId: "conditionalBeforeText" }, { messageId: "conditionalBeforeText" }],
		},
	],
});
