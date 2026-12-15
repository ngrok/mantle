import { Alert } from "@ngrok/mantle/alert";
import type { AlertCenterIntent } from "@ngrok/mantle/alert-center";
import { AlertCenter } from "@ngrok/mantle/alert-center";
import { AppLayout } from "@ngrok/mantle/app-layout";
import { Breadcrumb } from "@ngrok/mantle/breadcrumb";
import { Button } from "@ngrok/mantle/button";
import { useIsHydrated, useSessionStorage } from "@ngrok/mantle/hooks";
import { SegmentedControl } from "@ngrok/mantle/segmented-control";
import { Sidebar } from "@ngrok/mantle/sidebar";
import { SkipToMainLink } from "@ngrok/mantle/skip-to-main-link";
import { GearIcon } from "@ngrok/mantle-icons/Gear";
import { GraphIcon } from "@ngrok/mantle-icons/Graph";
import { HashIcon } from "@ngrok/mantle-icons/Hash";
import { LightbulbIcon } from "@ngrok/mantle-icons/Lightbulb";
import { TerminalWindowIcon } from "@ngrok/mantle-icons/TerminalWindow";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

type DemoNavItem = { label: string; icon: ReactNode; path: string };

const demoNavItems: ReadonlyArray<DemoNavItem> = [
	{ label: "Endpoints", icon: <GraphIcon />, path: "/endpoints" },
	{ label: "Agents", icon: <TerminalWindowIcon />, path: "/agents" },
	{ label: "TCP Addresses", icon: <HashIcon />, path: "/tcp-addresses" },
];

/**
 * A realistic set of account-limit / usage / billing alerts, authored as
 * `AlertCenter.Item` JSX: a payment-failure alert, two upgrade nags, and an
 * informational notice, all dismissable so the demos can prove that dismissing
 * the bar's top alert promotes the next severity up. `AlertCenter` ranks them
 * by severity, so "Payment failed" leads the bar until dismissed; dismissal is
 * the consumer unmounting an item.
 */
function DemoAlerts({
	dismissed,
	onDismiss,
}: {
	dismissed: ReadonlySet<string>;
	onDismiss: (id: string) => void;
}) {
	return (
		<>
			{!dismissed.has("new-region") && (
				<AlertCenter.Item id="new-region" intent="info">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>
							New region available: eu-west{" "}
							<a className="font-medium" href="#regions">
								Learn more
							</a>
						</Alert.Title>
						<Alert.Description>
							You can now create endpoints in the eu-west region.
						</Alert.Description>
						<AlertCenter.DismissIconButton onClick={() => onDismiss("new-region")} />
					</Alert.Content>
				</AlertCenter.Item>
			)}
			{!dismissed.has("tunnel-limit") && (
				<AlertCenter.Item id="tunnel-limit" intent="warning">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>
							Tunnel limit reached{" "}
							<a className="font-medium" href="#upgrade">
								Upgrade
							</a>
						</Alert.Title>
						<Alert.Description>
							Free accounts are limited to 4 simultaneous tunnels.
						</Alert.Description>
						<AlertCenter.DismissIconButton onClick={() => onDismiss("tunnel-limit")} />
					</Alert.Content>
				</AlertCenter.Item>
			)}
			{!dismissed.has("transfer-limit") && (
				<AlertCenter.Item id="transfer-limit" intent="warning">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>
							You&apos;ve used 92% of your monthly data transfer{" "}
							<a className="font-medium" href="#upgrade">
								Upgrade
							</a>
						</Alert.Title>
						<Alert.Description>Free accounts include 5 GB of transfer per month.</Alert.Description>
						<AlertCenter.DismissIconButton onClick={() => onDismiss("transfer-limit")} />
					</Alert.Content>
				</AlertCenter.Item>
			)}
			{!dismissed.has("payment-failed") && (
				<AlertCenter.Item id="payment-failed" intent="danger">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>
							Payment failed: update your card{" "}
							<a className="font-medium" href="#billing">
								Update payment method
							</a>
						</Alert.Title>
						<Alert.Description>We couldn&apos;t charge the card ending in 4242.</Alert.Description>
						<AlertCenter.DismissIconButton onClick={() => onDismiss("payment-failed")} />
					</Alert.Content>
				</AlertCenter.Item>
			)}
		</>
	);
}

