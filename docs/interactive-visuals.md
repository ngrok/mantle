# Interactive visuals

These rules are for a visual that a reader drives on a docs page or in a blog post, such as a demo of a
hook, an explainer, or a widget with a slider. They come from Sam Rose's guidance on interactive visuals.
[docs/motion.md](./motion.md) holds the rules for each animation inside it.

1. **Put the controls below the visual.** On a phone, a hand that reaches over the visual to a control above
   it covers what the control changes.
2. **Let the reader start each change.** Nothing moves or changes until the reader presses a button or moves a
   slider. A visual that plays on its own, "on rails", runs at the pace of its author, not of its reader. A
   chart's enter reveal is the one exception (docs/motion.md § Exceptions).
3. **Give the visual its size up front.** Set an `aspect-ratio`, so the visual scales with the page and a change
   inside it moves nothing around it.
4. **Let the page scroll.** A visual that takes a drag sets `touch-action` to the axis it takes. Never trap the
   scroll of the page under a finger.
5. **Keep it on the platform.** Use CSS and the Web Animations API. Draw each frame only on a canvas, size the
   canvas to `devicePixelRatio`, and stop the loop when the visual leaves the viewport.
6. **Check it the way readers use it.** Emulate color blindness in Chrome DevTools (Rendering, "Emulate vision
   deficiencies"), read the accessibility tree, and try VoiceOver. Turn on "Paint flashing" and "Layout shift
   regions" to see what an interaction repaints and moves.
7. **Measure frames with a trace, not the FPS meter.** DevTools that are open slow a page that changes the DOM
   often, so their live frame rate is wrong. Record a Performance trace at a fixed CPU throttle and report it
   ([explain the number](./principles/explain-the-number.md)).
