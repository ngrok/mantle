# Interactive visuals

These rules are for a visual that a reader drives on a docs page or in a blog post, such as a demo of a
hook, an explainer, or a widget with a slider. They come from Sam Rose's guidance on interactive visuals.
[docs/motion.md](./motion.md) holds the rules for each animation inside it, and for a visual that keeps its
size and lets the page scroll (§ Keep the layout still).

1. **Put the controls below the visual.** On a phone, a hand that reaches over the visual to a control above
   it covers what the control changes.
2. **Let the reader start each change.** Nothing moves or changes until the reader presses a button or moves a
   slider. A visual that plays on its own, "on rails", runs at the pace of its author, not of its reader. A
   chart's enter reveal is the one exception (docs/motion.md § Exceptions).
3. **Answer the control in the next frame.** A drag on a slider moves the visual with the pointer, with no
   easing that trails behind it. Motion follows a press, such as a step button, and a second press during the
   motion turns it around (docs/motion.md rule 8).
4. **Draw each frame only on a canvas.** Set its width and height to its CSS size times `devicePixelRatio`,
   listen for a ratio change with ``matchMedia(`(resolution: ${devicePixelRatio}dppx)`)``, and draw again at
   once after each resize: a new width or height clears the canvas. Stop the loop when the visual leaves the
   viewport.
5. **Check it the way readers use it.** Emulate color blindness in Chrome DevTools (Rendering, "Emulate vision
   deficiencies"), read the accessibility tree, and try VoiceOver. Turn on "Paint flashing" and "Layout shift
   regions" to see what an interaction repaints and moves.
6. **Measure frames with a trace, not the FPS meter.** DevTools that are open slow a page that changes the DOM
   often, so their live frame rate is wrong. Record a Performance trace at a fixed CPU throttle and report it
   ([explain the number](./principles/explain-the-number.md)).
