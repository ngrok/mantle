import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { AvatarAppearance, AvatarFallbackProps, AvatarRootProps } from "./avatar.js";

/**
 * The border radius each {@link AvatarAppearance} paints. A complete `Record`
 * (not cva) so adding an appearance without its classes is a compile error.
 */
const appearanceClassName: Record<AvatarAppearance, string> = {
	circle: "rounded-full",
	square: "rounded-md",
};

/**
 * The swatch palette a `colorSeed` selects from. Every entry is a Tailwind
 * background color. Keep the hue order stable: {@link swatchClassName} indexes
 * into this tuple by seed hash, so reordering it changes the color of every
 * account already on screen.
 */
const swatchClassNames = [
	"bg-emerald-500",
	"bg-gray-500",
	"bg-red-500",
	"bg-violet-500",
	"bg-cyan-500",
	"bg-rose-500",
	"bg-purple-500",
	"bg-fuchsia-500",
	"bg-green-500",
	"bg-orange-500",
	"bg-indigo-500",
	"bg-teal-500",
	"bg-yellow-500",
	"bg-sky-500",
	"bg-pink-500",
	"bg-blue-500",
	"bg-amber-500",
] as const;

/**
 * djb2 is a stable, fast string hashing function. It is what makes a seed's
 * swatch reproducible across renders, sessions, devices, and the server: an
 * account keeps its color everywhere, with nothing stored.
 */
function djb2Hash(value: string): number {
	let hash = 5381;
	for (let index = 0; index < value.length; index += 1) {
		hash = (hash * 33) ^ value.charCodeAt(index);
	}
	// Convert to unsigned 32-bit so the modulo below stays positive.
	return hash >>> 0;
}

/**
 * The swatch class a seed maps to. The same seed always yields the same
 * swatch.
 *
 * @example
 * ```ts
 * swatchClassName("acc_123"); // e.g. "bg-violet-500"
 * ```
 */
function swatchClassName(seed: string): string {
	const index = djb2Hash(seed) % swatchClassNames.length;
	// `swatchClassNames` is a non-empty `as const` tuple; the fallback satisfies
	// the strict-mode index-access type without a non-null assertion.
	return swatchClassNames[index] ?? "bg-neutral-500";
}

/**
 * At most two uppercase initials for a name: punctuation is stripped, the first
 * code point of each of the first two words is kept (so an emoji-leading name is
 * not split mid-surrogate), casing is locale-invariant so SSR and client agree,
 * and a name with no usable characters renders `"?"`.
 *
 * @example
 * ```ts
 * initialsFromName("Acme Corp"); // "AC"
 * initialsFromName("jane"); // "J"
 * initialsFromName("山田 太郎"); // "山太"
 * initialsFromName("straße hof"); // "SH", not "SSH"
 * initialsFromName("…"); // "?"
 * ```
 */
