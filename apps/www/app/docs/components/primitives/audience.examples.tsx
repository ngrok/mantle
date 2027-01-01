import { Code } from "@ngrok/mantle/code";
import { Audience } from "@ngrok/mantle/audience";
import { Card } from "@ngrok/mantle/card";

import { PreviewCanvas } from "~/components/preview-canvas";

/**
 * The first example on the Audience docs page. The left card renders the two
 * blocks live, so the agent block renders nothing. The right card shows the
 * text the markdown version holds after the remark plugin runs.
 */
export function OverviewExample() {
	return (
		<PreviewCanvas className="grid items-stretch gap-4 sm:grid-cols-2">
			<Card.Root>
				<Card.Header>
					<Card.Title>HTML page</Card.Title>
				</Card.Header>
				<Card.Body>
					<Audience for="humans">
						<p>
							Click <strong>Create account</strong> in the top-right corner of the dashboard.
						</p>
					</Audience>
					<Audience for="agents">
						<p>
							Send a <Code>POST</Code> request to <Code>/v1/accounts</Code> with an email address.
						</p>
					</Audience>
				</Card.Body>
			</Card.Root>
			<Card.Root>
				<Card.Header>
					<Card.Title>Markdown version</Card.Title>
				</Card.Header>
				<Card.Body>
					<p className="font-mono text-sm">
						Send a `POST` request to `/v1/accounts` with an email address.
					</p>
				</Card.Body>
			</Card.Root>
		</PreviewCanvas>
	);
}