/**
 * The hero demo: `AppLayout.Notice` is the single top-of-window composition
 * slot. The alert bar is one child of it, next to any other window-level
 * notice, replacing a stack of independent window banners. The bar surfaces
 * the highest-severity alert inline; the count-and-caret control expands the
 * other alerts as full-width banners. Dismiss alerts to watch the bar re-rank
 * (and finally collapse), then reset.
 *
 * Renders as an entire framed-preview document (see preview-registry.ts), so it
 * composes exactly like a real app shell: pinned with `fixed inset-0`, a
 * `SkipToMainLink`, and `AppLayout.Body` as the real `Main` landmark.
 */
export function AlertCenterShellDemo() {
	const [pathname, setPathname] = useState("/endpoints");
	const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());

	const dismiss = (id: string) => setDismissed((previous) => new Set(previous).add(id));
	const currentLabel = demoNavItems.find((item) => item.path === pathname)?.label ?? "Endpoints";

	return (
		// `md` (not the `lg` default ngrok's dashboards use) keeps the desktop
		// panel visible at the framed preview's desktop and tablet widths
		<Sidebar.Root mobileBreakpoint="md">
			<AppLayout.Root className="fixed inset-0">
				<SkipToMainLink />
				<AppLayout.Notice>
					<AlertCenter.Root>
						<AlertCenter.Bar />
						<AlertCenter.Content />
						<DemoAlerts dismissed={dismissed} onDismiss={dismiss} />
					</AlertCenter.Root>
				</AppLayout.Notice>
				<AppLayout.Workspace>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.Header>
							<span className="text-strong px-2 text-base font-semibold">Acme Corp</span>
						</Sidebar.Header>
						<Sidebar.Body>
							<Sidebar.Group>
								<Sidebar.List>
									{demoNavItems.map((item) => (
										<Sidebar.Item key={item.path}>
											<Sidebar.ItemButton asChild current={pathname === item.path}>
												<a
													href={item.path}
													onClick={(event) => {
														event.preventDefault();
														setPathname(item.path);
													}}
												>
													{item.icon}
													{item.label}
												</a>
											</Sidebar.ItemButton>
										</Sidebar.Item>
									))}
								</Sidebar.List>
							</Sidebar.Group>
						</Sidebar.Body>
						<Sidebar.Footer>
							<Sidebar.ItemButton asChild current={pathname === "/settings"}>
								<a
									href="/settings"
									onClick={(event) => {
										event.preventDefault();
										setPathname("/settings");
									}}
								>
									<GearIcon />
									Account settings
								</a>
							</Sidebar.ItemButton>
						</Sidebar.Footer>
					</Sidebar.Nav>

					<AppLayout.Content>
						<AppLayout.Header>
							<Sidebar.Trigger />
							<Breadcrumb.Root>
								<Breadcrumb.List>
									<Breadcrumb.Item>
										<Breadcrumb.Link href="/" onClick={(event) => event.preventDefault()}>
											Acme Corp
										</Breadcrumb.Link>
									</Breadcrumb.Item>
									<Breadcrumb.Separator />
									<Breadcrumb.Item>
										<Breadcrumb.Page>{currentLabel}</Breadcrumb.Page>
									</Breadcrumb.Item>
								</Breadcrumb.List>
							</Breadcrumb.Root>
							<Button
								type="button"
								appearance="outlined"
								intent="neutral"
								className="ml-auto"
								size="sm"
								disabled={dismissed.size === 0}
								onClick={() => setDismissed(new Set())}
							>
								Reset alerts
							</Button>
						</AppLayout.Header>
						<AppLayout.Body>
							<div className="between:mbe-4 p-6">
								<p className="text-muted text-sm">
									The alert bar is composed in the top-of-window notice slot. Choose the
									count-and-caret control to expand or collapse the other alert banners.
								</p>
								{Array.from({ length: 10 }, (_, index) => (
									<div key={index} className="border-card-muted rounded-lg border p-4">
										<p className="text-strong text-sm font-medium">
											{currentLabel} row {index + 1}
										</p>
										<p className="text-muted text-sm">
											The page region is the only scroll container. The document never scrolls.
										</p>
									</div>
								))}
							</div>
						</AppLayout.Body>
					</AppLayout.Content>
				</AppLayout.Workspace>
			</AppLayout.Root>
		</Sidebar.Root>
	);
}

