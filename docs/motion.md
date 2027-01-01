# Motion

These are the rules for each animation and transition in mantle. They come from Emil Kowalski's animation
guidance (his v2 skills: one rule set for motion, interruption, and layout shift), cut to the rules mantle uses.
The `motion` skill applies them; this file is the normative copy. The chart engine paints its own motion:
[docs/charts.md](./charts.md) holds those rules.

Motion explains a change: where an element came from, where it went, and what moved to make room. Motion that
explains nothing is noise. Leave it out. "The motion is already right" and "remove it" are valid results.

## Rules

1. **Ease out, strongly.** Use `ease-out-strong` (`cubic-bezier(0.23, 1, 0.32, 1)`) for each element that enters,
   exits, or changes shape. It moves most of the distance at once and then settles, so the UI answers the input
   at once. Tailwind's `ease-out` is too shallow at 200ms. Never use `ease-in` for UI: a slow start reads as lag.
   A color change keeps the default curve. Use `linear` only for a progress bar or a spinner.
   (lint: `mantle/motion-curve`)
2. **Keep it short.** Use 200ms to enter and to change shape, and 150ms for an exit fade. UI that answers an input
   never runs longer than 300ms.
3. **Move a short distance.** Settle 4px, not a full height. Never start from `scale(0)`; start from a value near
   the end value.
4. **Keep the control still.** The trigger, the toggle, and the header keep one size in each state. Only the
   content that changes moves. Never animate a trigger's padding to make room for its content.
5. **Fade with size.** Content that grows or shrinks also fades, so it never shows clipped at full opacity.
6. **Move the neighbors when a box cannot animate.** A `<tr>` cannot animate its height. Slide the rows below it
   with `translate` instead (FLIP), and animate the height of the box that holds them on the same curve and
   duration. Without the box, an exit leaves an empty area and the content after it jumps when the exit
   commits. Content that enters must not resize the columns around it either (`contain: inline-size` on a grid
   cell). The `motion` skill has the FLIP steps. No layout shift beats an animated one.
7. **Mirror the exit.** An exit uses the same curve and the reverse path of its enter. Run the parts of an exit at
   the same time, not in sequence: a fade, then a gap, then a slide reads as a snap. Keep the element mounted
   until its exit ends. End the wait with a timer, not `transitionend`: a hidden tab or an interrupted
   transition never fires the event. Clear the timer on each new input, and read the current state before you
   unmount, so a fast toggle never unmounts an open element.
8. **Make it interruptible.** The last input wins, and the motion turns around from where it is: close a menu
   while it opens, and it closes from its current scale. Prefer a CSS transition to a keyframe animation: a
   transition retargets from its current value, and a keyframe animation starts again from its first frame. In
   JavaScript (the Web Animations API), start a new animation from the current computed value. Never
   `reverse()` an ease-out animation: it plays as a slow ease-in. Keep keyframes for motion that never turns
   around, such as a spinner or the error shake.
9. **Enter without JavaScript.** Use `@starting-style` (the `starting:` variant) for the state before an element
   mounts. Do not keep a "mounted" flag in React state for an enter.
10. **Change state first.** `aria-expanded`, the accessible label, the icon, and focus change on the input, not
    when the motion ends. Never make the user wait for motion: no flag that drops an input while motion runs,
    no disabled trigger, no queued click. An element that exits gets `inert` at once, so keyboard and
    screen-reader users never reach it. A click passes through a closing non-modal layer to the page; a
    native modal `<dialog>` keeps the page inert until its exit ends and `close()` runs.
11. **Respect reduced motion.** Gate each movement with `motion-safe:` or `motion-reduce:transition-none`. In
    JavaScript, check `getPrefersReducedMotion()` and apply the end state at once. A color change may stay.
    An opacity fade may stay too, and so may a delay before it: neither moves anything. Gate `translate`,
    `scale`, `rotate`, size, and blur.
12. **Match the motion to how often the user sees it.**
    - Many times a day, or from a keyboard chord: no motion. The end state shows at once; motion there reads
      as lag. `Command.DialogContent` opens from its keyboard chord with no zoom and no backdrop fade.
    - Tens of times a day, such as a hover: a color or an opacity change, or nothing. A tooltip that opens with
      no delay, as the next one across a toolbar or on a keyboard focus, shows at once.
    - Now and then, such as `Select`, `Dialog`, or a toast: the standard motion of rules 1 to 3.
    - Data the user reads, such as a chart, a table, or a count: motion only for a real change in value. A
      refresh of mounted data plays no motion again; keep the key of a chart or a row stable, because a remount
      plays its enter again. A chart's enter reveal plays once (§ Exceptions).
