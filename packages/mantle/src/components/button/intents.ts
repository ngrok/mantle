/**
 * The tone axis of the text-labelled button family (`Button` and
 * `SplitButton`): the purpose a button's color communicates to the user.
 *
 * - `"neutral"`: the workhorse tone: routine and secondary actions, and the
 *   default primary action (`appearance="filled" intent="neutral"`)
 * - `"accent"`: deliberate brand emphasis, colored with the accent tokens
 *   (e.g. `bg-filled-accent`, `text-accent-600`); reach for it when an
 *   action should carry the brand color, not as the routine primary
 * - `"danger"`: a destructive or irreversible action
 *
 * There is no `"primary"` or `"secondary"` intent. Bootstrap (`btn-primary`),
 * MUI (`color="primary"`), and shadcn/ui (`variant="default"`) name their
 * strongest color "primary"; mantle does not. Map those names this way:
 *
 * - primary: `appearance="filled" intent="neutral"`, not `"accent"`
 * - secondary: `appearance="outlined" intent="neutral"`
 * - tertiary or text: `appearance="ghost" intent="neutral"`
 * - destructive or error: `intent="danger"`
 *
 * There is no default: `intent` is a required prop on the button family so
 * every call site states the tone it means. `IconButton` takes the narrower
 * `IconButtonIntent`: an icon carries no text to name the action a tone
 * colors, so it draws the neutral tone only.
 *
 * See `decisions/2026-07-13-button-size-and-intent-api.md`.
 *
 * @example
 * ```tsx
 * <Button appearance="filled" intent="neutral">Save</Button>
 * <Button appearance="outlined" intent="neutral">Cancel</Button>
 * <Button appearance="filled" intent="danger">Delete</Button>
 * <Button appearance="filled" intent="accent">Upgrade to Pro</Button>
 * ```
 */
type ButtonIntent = "accent" | "danger" | "neutral";

export type {
	//,
	ButtonIntent,
};
