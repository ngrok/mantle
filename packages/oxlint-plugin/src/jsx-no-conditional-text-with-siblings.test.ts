import { jsxNoConditionalTextWithSiblings } from "./jsx-no-conditional-text-with-siblings.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("jsx-no-conditional-text-with-siblings", jsxNoConditionalTextWithSiblings, {
	valid: [
		// A lone list of elements with a plain-text empty state heals.
		'<div>{ids.length ? ids.map((id) => <b key={id}>{id}</b>) : "No rows"}</div>',
		// A text to blank swap is a text update.
		'<p>{on ? "Save" : " "}Total</p>',
		// Fragments with the same key update in place.
		'<p>{on ? <React.Fragment key="a"><b />On</React.Fragment> : <React.Fragment key="a"><b />Off</React.Fragment>}<i /></p>',
		// An outer fallback keeps text mounted.
		'<p>{(items?.length && "Items") ?? "Empty"}<i /></p>',
		'<p>{(ready && "Ready") || (busy && "Busy") || "Idle"}<i /></p>',
		// Control: a lone primitive goes through `setTextContent`.
		'<span>{on && "Row"}</span>',
		// Two fragments of the same shape update their text in place.
		"<p>{on ? <><b />On</> : <><b />Off</>}<i /></p>",
		// `||` replaces a falsy `0`, so only the element renders.
		"<p>{(on ? 0 : null) || <i />}<b /></p>",
		// A `size` prop is most often a string, never `0`.
		"<p>{props.size && <i />}<b /></p>",
		// Known gap: text passed straight to a portal or held in an array literal.
		'<p>{createPortal(on && "Dialog", target)}</p>',
		'<p>{on && ["Save"]}<i /></p>',
		// Known gap: a mapped value this package cannot read stays unknown, like any other.
		"<button>{items.map((item) => item.label)}<Icon /></button>",
		// React renders no node for `""`, so this conditional never holds text.
		'<button>{label && ""}<Icon /></button>',
		// `??` and `||` replace a nullish left side, so every outcome is text.
		'<p>{(on ? "On" : null) ?? "Off"}<i /></p>',
		'<p>{(on ? "On" : null) || "Off"}<i /></p>',
		// A plain identifier on the left of `&&` is most often a boolean. Without types the rule cannot
		// tell `count && <Badge />` from `open && <Badge />`, so it does not report either.
		"<div>{count && <i />}<b /></div>",
		// The engine skips a subtree under `translate="no"` (`code-block.tsx`).
		'<pre translate="no"><code><>{index > 0 && "\\n"}<Line /></></code></pre>',
		// Both branches render text, so React writes the new value through `commitTextUpdate` and
		// the translation reverts. This is the row the decision doc marks safe.
		'<button>{open ? "Show less" : "Show more"}<Icon svg={caret} /></button>',
		'<span>Turn password visibility {showPassword ? "off" : "on"}</span>',
		// A lone expression child goes through `setTextContent`, which repairs the subtree.
		'<button>{open ? "Show less" : "Show more"}</button>',
		"<button>{label && label}</button>",
		// An unknown branch reads as text on both sides far more often than not.
		'<button>{error ? error.message : "All good"}<Icon svg={caret} /></button>',
		"<button>{count ?? total}<Icon svg={caret} /></button>",
		// A branch this package cannot read statically holds an element far more often than a
		// string, so the rule trades this recall for precision. All four shapes are common in
		// `ngrok-private/frontend`, and every one of them renders elements.
		"<button>{expanded && belowTheFold}<Icon svg={caret} /></button>",
		"<button>{touched && errors.map((error) => <p>{error}</p>)}<Icon svg={caret} /></button>",
		"<button>{done && (() => renderSummary())()}<Icon svg={caret} /></button>",
		// A nested conditional recurses, so this reads as element-or-nothing rather than unknown.
		"<button>{wide && (full ? <Full /> : <Compact />)}<Icon svg={caret} /></button>",
		// Every branch is an element, so no text node is ever removed.
		"<button>{open ? <CaretUp /> : <CaretDown />}<Label /></button>",
		"<button>{icon && <Icon svg={icon} />}<Label /></button>",
		// The text is wrapped, so the span unmounts and the span is an element.
		"<button>{label && <span>{label}</span>}<Icon svg={caret} /></button>",
		// Not a conditional at all.
		"<button>{label}<Icon svg={caret} /></button>",

		// The engine leaves `code` and mantle's `Code` untranslated, so nothing there is reparented.
		'<code>{on && "--force"}<i /></code>',
		'<Code>{on && "--force"}<i /></Code>',

		// Mantle's sidebar rows wrap each run of text in a `<span>`, so no bare text reaches the DOM.
		'<Sidebar.DisclosureTrigger>{open ? <><Count />{label && "Inbox"}</> : null}</Sidebar.DisclosureTrigger>',

		// A nested fragment pair is matched child by child too.
		"<p>{on ? <><><i />Yes</></> : <><><i />No</></>}</p>",
		// An unreadable key can equal the other one, so a remount is not proven.
		"<p>{on ? <Fragment key={id}>On</Fragment> : <Fragment key={id}>Off</Fragment>}<i /></p>",
		// `Loading` is a lone string, and the array holds only elements.
		'<p>{ready ? [<b key="row" />] : loading && "Loading"}</p>',
		// A list is truthy, so `||` never reaches `"Empty"`.
		'<p>{rows.map((row) => <b key={row.id} />) || "Empty"}<i /></p>',
		// `||` replaces the `""` an empty interpolation renders.
		'<p>{`${label}` || "Fallback"}<i /></p>',
		// A fixed list of text rows keeps its nodes.
		"<p>{[1, 2].map((n) => `${n}!`)}<i /></p>",
		// React writes `noscript` content as text.
		'<noscript>{on && "Enable JavaScript"}<b /></noscript>',

		// `??` never reaches the element, because a number is never nullish.
		"<p>{(on ? 0 : 1) ?? <i />}<b /></p>",
		// A falsy number renders `0` or `NaN` as text, so the node stays.
		'<p>{+count && "Items"}<i /></p>',
		// A space row is a text node that React updates in place.
		'<p>{[1].map(() => (on ? "Ready" : " "))}<i /></p>',
		// An out-of-range character reference does not stop the rule.
		"<p>{on ? <>&#x110000;</> : <>Hello</>}</p>",

		// A number always prints, so both branches render text.
		'<p>{loading ? "Loading" : `${index + 1}`}<i /></p>',
		// A count with a `0` fallback renders `0` as text.
		'<p>{(items?.length ?? 0) && "Items"}<i /></p>',
		// `&&` and `||` pick between two fragments the way a ternary does.
		"<p>{(online && <><i />Online</>) || <><i />Offline</>}</p>",

		// Two layouts with text in the same slot update the text in place.
		"pending ? <button><i />Sending</button> : <button><i />Send</button>",
	],
	invalid: [
		{
			// React reuses the button and swaps the old text for an element.
			code: "pending ? <button><i />Sending</button> : <button>Send<b /></button>",
			errors: [{ messageId: "textBecomesElement" }],
		},
		{
			// An optional `.map()` can stop at `undefined`, so `??` can reach the text.
			code: '<p>{items?.map((item) => <i key={item} />) ?? "Empty"}<b /></p>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A `Fragment` owns no host node, so a new key removes its text one by one.
			code: '<p><Fragment key={on ? "a" : "b"}>Save</Fragment></p>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// Control: a key that falls back to the index changes as rows move, and the row stays mounted.
			code: '<span key={item.id ?? index}>{index > 0 && ", "}<code>{item.id}</code></span>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A named `Fragment` owns no host node, so its lone child is not exempt.
			code: '<p><React.Fragment>{on && "Save"}</React.Fragment></p>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// Fragments with different keys remount and remove their text.
			code: '<p>{on ? <React.Fragment key="a">On</React.Fragment> : <React.Fragment key="b">Off</React.Fragment>}<i /></p>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A `.map()` child is an array, not a primitive React writes as text.
			code: '<span>{ids.map(() => "Row")}</span>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			code: "<span>{on && <>Row</>}</span>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A fragment branch against a string branch remounts.
			code: '<p>{on ? <>On</> : "Off"}<i /></p>',
			errors: [{ messageId: "textBecomesElement" }],
		},
		{
			// An explicit `React.Fragment` owns no host node.
			code: "<p>{ids.map((id) => <React.Fragment key={id}><i />Row</React.Fragment>)}<b /></p>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// `??` keeps `false`, so the text unmounts.
			code: '<p>{(on && "On") ?? "Off"}<i /></p>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// An optional count can be `undefined`.
			code: '<p>{items?.length && "Items"}<i /></p>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// An interpolation with no fixed text can be `""`.
			code: '<p>{on ? "Value" : `${label}`}<i /></p>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// React drops `""` from a child list, so the text node unmounts.
			code: '<h1>Charts{show ? " / List" : ""}</h1>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A fragment owns no host node, so its text unmounts by itself.
			code: "<div>{on && <>Save</>}<i /></div>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			code: "<p>Delete the account{all && <> for all of its members</>}</p>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// Clearing a mapped text list removes each text node beside the icon.
			code: "<div>{ids.map((id) => `${id}!`)}<i /></div>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A fragment is not a host node, so its lone child is not on the `setTextContent` path.
			code: '<button><>{label && "Submit"}</></button>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A same-line space is a sibling text node.
			code: '<button>{on && "Save"} </button>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// `length && …` renders `0` as text, then swaps it for the element.
			code: "<div>{items.length && <i />}<b /></div>",
			errors: [{ messageId: "textBecomesElement" }],
		},
		{
			// A type annotation changes nothing at runtime.
			code: '<button>{on && ("Save" as const)}<i /></button>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A bigint and a negative number render as text.
			code: "<button>{on && 42n}<i /></button>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			code: "<button>{on && -1}<i /></button>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// `&&` renders nothing when the test is falsy, so the text unmounts beside the icon.
			code: '<button>{label && "Submit"}<Icon svg={caret} /></button>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A nested conditional recurses down to the text, so this still reports.
			code: '<button>{wide && (full ? "Show less" : <Compact />)}<Icon svg={caret} /></button>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A ternary with a `null` branch removes the text node the same way.
			code: '<button>{open ? "Show less" : null}<Icon svg={caret} /></button>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			code: '<button>{open ? "Show less" : undefined}<Icon svg={caret} /></button>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// A text sibling is a sibling too: the decision doc's "siblings remain" row.
			code: '<span>Turn password visibility {showPassword && "off"}</span>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// The text changes type to an element, which React commits as a replace.
			code: '<button>{open ? "Show less" : <CaretDown />}<Label /></button>',
			errors: [{ messageId: "textBecomesElement" }],
		},
		{
			code: "<button>{count ? 3 : <Badge />}<Label /></button>",
			errors: [{ messageId: "textBecomesElement" }],
		},
		{
			// A template literal is text.
			code: "<button>{name && `Hi ${name}`}<Icon svg={caret} /></button>",
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// Whitespace between children does not make the conditional a lone child.
			code: ["<button>", '\t{label && "Submit"}', "\t<Icon svg={caret} />", "</button>"].join("\n"),
			errors: [{ messageId: "textCanUnmount", line: 2 }],
		},
		{
			// A fragment hosts the same sibling relationship.
			code: '<>{label && "Submit"}<Icon svg={caret} /></>',
			errors: [{ messageId: "textCanUnmount" }],
		},
		{
			// Two offending children report twice.
			code: '<button>{label && "Submit"}{hint && "now"}</button>',
			errors: [{ messageId: "textCanUnmount" }, { messageId: "textCanUnmount" }],
		},
	],
});