13. **Measure it.** Prove motion in a real browser, at full speed and interrupted halfway, not by reading the
    classes. See the `motion` skill.

## Animate on the compositor

The browser runs an animation of `transform`, `translate`, `scale`, `rotate`, `opacity`, `filter`, and
`clip-path` on the compositor: it does no layout or paint, and it stays smooth while the main thread is busy.
Each other property costs more on each frame. A color or a `box-shadow` paints again, and a size, a padding, a
margin, an inset, a gap, or a border width lays out the page again.

1. **Animate the compositor properties.** Move with `translate`, grow with `scale`, reveal with `clip-path:
   inset()`, and fade with `opacity`. Prefer a `drop-shadow()` filter to an animated `box-shadow`. Keep an
   animated `blur()` small, such as the 2px of the `IconButton` loading swap: a large blur costs each frame,
   most in Safari.
2. **Name each property you transition.** Never `transition-all`: it also animates each property that a later
   class changes, such as a border width, and lays out on each frame. A layout transition that the design
   needs, such as a disclosure that opens to its height or the `Sidebar` width, disables the lint rule for its
   line and says why. (lint: `mantle/no-layout-transition`; in a consumer app, `ngrok/mantle-no-transition-all`
   and the MCP `check` tool)
3. **Use CSS, then the Web Animations API.** A CSS transition or `@starting-style` comes first. In JavaScript,
   call `element.animate()`. Never write a style in a `requestAnimationFrame` loop to animate it: the loop
   runs on the main thread and stops when the thread is busy. A canvas that draws each frame is the exception.
4. **Animate a property, not a CSS variable or React state.** The compositor cannot run a custom property, and
   a change to one restyles each element that reads it. A render for each frame misses the frame. A gesture
   that follows the pointer writes the property itself, such as `translate`, once for each pointer event.
5. **Pause what the reader cannot see.** A JavaScript loop stops when its element leaves the viewport
   (`IntersectionObserver`) and when the tab hides (`visibilitychange`).
6. **Add `will-change` last.** The browser already promotes an element that animates `transform` or `opacity`.
   Add `will-change` only on the element that moves, and only for a 1px shift at the start or end of its motion
   that you saw, or for frames that a trace shows it drops.

## Keep the layout still

Content moves only when the user moves it. Movement that the user asked for, at the moment they ask, such as an
accordion that opens, is the UI answering. Movement that nothing the user did explains, such as data that
arrives or a label that grows, is a layout shift, and it makes the user click the wrong thing.

1. **Keep the page still on input.** A hover, a press, or a selection changes no size: no weight change, no
   border that appears, no icon that pushes text. A label that changes in place, such as "Copy" to "Copied",
   keeps its width, and a number that updates in place uses `tabular-nums`.
2. **Give content its size before it arrives.** Set an image's `width` and `height` (lint: `mantle/img-dimensions`),
   give an interactive widget an `aspect-ratio`, make a skeleton the size of the content it stands for, and
   reserve the slot of a banner that loads later.
3. **Fix the cause, never hide it.** Never hide, fade, or delay content to mask a shift: a fade on content that
   moves is a slower jump.
4. **Let the page scroll on touch.** A surface that takes a drag sets `touch-action` to the axis it takes, such
   as `touch-action: pan-y` on a horizontal swipe, so a vertical drag still scrolls the page.

## Exceptions

- **A full-page reveal** (the `ThemeSwitcher` circle) runs 400ms on CSS `ease-out`. The covered area grows with
  the square of the radius, so `ease-out-strong` in 300ms changes most of the screen in about 40ms, like a flash.
  The control's own state still changes on the input. Its `easing` disables `mantle/motion-curve` for the line.
