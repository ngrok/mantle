import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { QrCodeOverlayProps } from "./qr-code.js";

/**
 * An overlay centered on top of the QR code, typically holding a brand logo
 * (e.g. `NgrokLettermarkIcon`). Renders a white, rounded "punch-out" so the
 * logo stays legible over the modules beneath it. Because the overlay hides the
 * center modules, use a higher `ecc` (e.g. `"H"`) on the `Root`.
 *
 * @see https://mantle.ngrok.com/components/data-display/qr-code
 *
 * @example
 * ```tsx
 * <QrCode.Root value="https://ngrok.com" ecc="H">
 *   <QrCode.Frame>
 *     <QrCode.Pattern />
 *   </QrCode.Frame>
 *   <QrCode.Overlay>
 *     <NgrokLettermarkIcon className="size-7" />
 *   </QrCode.Overlay>
 * </QrCode.Root>
 * ```
 */
const Overlay = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: QrCodeOverlayProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			ref={ref}
			{...props}
			data-slot={joinDataSlot(dataSlot, "qr-code-overlay")}
			className={cx(
				"absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md bg-static-white text-static-black p-1.5",
				className,
			)}
		/>
	);
};

export {
	//,
	Overlay,
};