/**
 * A compact, non-framed demo for the docs page: the bar plus its inline
 * expansion in a shell-top-shaped container, with the sample alerts and a
 * reset control.
 */
export function AlertCenterExample() {
	const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
	const dismiss = (id: string) => setDismissed((previous) => new Set(previous).add(id));

	return (
		<div className="flex w-full max-w-2xl flex-col gap-3">
			<div className="border-card-muted overflow-hidden rounded-lg border">
				<AlertCenter.Root>
					<AlertCenter.Bar />
					<AlertCenter.Content />
					<DemoAlerts dismissed={dismissed} onDismiss={dismiss} />
				</AlertCenter.Root>
			</div>
			<Button
				type="button"
				appearance="outlined"
				intent="neutral"
				size="sm"
				className="self-start"
				disabled={dismissed.size === 0}
				onClick={() => setDismissed(new Set())}
			>
				Reset alerts
			</Button>
		</div>
	);
}

/**
 * A single-alert demo: with one alert the bar shows it inline with its CTA and
 * omits the count-and-caret control entirely: there's nothing hidden to reveal.
 */
export function AlertCenterSingleAlertExample() {
	return (
		<div className="border-card-muted w-full max-w-2xl overflow-hidden rounded-lg border">
			<AlertCenter.Root>
				<AlertCenter.Bar />
				<AlertCenter.Content />
				<AlertCenter.Item id="payment-failed" intent="danger">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>
							Payment failed: update your card{" "}
							<a className="font-medium" href="#billing">
								Update payment method
							</a>
						</Alert.Title>
					</Alert.Content>
				</AlertCenter.Item>
			</AlertCenter.Root>
		</div>
	);
}

/**
 * A supporting-copy demo: both alerts author an `Alert.Description`, and the bar
 * renders the top one's inline, so the bar is the same two-line banner as the
 * expansion row beneath it, and a call-to-action reads naturally from the
 * description instead of being crammed into the title.
 */
export function AlertCenterSupportingCopyExample() {
	return (
		<div className="border-card-muted w-full max-w-2xl overflow-hidden rounded-lg border">
			<AlertCenter.Root defaultOpen>
				<AlertCenter.Bar />
				<AlertCenter.Content />
				<AlertCenter.Item id="payment-failed" intent="danger">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>The last payment attempt for your account failed</Alert.Title>
						<Alert.Description>
							<a className="font-medium" href="#billing">
								Update your payment method
							</a>{" "}
							to avoid a service interruption.
						</Alert.Description>
					</Alert.Content>
				</AlertCenter.Item>
				<AlertCenter.Item id="ip-restriction" intent="warning">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>Your IP does not match an IP policy for this account</Alert.Title>
						<Alert.Description>
							While IP restrictions are enforced you won&apos;t be able to reach the dashboard.{" "}
							<a className="font-medium" href="#ip-restrictions">
								Review your IP restrictions
							</a>
							.
						</Alert.Description>
					</Alert.Content>
				</AlertCenter.Item>
			</AlertCenter.Root>
		</div>
	);
}

/**
 * A mixed-dismissability demo: the top-ranked danger alert and the hard-limit
 * warning compose no `AlertCenter.DismissIconButton`, so resolving the
 * underlying condition is the only way to clear them; the remaining warning
 * and info alerts are acknowledgeable. Opens expanded so the per-row dismiss
 * affordances (and their absence) are visible at a glance.
 */
