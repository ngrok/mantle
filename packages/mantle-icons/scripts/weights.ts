/** The weights of a Phosphor icon. Regular is the default, so its modules sit at the package root. */
const WEIGHTS = ["regular", "thin", "light", "bold", "fill", "duotone"] as const;

type Weight = (typeof WEIGHTS)[number];

export {
	//,
	WEIGHTS,
};

export type {
	//,
	Weight,
};
