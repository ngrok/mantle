/** One color as sRGB channels from 0 to 255 and an alpha from 0 to 1, read through a canvas. Browser tests only. */
export function readColor(css: string): [number, number, number, number] {
	const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	if (context == null) {
		throw new Error("Expected a 2D canvas context");
	}
	context.fillStyle = css;
	context.fillRect(0, 0, 1, 1);
	const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
	return [red, green, blue, alpha / 255];
}

/** The WCAG 2 relative luminance of an opaque color, as sRGB channels from 0 to 255. */
const luminance = (color: number[]) =>
	color
		.slice(0, 3)
		.map((channel) => channel / 255)
		.map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
		.reduce((sum, channel, index) => sum + channel * ([0.2126, 0.7152, 0.0722][index] ?? 0), 0);

/** The WCAG 2 contrast ratio of two opaque colors, as sRGB channels from 0 to 255. */
export function contrast(first: number[], second: number[]): number {
	const [light, dark] = [luminance(first), luminance(second)].toSorted((a, b) => b - a);
	return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}
