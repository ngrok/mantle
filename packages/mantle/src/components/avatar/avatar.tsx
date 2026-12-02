"use client";

import type { ComponentProps, ReactEventHandler, ReactNode } from "react";
import { useState } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * The shape an `Avatar.Root` renders as. Circles read as people, rounded
 * squares as the things people belong to: accounts, workspaces, teams,
 * organizations. Keeping the two shapes visually distinct is the point: a
 * switcher row showing both at once stays legible without labels.
 *
 * @see https://mantle.ngrok.com/components/data-display/avatar
 *
 * @example
 * ```tsx
 * <Avatar.Root appearance="square" colorSeed="acc_123">
 *   <Avatar.Fallback name="Acme Corp" />
 * </Avatar.Root>
 * ```
 */
type AvatarAppearance = "circle" | "square";

/**
 * The props for `Avatar.Root`. A `<span>`'s props (so `className`, `style`,
 * `ref`, `asChild`, and any `data-*` or `aria-*` reach the rendered element),
 * plus the shape and swatch this root owns.
 */
type AvatarRootProps = ComponentProps<"span"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * The shape to render. `"circle"` for a person, `"square"` for a rounded
		 * square representing an account, workspace, or team.
		 *
		 * @default "circle"
		 */
		appearance?: AvatarAppearance;
		/**
		 * A stable identifier (an account id, a user id) that deterministically
		 * selects a background swatch, so the same subject always gets the same
		 * color with nothing persisted. Omit it for a neutral surface, or set your
		 * own `bg-*` class through `className` to opt out entirely.
		 *
		 * Seed it with an **id, not a display name**: names get edited, and a
		 * rename would silently recolor the avatar.
		 */
		colorSeed?: string;
	};

/**
 * The props for `Avatar.Image`. An `<img>`'s props (so `srcSet`, `sizes`,
 * `loading`, `referrerPolicy`, `crossOrigin`, `className`, `style`, `ref`,
 * `asChild`, and any `data-*` reach the element), with `alt` promoted to
 * required.
 */
type AvatarImageProps = Omit<ComponentProps<"img">, "alt" | "onError"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * The image's alternative text. **Required**, deliberately stricter than the
		 * `<img>` element: an avatar is the one image a developer reliably forgets,
		 * and an `<img>` with no `alt` announces its URL.
		 *
		 * Pass `alt=""` when adjacent text already names the subject. That is the
		 * common case, and the reason this is not just "always pass the name". Pass the name
		 * when the avatar stands alone, and name `Avatar.Root` as well (`role="img"`
		 * + `aria-label`) so the label survives the states where the image is gone.
		 */
		alt: string;
		/**
		 * Called when the image fails to load, **before** it unmounts itself.
		 * `preventDefault()` keeps it mounted, for a consumer who would rather retry
		 * a URL than fall back.
		 *
		 * Typed against `HTMLElement` rather than `HTMLImageElement`, because
		 * `asChild` means the element that failed may be a consumer's own.
		 */
		onError?: ReactEventHandler<HTMLElement>;
	};

/**
 * The avatar's picture, layered over `Avatar.Fallback` so the fallback shows
 * through until the image paints. It is a plain `<img>` in the markup, which is
 * the whole point: the server renders it, the browser starts fetching while it
 * parses the HTML, and a cached image is *there* on the first frame: no
 * hydration, no swap, no flash of initials.
 *
 * A failed load unmounts the image and leaves the fallback showing. That covers
 * every failure the client can observe; one it cannot is a load that fails
 * *before* hydration, where the error event has already come and gone. There the
 * browser's own rendering stands, which for `alt=""` is nothing at all (the
 * fallback shows through), and is one more reason to prefer `alt=""`
 * whenever adjacent text names the subject.
 *
 * `onError` runs first and can `preventDefault()` to keep the image mounted, for
 * a consumer who would rather retry a URL than fall back. Changing `src` is
 * always a fresh attempt: only the exact URL that failed stays unmounted.
 *
 * @see https://mantle.ngrok.com/components/data-display/avatar#avatarimage
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value            | Description                                             |
 * | -------------- | ---------------- | ------------------------------------------------------- |
 * | `data-slot`    | `"avatar-image"` | Styling and test-targeting hook, with any forwarded chain ahead of it. |
 *
 * @example
 * ```tsx
 * <Avatar.Root appearance="square" colorSeed="acc_123">
 *   <Avatar.Image src="https://example.com/acme.png" alt="" />
 *   <Avatar.Fallback name="Acme Corp" />
 * </Avatar.Root>
 * ```
 */
const Image = ({
	asChild,
	className,
	"data-slot": dataSlot,
	onError,
	src,
	...props
}: AvatarImageProps) => {
	// The failed URL, not a boolean: a new `src` is a new attempt, so this needs no
	// reset when the prop changes and cannot strand an avatar that got a good URL
	// after a bad one.
	const [failedSrc, setFailedSrc] = useState<string>();
	const Comp = asChild ? Slot : "img";

	if (src == null || src === "" || src === failedSrc) {
		return null;
	}

	return (
		<Comp
			className={cx("absolute inset-0 size-full object-cover", className)}
			data-slot={joinDataSlot(dataSlot, "avatar-image")}
			onError={(event) => {
				onError?.(event);
				if (!event.defaultPrevented) {
					setFailedSrc(src);
				}
			}}
			src={src}
			{...props}
		/>
	);
};

/**
 * The props for `Avatar.Fallback`. A `<span>`'s props, with the content stated
 * exactly one way: either `children` you render yourself, or a `name` this part
 * derives initials from. Passing both would leave the winner to precedence, so
 * the type forbids it. `asChild`, which needs a real element to clone, belongs
 * to the `children` side only.
 */
type AvatarFallbackProps = Omit<ComponentProps<"span">, "children"> &
	WithDataSlot &
	(
		| {
				/**
				 * Render this element instead of the fallback's own `<span>`. Only
				 * available beside `children`: there has to be an element to clone.
				 */
				asChild?: boolean;
				/**
				 * What to show when there is no image: initials, an icon, anything.
				 * When the content is only the subject's initials, use `name` instead.
				 */
				children: ReactNode;
				name?: never;
		  }
		| {
				asChild?: never;
				children?: never;
				/**
				 * The subject's display name, rendered as at most two uppercase
				 * initials: `"Acme Corp"` becomes `"AC"`, and a name with no usable
				 * characters becomes `"?"`. Deriving it here keeps one implementation
				 * of a surprisingly fiddly rule (punctuation, code points, and casing
				 * that has to match between server and client).
				 *
				 * Initials derived this way are `aria-hidden`: they abbreviate a name
				 * the page already carries in text beside the avatar. When the avatar
				 * is the only thing naming its subject, name it (`role="img"` plus
				 * `aria-label` on `Avatar.Root`) rather than announcing `"AC"`.
				 */
				name: string;
		  }
	);

export {
	//,
	Image,
};

export type {
	//,
	AvatarAppearance,
	AvatarFallbackProps,
	AvatarImageProps,
	AvatarRootProps,
};