export function AlertCenterMixedDismissabilityExample() {
	const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
	const dismiss = (id: string) => setDismissed((previous) => new Set(previous).add(id));

	return (
		<div className="flex w-full max-w-2xl flex-col gap-3">
			<div className="border-card-muted overflow-hidden rounded-lg border">
				<AlertCenter.Root defaultOpen>
					<AlertCenter.Bar />
					<AlertCenter.Content />
					<AlertCenter.Item id="payment-failed" intent="danger">
						<Alert.Icon />
						<Alert.Content>
							<Alert.Title>
								Payment failed: update your card{" "}
								<a className="font-medium" href="#billing">
									Update payment method
								</a>
							</Alert.Title>
						</Alert.Content>
					</AlertCenter.Item>
					<AlertCenter.Item id="tunnel-limit" intent="warning">
						<Alert.Icon />
						<Alert.Content>
							<Alert.Title>
								Tunnel limit reached: new tunnels are blocked{" "}
								<a className="font-medium" href="#upgrade">
									Upgrade
								</a>
							</Alert.Title>
						</Alert.Content>
					</AlertCenter.Item>
					{!dismissed.has("transfer-limit") && (
						<AlertCenter.Item id="transfer-limit" intent="warning">
							<Alert.Icon />
							<Alert.Content>
								<Alert.Title>
									You&apos;ve used 92% of your monthly data transfer{" "}
									<a className="font-medium" href="#upgrade">
										Upgrade
									</a>
								</Alert.Title>
								<AlertCenter.DismissIconButton onClick={() => dismiss("transfer-limit")} />
							</Alert.Content>
						</AlertCenter.Item>
					)}
					{!dismissed.has("new-region") && (
						<AlertCenter.Item id="new-region" intent="info">
							<Alert.Icon />
							<Alert.Content>
								<Alert.Title>
									New region available: eu-west{" "}
									<a className="font-medium" href="#regions">
										Learn more
									</a>
								</Alert.Title>
								<AlertCenter.DismissIconButton onClick={() => dismiss("new-region")} />
							</Alert.Content>
						</AlertCenter.Item>
					)}
				</AlertCenter.Root>
			</div>
			<Button
				type="button"
				appearance="outlined"
				intent="neutral"
				size="sm"
				className="self-start"
				disabled={dismissed.size === 0}
				onClick={() => setDismissed(new Set())}
			>
				Reset alerts
			</Button>
		</div>
	);
}

/** One currently-true alert condition, as a backend would report it. */
type ServerAlert = {
	id: string;
	intent: AlertCenterIntent;
	title: string;
	cta: string;
	href: string;
};

const serverAlertCatalog: ReadonlyArray<ServerAlert> = [
	{
		id: "payment-failed",
		intent: "danger",
		title: "Payment failed: update your card",
		cta: "Update payment method",
		href: "#billing",
	},
	{
		id: "transfer-limit",
		intent: "warning",
		title: "You've used 92% of your monthly data transfer",
		cta: "Upgrade",
		href: "#upgrade",
	},
	{
		id: "new-region",
		intent: "info",
		title: "New region available: eu-west",
		cta: "Learn more",
		href: "#regions",
	},
];

/**
 * Decodes the sessionStorage dismissal entry (a JSON array of alert ids). A
 * corrupt entry resolves to "nothing dismissed" instead of throwing.
 */
function parseDismissedIds(raw: string): ReadonlyArray<string> {
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) {
			return [];
		}
		return parsed.filter((entry): entry is string => typeof entry === "string");
	} catch {
		return [];
	}
}

/** This demo's dismissability policy: its danger alerts don't offer dismissal. */
function isDismissable(alert: { intent: AlertCenterIntent }): boolean {
	return alert.intent !== "danger";
}

/**
 * The persistence + server-state reconciliation demo: dismissed ids live in
 * sessionStorage (per tab, survives reloads), the "server" keeps reporting
 * the currently-true conditions, and the client filters that list against the
 * dismissed set before mounting items. Dismissals for conditions the server
 * no longer reports are pruned, so a condition that clears and later recurs
 * resurfaces instead of staying silenced. As its dismissability policy (a
 * best practice, not an API constraint), this demo withholds the dismiss
 * button from danger alerts.
 */
