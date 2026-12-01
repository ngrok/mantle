import type { ComponentProps, ReactNode } from "react";

/**
 * The weights of a Phosphor icon. Each weight is its own component, such as
 * `CheckIcon` and `CheckBoldIcon`, so a bundle holds only the weights it renders.
 */
type IconWeight = "regular" | "thin" | "light" | "bold" | "fill" | "duotone";

/**
 * The props of an icon: each `<svg>` attribute, plus the Phosphor props that
 * `@phosphor-icons/react` takes, except `weight`.
 */
type IconProps = Omit<ComponentProps<"svg">, "color"> & {
	/** A name for the icon, rendered as a `<title>` child. */
	alt?: string;
	/**
	 * The fill color.
	 * @default "currentColor"
	 */
	color?: string;
	/**
	 * The width and height.
	 * @default "1em"
	 */
	size?: number | string;
	/** Flips the icon horizontally, such as for a right-to-left layout. */
	mirrored?: boolean;
};

/** An icon component, such as `CheckIcon`. Use it to type a prop that takes an icon. */
type Icon = (props: IconProps) => ReactNode;

/**
 * Makes an icon component that renders its paths in a 256 × 256 `<svg>`. The
 * component has no hooks, no context, and no `"use client"`, so it renders the
 * same in a React Server Component, on the server, and in the browser.
 *
 * @example
 * ```tsx
 * const DiamondIcon = createIcon(<path d="M128,16,240,128,128,240,16,128Z" />);
 *
 * <DiamondIcon className="size-4" alt="Diamond" />;
 * ```
 */
function createIcon(paths: ReactNode): Icon {
	return ({ alt, color = "currentColor", size = "1em", mirrored, children, ...props }) => (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width={size}
			height={size}
			fill={color}
			viewBox="0 0 256 256"
			transform={mirrored ? "scale(-1, 1)" : undefined}
			{...props}
		>
			{Boolean(alt) && <title>{alt}</title>}
			{children}
			{paths}
		</svg>
	);
}

export {
	//,
	createIcon,
};

export type {
	//,
	Icon,
	IconProps,
	IconWeight,
};