function initialsFromName(name: string): string {
	const initials = name
		// `\p{P}` reaches the punctuation an ASCII class cannot (ellipses,
		// guillemets, em dashes) while leaving `\p{S}` symbols alone so an
		// emoji-leading name still resolves to the emoji rather than to `"?"`. The
		// ASCII tail covers the symbols that read as punctuation in a name.
		.replace(/[\p{P}`~!@#$%^&*+|=<>]/gu, "")
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map(
			(part) =>
				// Uppercase the word BEFORE taking its first code point, not the joined
				// result: "ß".toUpperCase() is "SS" and "ﬄ" is "FFL", so uppercasing
				// afterwards would blow past two characters. Locale-invariant on purpose:
				// toLocaleUpperCase() follows the *host* locale, so an SSR server and a
				// Turkish-locale client would disagree (i → İ) and mismatch on hydration.
				// `Array.from` iterates code points, so an astral character or emoji
				// survives instead of being cut in half.
				Array.from(part.toUpperCase())[0] ?? "",
		)
		.join("");
	return initials || "?";
}

/**
 * A small image representing a person or an account, with a text or icon
 * fallback for when there is no picture, or before one loads.
 *
 * The root sizes and shapes the avatar and paints the surface behind it. It is
 * `size-7` and `shrink-0` by default: an avatar is a fixed-size visual, and the
 * flex rows it usually sits in (a switcher row, a table cell, a comment header)
 * must not be able to squeeze it. Override the size with `className`, which
 * merges last and wins.
 *
 * It renders a `<span>`, not a `<div>`, so it stays valid inside the `<button>`
 * of a switcher row.
 *
 * @see https://mantle.ngrok.com/components/data-display/avatar#avatarroot
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value      | Description                                             |
 * | -------------- | ---------- | ------------------------------------------------------- |
 * | `data-slot`    | `"avatar"` | Styling and test-targeting hook, with any forwarded chain ahead of it. |
 *
 * @example
 * ```tsx
 * <Avatar.Root appearance="square" colorSeed="acc_123">
 *   <Avatar.Image src="https://example.com/acme.png" alt="" />
 *   <Avatar.Fallback name="Acme Corp" />
 * </Avatar.Root>
 * ```
 */
const Root = ({
	appearance = "circle",
	asChild,
	className,
	colorSeed,
	"data-slot": dataSlot,
	...props
}: AvatarRootProps) => {
	const Comp = asChild ? Slot : "span";

	return (
		<Comp
			className={cx(
				// Why `relative`: `Avatar.Image` positions itself against
				// this box so it covers the fallback rather than displacing it.
				"text-body bg-neutral-500/15 relative flex size-7 shrink-0 items-center justify-center overflow-hidden text-xs font-medium select-none",
				appearanceClassName[appearance],
				// A seeded swatch is a colored surface, so its content switches to the
				// static white that stays legible on every hue in both themes.
				colorSeed != null && ["text-static-white", swatchClassName(colorSeed)],
				className,
			)}
			data-slot={joinDataSlot(dataSlot, "avatar")}
			{...props}
		/>
	);
};

/**
 * What the avatar shows when there is no picture: initials, an icon, a
 * monogram. It always renders, sitting *behind* `Avatar.Image`: that is what
 * makes a loading image show initials instead of an empty box, with no loading
 * state for anyone to handle. A loaded image covers it, so give a transparent
 * PNG its own backdrop if you would rather not see initials through it.
 *
 * Pass `name` to render the subject's initials, or `children` for anything else.
 * A fallback is decorative when adjacent text already names the subject, so
 * unless the avatar is the only label, give an icon child `aria-hidden`.
 *
 * @see https://mantle.ngrok.com/components/data-display/avatar#avatarfallback
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value               | Description                                             |
 * | -------------- | ------------------- | ------------------------------------------------------- |
 * | `data-slot`    | `"avatar-fallback"` | Styling and test-targeting hook, with any forwarded chain ahead of it. |
 *
 * @example
 * ```tsx
 * <Avatar.Root appearance="square" colorSeed="acc_123">
 *   <Avatar.Image src="https://example.com/acme.png" alt="" />
 *   <Avatar.Fallback name="Acme Corp" />
 * </Avatar.Root>
 * ```
 */
const Fallback = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	name,
	...props
}: AvatarFallbackProps) => {
	const Comp = asChild ? Slot : "span";

	return (
		<Comp
			// Derived initials are a visual shorthand for a name the page already
			// carries (the row, cell, or card next to the avatar), so announcing them
			// would read it twice ("A C Acme Corp"). They are decorative by default;
			// `children` are not, and an explicit `aria-hidden` overrides either way.
			aria-hidden={name == null ? undefined : true}
			className={cx("flex size-full items-center justify-center", className)}
			data-slot={joinDataSlot(dataSlot, "avatar-fallback")}
			{...props}
		>
			{/*
			 * Keyed on `name`, not on `children ?? initialsFromName(…)`: a conditional
			 * child that resolves to `null` is still the caller saying "render nothing
			 * here", and coalescing would answer `{isAdmin && <ShieldIcon />}` with a
			 * bare `"?"` for everyone else. `name` wins only when it was actually
			 * passed, which the type already makes exclusive with `children`.
			 */}
			{name == null ? children : initialsFromName(name)}
		</Comp>
	);
};

export {
	//,
	Root,
	Fallback,
};
