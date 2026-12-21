import { encodeQrCode } from "./qr-code-geometry.js";

/**
 * The QR encoder for the server and for every environment without the
 * `browser` condition. `package.json#imports` maps `#qr-code-encoder` here, so
 * `QrCode.Root` encodes during the server render and the HTML holds the
 * finished SVG.
 */
const encodeQrCodeSync: typeof encodeQrCode | undefined = encodeQrCode;

export {
	//,
	encodeQrCodeSync,
};
