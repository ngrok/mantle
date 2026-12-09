/**
 * Re-exports for the Avatar component.
 *
 * @see https://mantle.ngrok.com/components/data-display/avatar
 */

import * as AvatarParts from "./avatar-parts.js";

/**
 * A small image representing a person or an account, with a text or icon
 * fallback for when there is no picture, or before one loads.
 *
 * `appearance` carries the meaning: `"circle"` for a person, `"square"` (a
 * rounded square) for an account, workspace, team, or organization. A row that
 * shows both (an account switcher with the signed-in user's photo beside it)
 * stays readable without labels because the shapes differ.
 *
 * `colorSeed` gives a subject a stable color derived from its id, so the same
 * account is the same color on every device with nothing stored. Omit it for a
 * neutral surface.
 *
 * The picture is a plain `<img>` layered over the fallback, so the server
 * renders it and a cached image is on screen in the first frame. There is no
 * loading state to handle: the fallback is behind, and shows until the
 * image paints.
 *
 * For a person's name and title beside their avatar, compose it with
 * [MediaObject](https://mantle.ngrok.com/components/structure/media-object).
 * For the leading visual of a sidebar switcher row, put it inside
 * [Sidebar.SwitcherTrigger](https://mantle.ngrok.com/components/navigation/sidebar#sidebarswitchertrigger).
 *
 * @useWhen Show a small picture of a person or an account, with initials or an icon when there is
 * no picture.
 *
 * @siblings
 * - `MediaObject`: the picture sits beside a title and a description.
 * - `Icon`: the image is a generic symbol, not a person or an account.
 *
 * @do Set `appearance="square"` for an account, a workspace, a team, or an organization. Keep the
 * default `"circle"` for a person.
 * @do Render `Avatar.Image` and `Avatar.Fallback` together. The fallback shows until the image
 * paints, and stays when the image fails to load.
 * @do Pass `alt=""` on `Avatar.Image` when text beside the avatar names the subject.
 * @dont Pass a `size` prop, as in Chakra or Ant Design. Set the size and the text size on
 * `Avatar.Root` with Tailwind classes, such as `className="size-10 text-sm"`.
 * @dont Compute initials yourself, or pass `name` to the root, as in the Chakra v2 `Avatar`. Pass `name` to
 * `Avatar.Fallback`: it renders at most two initials and hides them from screen readers.
 * @dont Seed `colorSeed` with a display name. Pass a stable id, such as `acc_123`: a rename would
 * change the color.
 * @dont Track the load state, as with `onLoadingStatusChange` or `delayMs` in Radix. The image is a
 * plain `<img>` over the fallback. By default, it unmounts when it fails to load, unless `onError`
 * calls `preventDefault()`.
 *
 * @see https://mantle.ngrok.com/components/data-display/avatar
 *
 * @example
 * Composition:
 * ```
 * Avatar.Root
 * ├── Avatar.Image
 * └── Avatar.Fallback
 * ```
 *
 * @example
 * ```tsx
 * <Avatar.Root appearance="square" colorSeed="acc_123">
 *   <Avatar.Image src="https://example.com/acme.png" alt="" />
 *   <Avatar.Fallback name="Acme Corp" />
 * </Avatar.Root>
 * ```
 */
const Avatar = AvatarParts;

export {
	//,
	Avatar,
};

export type {
	//,
	AvatarAppearance,
	AvatarFallbackProps,
	AvatarImageProps,
	AvatarRootProps,
} from "./avatar.js";