- **An error shake** (`animate-shake`) is a keyframe animation, not a transition: it starts and ends at rest, so
  it has no end value to retarget to. It moves 4px and settles in 300ms. The first swing eases out, and the other
  swings ease in and out, like a damped spring. A form control runs it once when it enters the error state. The
  animation starts when the `data-validation-error:` rule starts to match, so it does not run again while the
  error stays, on focus, or on blur. The shake is never the only error signal: the border, `aria-invalid`, and
  the error message stay. A blocked action calls `shakeElement` (`utils/shake.ts`) on an element that
  composes `motion-safe:data-shake:animate-shake`; no component keeps its own shake keyframes.
- **A native `<dialog>`** (`Dialog`, `AlertDialog`, `Sheet`) keeps keyframes (`animate-in`, `animate-out`).
  `data-open` starts the enter, and `data-closing` starts the exit, which plays before `close()`. Not
  `not-data-open:`: an invoker command opens the `<dialog>` before hydration, with no `data-open`, and that
  open must not play the exit.
  A part that times its keyframes with `duration-*` also sets `transition-none`: `duration-*` sets
  `transition-duration`, and the default `transition-property: all` makes WebKit transition the typed
  tw-animate variables. `closeAfterExit` waits for those transitions.
- **A float** (`Popover`, `DropdownMenu`, `Tooltip`, `HoverCard`) fades and scales in from `@starting-style`,
  and out when `data-open` goes away. It stays mounted for the exit. Chromium keeps it in the top layer for the
  exit (`overlay`); Firefox and Safari hide it at once. A `Combobox` or `MultiSelect` popup enters the same way
  and unmounts with no exit. `Select` keeps its `animate-in` keyframes, and reduced motion turns them off.
- **A float scales from its trigger.** `trackFloat` sets its `transform-origin` on the edge that faces the
  anchor, at the point nearest the anchor's center, after each flip and shift. Never set `origin-*` on a float.
  A dialog has no trigger to grow from, so it scales from its center. (lint: `mantle/float-origin`)
- **An edge panel** (`Sheet`, `Sandbar`) slides its full size from the screen edge.
- **A layout transition that the design needs** keeps its lint disable and names its reason there: the
  `Accordion`, `Details`, `AlertCenter`, and `Sidebar` flyout heights, the `Sidebar` width and the rows that
  move on its clock, the `AppLayout` docked panel's `flex-basis`, the `ClampedText` height (`mantle.css`), the
  `Slider` range and thumb that glide to a press on the track, and the `DisclosureNav` panel that follows its
  anchor with `inset`.
- **A chart's enter reveal** runs 600ms on the `ease-out-strong` curve. It answers no input: it plays once, when
  the chart first comes into view. Each bar grows for 300ms, and the bars start one after another in category
  order. The last bar starts at 300ms for any bar count. A line or an area sweeps in from the left, and a scatter
  series fades in. Reduced motion and `animate={false}` show the end state at once.

## Tokens

| Token             | Value                            | Use                            |
| ----------------- | -------------------------------- | ------------------------------ |
| `ease-out-strong` | `cubic-bezier(0.23, 1, 0.32, 1)` | Enter, exit, and shape change. |
| `duration-200`    | 200ms                            | Enter and shape change.        |
| `duration-150`    | 150ms                            | Exit fade.                     |

`@theme inline` emits no CSS variable for `ease-out-strong`. JavaScript that needs the curve keeps a copy of the
value with a comment that names the token.

## Reference implementations

- `Accordion`: a still trigger, and content that eases its height and opacity open.
- `DataTable` expand and collapse: `starting:` for the enter, a FLIP slide of the rows below, and a height
  animation of the table's box with the rows.
- `Sidebar`: a width transition on `ease-out-strong`.
- `CodeBlock` folds (`mantle.css`, `fold-runtime.ts`): the runtime marks only the lines a toggle changed, so a
  block that loads does not animate.
- `AppLayout.Content` and `AppLayout.SidePanel` (`mantle.css`, `app-layout-card`): a card and a panel with the
  same `view-transition-name` morph into each other in 300ms on `ease-out-strong`.
- `Markdown` phrase fade (`markdown/use-reveal.tsx`): a 550ms linear opacity fade for each streamed phrase, to
  match ChatGPT. It answers no input, and it moves nothing.
- `ThemeSwitcher` and every `setTheme` call (`theme/swap-theme.ts`): a view transition that animates
  `clip-path` with the Web Animations API, and a click during it ends the transition and reaches the page.
- `Tooltip`: the first tooltip fades and scales in, and the next one across a toolbar shows at once.
