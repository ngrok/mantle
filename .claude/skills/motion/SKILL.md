---
name: motion
description: "Design, review, and verify an animation or transition in mantle so it feels immediate, stays still where it should, turns around when interrupted, and respects reduced motion. Use WHENEVER you add or change a transition, an animation, a `starting:` or `data-state` motion class, an enter or exit, a height or slide, or the Web Animations API. Also use when motion feels janky, slow, or jarring, when it jumps, restarts, or ignores a click halfway, when it drops frames, when there is too much of it, or when content jumps as a page loads or a value changes. Skip it for a color-only hover change."
---

# Motion

[docs/motion.md](../../../docs/motion.md) holds the rules and the tokens. This file is how to apply them and how
to prove the result. Cite a rule by its number; never invent a curve or a duration that the tokens do not hold.

## Before you write the motion

Answer each question. Each answer maps to a rule in docs/motion.md.

1. What change does the motion explain, and how often does the user see it (rule 12)? If nothing, or many times
   a day, add no motion.
2. What must stay still? Name the trigger, the header, and the control, and make sure no state changes their size
   or padding.
3. Can the box animate its own size? If not (`<tr>`, `display: contents`), slide the neighbors with FLIP.
4. What is the exit? Write it as the mirror of the enter, with its parts at the same time.
5. What happens on a second input during the motion? It must turn around from the current value, at once.
6. What does a reduced-motion user see? The end state, at once.
7. Which properties move? Only `transform`, `translate`, `scale`, `rotate`, `opacity`, `filter`, and `clip-path`
   run on the compositor. A layout property needs a reason in a lint disable.

## Review motion that exists

Pick the question that matches the request, and answer only that one. For a whole-app pass, go in this order:
there is no point in fixing motion that you will remove.

- **Too much moves.** Put each animation through rule 12. Remove motion on a keyboard chord, on an action the
  user repeats many times a day, and on data that refreshes. Reduce a hover to a color or an opacity change.
  Before you remove one, also remove its start state (a persistent `opacity-0` that only the animation clears leaves the element invisible), its
  wait (a timer or an `onTransitionEnd`), and any focus move that waited for it.
- **It jumps, restarts, or ignores a click.** Interrupt it at about 30% and 70% of its duration: close it while
  it opens, open it while it closes, toggle it five times in a second, press Escape halfway, and click the page
  behind it while it closes. It ends in the state of the last input, and the click reaches the page (a native
  modal `<dialog>` holds the page until its exit ends).

  | What you see                       | Cause                                      | Fix (rule)                                 |
  | ---------------------------------- | ------------------------------------------ | ------------------------------------------ |
  | It jumps to open, then closes      | A keyframe animation starts again          | A transition between two states (8)        |
  | It restarts on each click          | A changing `key` remounts it               | Keep it mounted and change its state (8)   |
  | A click does nothing until the end | A flag or a disabled trigger               | Delete the guard (10)                      |
  | It unmounts while open             | An old exit timer fires                    | Clear the timer on each input (7)          |
  | The page stays blocked after close | A closing non-modal layer takes the clicks | `inert` as soon as it starts to close (10) |

- **It drops frames.** Look for the causes in this order: a layout or paint property, motion that plays while
  the page navigates or loads, a React render for each frame, a CSS variable that many elements read, and a
  large animated blur. Add `will-change` only after all of these. Confirm with a Performance trace at 4x CPU
  throttle, not by feel.
- **Content jumps.** Load the page with the network at Slow 4G and the cache off, at 390px and 1440px wide.
  Record each shift with a `layout-shift` `PerformanceObserver` (its `sources` name what moved), and watch a
  recording too: the observer misses transforms and content off screen. Then click through the flow: submit a
  form with errors, press each button whose label changes, and let each count update. Fix the cause
  (docs/motion.md § Keep the layout still).

## Patterns

- **Enter:** `starting:opacity-0 starting:-translate-y-1 motion-safe:transition-[opacity,translate]
  motion-safe:duration-200 motion-safe:ease-out-strong`.
- **Exit with a CSS state:** keep the element mounted, set a `data-closing` attribute and `inert`, and fade with
  `data-closing:opacity-0 motion-safe:data-closing:duration-150`. Unmount on a timer.
- **Height:** `h-0 overflow-hidden opacity-0 [interpolate-size:allow-keywords] transition-[height,opacity]
  data-state-open:h-auto data-state-open:opacity-100` on an unpadded viewport. Padding goes on a child, or the
  box cannot reach zero height.
- **FLIP slide:** record `offsetTop` for each sibling, commit, then in a layout effect call
  `row.animate([{ translate: \`0 ${old - new}px\` }, { translate: "0 0" }], { duration: 200, easing })`.
  Animate the container's `height`from its old value to its new one in the same frame. Derive the end height
  and the rows' targets from the same numbers (each row's unrounded height plus its`border-spacing`), so the
  box edge and the last row move together. Never hide the exiting content to measure it: `display: none` ends
  its fade.
- **Retarget in JavaScript:** read `getComputedStyle(el).translate`, cancel the running animations, and animate
  from that value.

## Prove it

Classes prove nothing: unit tests run without Tailwind, and class assertions are banned. Sample the computed
style in Chromium with Playwright against `pnpm exec react-router dev` in `apps/www`, and report the numbers:

```js
const samples = await page.evaluate(async () => {
	const el = document.querySelector("[data-slot~='accordion-content']");
	document.querySelector("[data-slot~='accordion-trigger']").click();
	const out = [];
	for (let i = 0; i < 6; i++) {
		await new Promise((r) => setTimeout(r, 40));
		out.push([el.getBoundingClientRect().height, getComputedStyle(el).opacity]);
	}
	return out;
});
```

Check each of these:

- The curve is `cubic-bezier(0.23, 1, 0.32, 1)` (read `transitionTimingFunction`).
- The values move in one direction and settle; there is no jump when React commits.
- Each element that must stay still keeps its box in every sample.
- A second input mid-motion moves the values back without a jump: no frame changes far more than the frames
  around it.
- With `reducedMotion: "reduce"` on the page, no `translate`, `scale`, `rotate`, size, or blur transition runs, and the
  end state shows at once. A fade may still run (rule 11).
- Measure positions relative to the element's own container: scroll anchoring moves an element that is far
  outside the viewport.
- For an exit, sample the space between the last visible child and the container's bottom edge, and the top of
  the content after the container. The space stays the same in each frame, and the content after moves with
  the exit, not in one jump when it commits. A fade that hides content before its box shrinks reads as an empty
  flash.

In a browser test, `element.getAnimations()` shows whether motion runs: the `Tooltip` test asserts that the next
tooltip across a toolbar runs none. In unit tests, assert the behavior around the motion: the state attribute,
`inert`, the accessible name, the delayed unmount (with `waitFor` or fake timers), and the immediate path under
`mockMatchMedia` for reduced motion.

If you cannot judge the feel from the samples, say so and name the check: the DevTools Animations panel at 10%
speed, or a real phone for a drag.
