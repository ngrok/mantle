import { Button } from "@ngrok/mantle/button";
import { ClampedText } from "@ngrok/mantle/clamped-text";
import { Table } from "@ngrok/mantle/table";

import { PreviewCanvas } from "~/components/preview-canvas";

const expression =
	"req.url.path.startsWith('/api/v2') && req.method in ['POST', 'PUT', 'PATCH'] && !(conn.client_ip in ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']) && req.headers['x-ngrok-tenant'].exists(tenant, tenant in vars.allowed_tenants) && size(req.body) < 1048576";

/** The first example on the Clamped Text docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas>
			<div className="w-96 max-w-full">
				<ClampedText.Root lines={3}>
					<ClampedText.Text asChild>
						<code translate="no" className="font-mono text-sm">
							{expression}
						</code>
					</ClampedText.Text>
					<ClampedText.Trigger />
				</ClampedText.Root>
			</div>
		</PreviewCanvas>
	);
}

/** The "Lines" example on the Clamped Text docs page. */
export function LinesExample() {
	return (
		<PreviewCanvas>
			<div className="w-96 max-w-full">
				<ClampedText.Root lines={2}>
					<ClampedText.Text asChild>
						<p className="text-sm">
							This endpoint forwards traffic to the staging cluster in us-east-1. It terminates TLS
							at the edge, adds the tenant header from the JWT, and rejects requests from outside
							the allowlist. Ask the platform team before you change the upstream URL, because two
							other services read it.
						</p>
					</ClampedText.Text>
					<ClampedText.Trigger />
				</ClampedText.Root>
			</div>
		</PreviewCanvas>
	);
}

/** The "Custom trigger" example on the Clamped Text docs page. */
export function CustomTriggerExample() {
	return (
		<PreviewCanvas>
			<div className="w-96 max-w-full">
				<ClampedText.Root lines={3}>
					<ClampedText.Text asChild>
						<code translate="no" className="font-mono text-sm">
							{expression}
						</code>
					</ClampedText.Text>
					<ClampedText.Trigger asChild>
						<Button type="button" appearance="link" intent="neutral" className="group/trigger">
							<span className="inline-grid">
								<span className="[grid-area:1/1] group-aria-expanded/trigger:invisible">
									Show the whole rule
								</span>
								<span className="[grid-area:1/1] not-group-aria-expanded/trigger:invisible">
									Hide the rule
								</span>
							</span>
						</Button>
					</ClampedText.Trigger>
				</ClampedText.Root>
			</div>
		</PreviewCanvas>
	);
}

const rules = [
	{ name: "Allow API writes", expression },
	{ name: "Block bots", expression: "req.user_agent.matches('(?i)bot|crawler')" },
	{
		name: "Rate limit by tenant",
		expression:
			"req.headers['x-ngrok-tenant'].exists(tenant, tenant in vars.metered_tenants) && !(req.url.path in ['/healthz', '/readyz', '/metrics']) && conn.geo.country_code in ['US', 'CA', 'MX']",
	},
];

/** The "In a table" example on the Clamped Text docs page. */
export function InATableExample() {
	return (
		<PreviewCanvas>
			<Table.Root>
				<Table.Element>
					<Table.Head>
						<Table.Row>
							<Table.Header width="fit">Rule</Table.Header>
							<Table.Header>Expression</Table.Header>
						</Table.Row>
					</Table.Head>
					<Table.Body>
						{rules.map((rule) => (
							<Table.Row key={rule.name}>
								<Table.Cell width="fit" className="font-medium">
									{rule.name}
								</Table.Cell>
								<Table.Cell>
									<ClampedText.Root lines={2}>
										<ClampedText.Text asChild>
											<code translate="no" className="font-mono text-sm">
												{rule.expression}
											</code>
										</ClampedText.Text>
										<ClampedText.Trigger />
									</ClampedText.Root>
								</Table.Cell>
							</Table.Row>
						))}
					</Table.Body>
				</Table.Element>
			</Table.Root>
		</PreviewCanvas>
	);
}
