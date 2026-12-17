import { Button } from "@ngrok/mantle/button";
import { OverlayLink } from "@ngrok/mantle/overlay-link";
import { useState } from "react";
import { Link } from "react-router";

import { PreviewCanvas } from "~/components/preview-canvas";

const endpoints = [
	{ id: "ep_2Yf8kQ", url: "https://api.example.com" },
	{ id: "ep_7Lm3Xa", url: "https://staging.example.com" },
];

function EndpointCard({ id, url }: { id: string; url: string }) {
	const [paused, setPaused] = useState(false);
	return (
		<OverlayLink.Root className="flex items-center gap-4 rounded-lg border border-card bg-card p-4 hover:bg-card-hover">
			<OverlayLink.Link asChild aria-label={`Endpoint ${id}`}>
				<Link to={`?endpoint=${id}`} />
			</OverlayLink.Link>
			<div className="min-w-0 flex-1">
				<p className="truncate font-medium text-strong">{url}</p>
				<OverlayLink.Raised className="font-mono text-sm text-muted">{id}</OverlayLink.Raised>
			</div>
			<Button
				type="button"
				appearance="outlined"
				intent="neutral"
				onClick={() => setPaused((value) => !value)}
			>
				{paused ? "Resume" : "Pause"}
			</Button>
		</OverlayLink.Root>
	);
}

/** The first example on the Overlay Link docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas>
			<div className="flex w-full max-w-md flex-col gap-3">
				{endpoints.map((endpoint) => (
					<EndpointCard key={endpoint.id} {...endpoint} />
				))}
			</div>
		</PreviewCanvas>
	);
}

/** The "Polymorphism" example on the Overlay Link docs page. */
export function PolymorphismExample() {
	return (
		<PreviewCanvas>
			<OverlayLink.Root asChild>
				<article className="w-full max-w-md rounded-lg border border-card bg-card p-4 hover:bg-card-hover">
					<OverlayLink.Link
						href="https://ngrok.com/docs/universal-gateway/endpoints/"
						target="_blank"
						rel="noreferrer"
						aria-label="Endpoints guide"
					/>
					<p className="font-medium text-strong">Endpoints guide</p>
					<p className="text-sm text-muted">How ngrok routes traffic to your upstream services.</p>
				</article>
			</OverlayLink.Root>
		</PreviewCanvas>
	);
}