export function AlertCenterPersistedDismissExample() {
	// Simulated backend state: which conditions are currently true. The
	// resolve/re-raise button toggles the transfer-limit condition.
	const [serverAlerts, setServerAlerts] = useState(serverAlertCatalog);
	const transferActive = serverAlerts.some((alert) => alert.id === "transfer-limit");

	const [dismissedRaw, setDismissedRaw] = useSessionStorage("docs-alert-center-dismissed", "[]");
	// The server cannot read sessionStorage, so before hydration render only the
	// alerts no one can dismiss. The rest arrive once the dismissed set is known.
	const isHydrated = useIsHydrated();
	const dismissed = useMemo(() => new Set(parseDismissedIds(dismissedRaw)), [dismissedRaw]);
	const dismiss = (id: string) => setDismissedRaw(JSON.stringify([...dismissed, id]));

	// Reconcile: a dismissal only suppresses the occurrence the server is
	// still reporting. When a condition clears server-side, forget its
	// dismissal so a future recurrence resurfaces.
	useEffect(() => {
		const activeIds = new Set(serverAlerts.map((alert) => alert.id));
		const pruned = [...dismissed].filter((id) => activeIds.has(id));
		if (pruned.length !== dismissed.size) {
			setDismissedRaw(JSON.stringify(pruned));
		}
	}, [serverAlerts, dismissed, setDismissedRaw]);

	return (
		<div className="flex w-full max-w-2xl flex-col gap-3">
			<div className="border-card-muted overflow-hidden rounded-lg border">
				<AlertCenter.Root>
					<AlertCenter.Bar />
					<AlertCenter.Content />
					{serverAlerts
						.filter((alert) => (isHydrated ? !dismissed.has(alert.id) : !isDismissable(alert)))
						.map((alert) => (
							<AlertCenter.Item key={alert.id} id={alert.id} intent={alert.intent}>
								<Alert.Icon />
								<Alert.Content>
									<Alert.Title>
										{alert.title}{" "}
										<a className="font-medium" href={alert.href}>
											{alert.cta}
										</a>
									</Alert.Title>
									{isDismissable(alert) && (
										<AlertCenter.DismissIconButton onClick={() => dismiss(alert.id)} />
									)}
								</Alert.Content>
							</AlertCenter.Item>
						))}
				</AlertCenter.Root>
			</div>
			<div className="flex flex-wrap gap-2">
				<Button
					type="button"
					appearance="outlined"
					intent="neutral"
					size="sm"
					onClick={() =>
						setServerAlerts((previous) =>
							transferActive
								? previous.filter((alert) => alert.id !== "transfer-limit")
								: serverAlertCatalog,
						)
					}
				>
					{transferActive ? "Resolve transfer limit on the server" : "Re-raise transfer limit"}
				</Button>
				<Button
					type="button"
					appearance="outlined"
					intent="neutral"
					size="sm"
					disabled={dismissed.size === 0}
					onClick={() => setDismissedRaw("[]")}
				>
					Reset dismissals
				</Button>
			</div>
		</div>
	);
}

/** A route path in the route-authored-alert demo, standing in for a router match. */
type DemoRoutePath = "/agents" | "/endpoints";

const demoRoutes: ReadonlyArray<{ label: string; path: DemoRoutePath }> = [
	{ label: "Endpoints", path: "/endpoints" },
	{ label: "Agents", path: "/agents" },
];

/**
 * A "route" that raises its own alert. The DNS warning is authored here (deep
 * inside the page, not in the shell) and still lands in the shell's alert bar,
 * because `AlertCenter.Root` is hoisted above whatever renders the routes.
 */
function EndpointsRoute() {
	return (
		<div className="between:mbe-2 p-6">
			<AlertCenter.Item id="dns-error" intent="warning">
				<Alert.Icon />
				<Alert.Content>
					<Alert.Title>
						This domain still needs DNS targets{" "}
						<a className="font-medium" href="#domains">
							Review domains
						</a>
					</Alert.Title>
				</Alert.Content>
			</AlertCenter.Item>
			<p className="text-strong text-sm font-medium">app.example.com</p>
		</div>
	);
}

