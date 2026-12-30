---
"@ngrok/mantle": minor
---

Add `ClampedText`, a new component at `@ngrok/mantle/clamped-text`. It shows the first few lines of long text, such as a rule expression or a description, with a trigger that opens the rest in place.

- `ClampedText.Root` owns the open state. Pass `open` and `onOpenChange` to control it, or `defaultOpen` to start open. `onOpenChange` fires for the trigger, find in page, and focus. `lines` sets how many lines show while closed (`3` by default), through the `--clamped-text-lines` CSS variable.
- `ClampedText.Text` holds the text. The whole text stays in the DOM, so copy and screen readers reach every line. Closed text carries `hidden="until-found"`, also in the server HTML, so a find-in-page match in a cut line opens the text, also before hydration. Keyboard focus that moves into a cut line opens it in every browser. A long token wraps at any character, so a narrow table cell never scrolls sideways.
- `ClampedText.Trigger` opens and closes the text. It renders only while the text is cut or open, and CSS decides that in the server HTML, so the trigger never appears after hydration. With no children it reads "Show all" and "Show less", and keeps one width when the label swaps. Closing text that starts above the screen closes at once and scrolls the trigger back into view. Pass children and `asChild` for your own label or a mantle `Button`; the child keeps `aria-expanded` and `aria-controls`. Children can be a function of the state, `({ open }) => …`.

The height eases open and closed where the browser supports `calc-size()`, and reduced motion opens it at once. The last line fades while text is cut below it. Each part takes `asChild` and carries a `data-slot`. The root sets `data-open` while open and `data-closing` while it closes, and `data-overflowing` in a browser without scroll-driven animations.

In development only, React logs two warnings. A server with no DOM logs ``Invalid DOM property `HIDDEN` `` once for each process, because React 19.3 renders `hidden` only as a boolean, so the part writes `HIDDEN="until-found"`. A find before hydration makes React report one attribute mismatch. A production build logs neither.

See https://mantle.ngrok.com/components/data-display/clamped-text.
