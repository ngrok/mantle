/**
 * Re-exports for the QrCode component.
 *
 * @see https://mantle.ngrok.com/components/data-display/qr-code
 */

import * as QrCodeParts from "./qr-code-parts.js";

/**
 * A QR code. Compose `QrCode.Root` with a `QrCode.Frame` wrapping a
 * `QrCode.Pattern`, and optionally a `QrCode.Overlay` for a centered logo.
 * The dependency-free `uqr` library encodes `value`; mantle owns the render
 * logic (no headless runtime).
 *
 * `Root` and `Overlay` support the `asChild` prop for polymorphic composition.
 * `Frame` and `Pattern` render fixed SVG elements and do not.
 *
 * @useWhen Encode a URL or other text as a QR code that a phone camera can scan, with an optional
 * centered logo.
 *
 * @do Set `ecc="H"` on `QrCode.Root` whenever a `QrCode.Overlay` covers the center.
 * @do Size the code with a class on `QrCode.Frame`, such as `className="size-32"`. The default is
 * `size-48`.
 * @do Pass an `aria-label` on `QrCode.Frame` that says what the code encodes, such as
 * `"QR code for ngrok.com"`.
 * @dont Pass `size`, `level`, `imageSettings`, or `icon` props, as `qrcode.react` or Ant Design
 * `QRCode` do. Size `QrCode.Frame` with a class, set the level with `ecc`, and put the logo in
 * `QrCode.Overlay`.
 * @dont Put a logo in `QrCode.Overlay` and keep the default `ecc="L"`. Level `L` recovers only about
 * 7% of the code, so a covered center can make the code fail to scan. Level `H` recovers about 30%.
 * @dont Change the colors for the dark theme, as `fgColor` and `bgColor` invite. The code stays
 * black on a white tile in every theme: many scanners cannot read an inverted code.
 * @dont Add padding around the code, or set `quietZone={0}`. The light margin is part of the
 * encoded grid: change it with `quietZone`, which defaults to `4`.
 *
 * @see https://mantle.ngrok.com/components/data-display/qr-code
 *
 * @example
 * Composition:
 * ```
 * QrCode.Root
 * ├── QrCode.Frame
 * │   └── QrCode.Pattern
 * └── QrCode.Overlay
 * ```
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
const QrCode = QrCodeParts;

export {
	//,
	QrCode,
};

export type {
	//,
	QrCodeErrorCorrection,
	QrCodeFrameProps,
	QrCodeOverlayProps,
	QrCodePatternProps,
	QrCodeRootProps,
} from "./qr-code.js";
