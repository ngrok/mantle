/** The weights that `@ngrok/mantle-icons` ships, in the order the detail panel shows them. */
export const iconWeights = ["regular", "thin", "light", "bold", "fill", "duotone"] as const;

/** One weight of an icon. */
export type IconWeight = (typeof iconWeights)[number];

/**
 * The module name of an icon weight, such as `ArrowLeftBold`. The regular
 * weight has no suffix.
 *
 * @example
 * iconModule({ name: "ArrowLeft", weight: "bold" }); // "ArrowLeftBold"
 * iconModule({ name: "ArrowLeft", weight: "regular" }); // "ArrowLeft"
 */
export function iconModule({ name, weight }: { name: string; weight: IconWeight }): string {
	return weight === "regular" ? name : `${name}${weight[0]?.toUpperCase()}${weight.slice(1)}`;
}

/**
 * The kebab-case URL slug of an export name, the same as the Phosphor name.
 *
 * @example
 * iconSlug("ArrowLeft"); // "arrow-left"
 * iconSlug("NumberCircleOne"); // "number-circle-one"
 */
export function iconSlug(name: string): string {
	return name
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
		.toLowerCase();
}