/** A route with nothing to report: leaving the endpoint route clears its alert. */
function AgentsRoute() {
	return <p className="text-strong p-6 text-sm font-medium">2 agents online</p>;
}

/**
 * The hoisted-`Root` demo: `AlertCenter.Root` wraps the whole shell, so a route
 * rendered inside `AppLayout.Body` can author an alert that lands in the bar
 * composed up in `AppLayout.Notice`. The route buttons stand in for a router
 * (a real shell renders its `Outlet` there), and the shell is embedded in a
 * sized box rather than pinned with `fixed inset-0`, because the docs page
 * around it already owns the document and its `main` landmark.
 */
export function AlertCenterRouteAlertExample() {
	const [pathname, setPathname] = useState<DemoRoutePath>("/endpoints");

	return (
		<div className="h-96 w-full max-w-2xl">
			<AlertCenter.Root>
				<AppLayout.Root className="border-card-muted rounded-lg border">
					<AppLayout.Notice>
						{/* only the chrome lives here; items are authored anywhere below */}
						<AlertCenter.Bar />
						<AlertCenter.Content />
						{/* an account-level alert the shell itself authors */}
						<AlertCenter.Item id="new-region" intent="info">
							<Alert.Icon />
							<Alert.Content>
								<Alert.Title>
									New region available: eu-west{" "}
									<a className="font-medium" href="#regions">
										Learn more
									</a>
								</Alert.Title>
							</Alert.Content>
						</AlertCenter.Item>
					</AppLayout.Notice>
					<AppLayout.Workspace>
						<AppLayout.Content>
							<AppLayout.Header>
								<SegmentedControl.Root
									aria-label="Page"
									size="sm"
									value={pathname}
									onValueChange={(value: string) => {
										const candidate = demoRoutes.find((option) => option.path === value);
										if (candidate) {
											setPathname(candidate.path);
										}
									}}
								>
									{demoRoutes.map((candidate) => (
										<SegmentedControl.Item key={candidate.path} value={candidate.path}>
											{candidate.label}
										</SegmentedControl.Item>
									))}
								</SegmentedControl.Root>
							</AppLayout.Header>
							{/* Why asChild: the docs page already owns the main landmark. */}
							<AppLayout.Body asChild>
								<div>{pathname === "/endpoints" ? <EndpointsRoute /> : <AgentsRoute />}</div>
							</AppLayout.Body>
						</AppLayout.Content>
					</AppLayout.Workspace>
				</AppLayout.Root>
			</AlertCenter.Root>
		</div>
	);
}

/**
 * A custom-content demo: each alert's banner is authored JSX, so anything
 * composes: a custom icon, placement-aware extras, arbitrary elements. The
 * usage tip renders a lightbulb instead of the intent icon, and its detail
 * line is marked `in-data-[placement=bar]:hidden` so it appears only in the
 * expansion rows: the opt-out for content that would make the bar too tall.
 */
export function AlertCenterCustomContentExample() {
	return (
		<div className="border-card-muted w-full max-w-2xl overflow-hidden rounded-lg border">
			<AlertCenter.Root defaultOpen>
				<AlertCenter.Bar />
				<AlertCenter.Content />
				<AlertCenter.Item id="transfer-limit" intent="warning">
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>
							Approaching your data transfer limit{" "}
							<a className="font-medium" href="#upgrade">
								Upgrade
							</a>
						</Alert.Title>
					</Alert.Content>
				</AlertCenter.Item>
				<AlertCenter.Item id="usage-tip" intent="info">
					<Alert.Icon svg={<LightbulbIcon />} />
					<Alert.Content>
						<Alert.Title>
							Tip: agent version <code translate="no">3.24</code> reconnects dropped tunnels
							automatically.
						</Alert.Title>
						<p className="in-data-[placement=bar]:hidden text-sm">
							Run <code translate="no">ngrok update</code> to get the latest agent.
						</p>
					</Alert.Content>
				</AlertCenter.Item>
			</AlertCenter.Root>
		</div>
	);
}
