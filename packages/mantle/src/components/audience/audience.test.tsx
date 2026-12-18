import { renderToString } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Audience } from "./audience.js";

describe("Audience", () => {
	test("renders the human block as is, with no wrapper, and the agent block as nothing", () => {
		// Why renderToString: the contract is the server HTML a person and a crawler receive.
		const html = renderToString(
			<>
				<Audience for="humans">
					<p>Click Create account.</p>
				</Audience>
				<Audience for="agents">
					<p>Send a POST request to /v1/accounts.</p>
				</Audience>
			</>,
		);
		expect(html).toBe("<p>Click Create account.</p>");
	});
});
