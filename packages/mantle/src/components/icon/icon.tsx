import type { ReactNode } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { SvgOnly } from "./svg-only.js";
import type { SvgAttributes } from "./types.js";

type IconProps = Omit<SvgAttributes, "children"> & {
	/**
	 * A single SVG icon element, such as `<FireIcon />`, not a component as in
	 * Chakra's `as`. Size it with a `size-*` class on `Icon`: the default
	 * `size-5` wins over the svg's own `size` prop.
	 */
	svg: ReactNode;
} & WithDataSlot;

/**
 * Decorates an svg icon with automatic sizing styles and a `shrink-0` class.
 *
 * The icon is decorative by default: it renders `aria-hidden="true"` unless
 * the props or the svg element carry a name (`aria-label`, `aria-labelledby`,
 * a `<title>` child, or Phosphor's `alt`), a `role`, or an explicit
 * `aria-hidden`. Pass `role="img"` and `aria-label` when the icon is the only
 * thing that conveys its meaning.
 *
 * @useWhen Show an SVG icon, such as a Phosphor icon, beside text or inside a control.
 *
 * @siblings
 * - `IconButton`: the icon is the only content of a button.
 * - `Avatar`: the image represents a person or an account.
 *
 * @do Pass the icon element through `svg`, such as `svg={<FireIcon />}` with `FireIcon` from
 * `@ngrok/mantle-icons/Fire`.
 * @do Size the icon with a Tailwind class on `Icon`, such as `className="size-4"`. The default is
 * `size-5`.
 * @do Pass `role="img"` and `aria-label` when the icon alone carries its meaning. `Icon` is
 * `aria-hidden` by default.
 * @dont Pass a component through `as`, as Chakra `Icon` does, or an icon name as a string child, as
 * MUI `Icon` does with a ligature font. Pass the element to `svg`.
 * @dont Size the icon with a `size` prop on the svg, as Phosphor and lucide teach, or with
 * `fontSize`, as in MUI. The `size-5` class of `Icon` wins over a `size` attribute.
 *
 * @see https://mantle.ngrok.com/components/data-display/icon
 *
 * @example
 * ```tsx
 * import { ShrimpIcon } from "@ngrok/mantle-icons/Shrimp";
 *
 * // Decorative: renders aria-hidden="true".
 * <Icon svg={<ShrimpIcon />} />
 *
 * // Meaningful: the name keeps it exposed.
 * <Icon svg={<ShrimpIcon />} role="img" aria-label="Shrimp" />
 * ```
 */
const Icon = ({ "data-slot": dataSlot, className, style, svg, ref, ...props }: IconProps) => (
	<SvgOnly
		key="icon"
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "icon")}
		className={cx("size-5", className)}
		style={style}
		svg={svg}
		{...props}
	/>
);

export {
	//,
	Icon,
};

export type {
	//,
	IconProps,
};
