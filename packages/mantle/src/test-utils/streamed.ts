import type { ReactNode } from "react";

/**
 * `node` in a lazy node with a resolved row, as React Flight sends a child that a server
 * component streamed in its own row.
 */
export const streamed = (node: ReactNode): ReactNode => {
	const lazy = {
		$$typeof: Symbol.for("react.lazy"),
		_payload: Object.assign(Promise.resolve(node), { status: "fulfilled", value: node }),
		_init: () => node,
	};
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: a lazy node is a React child that the public types do not name.
	return lazy as unknown as ReactNode;
};
