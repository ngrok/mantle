import { AppLayout, useSidePanel } from "@ngrok/mantle/app-layout";
import { Badge } from "@ngrok/mantle/badge";
import { Breadcrumb } from "@ngrok/mantle/breadcrumb";
import { Button, IconButton } from "@ngrok/mantle/button";
import { Sidebar } from "@ngrok/mantle/sidebar";
import { SkipToMainLink } from "@ngrok/mantle/skip-to-main-link";
import { Table } from "@ngrok/mantle/table";
import { Tooltip } from "@ngrok/mantle/tooltip";
import { GlobeHemisphereWestIcon } from "@ngrok/mantle-icons/GlobeHemisphereWest";
import { GraphIcon } from "@ngrok/mantle-icons/Graph";
import { PencilSimpleLineIcon } from "@ngrok/mantle-icons/PencilSimpleLine";
import { PlusIcon } from "@ngrok/mantle-icons/Plus";
import { SparkleIcon } from "@ngrok/mantle-icons/Sparkle";
import { XIcon } from "@ngrok/mantle-icons/X";
import { startTransition, useState, type ReactNode } from "react";
import { ScenarioMenu } from "~/features/assistant-scenarios";
import {
	AssistantChat,
	AssistantChatOutline,
	ChatSessionProvider,
	useChatSession,
} from "~/features/chat-view";

/*
 * Navigation in this demo is a FAKE ROUTER, because a preview renders inside
 * the docs app's router and React Router permits one router per tree. A real
 * app renders react-router's `Link` through `Sidebar.ItemButton`'s `asChild`
 * and reads `useLocation()`. React Router commits every navigation inside
 * `startTransition`, and this demo does the same, so mantle's morph between
 * the page and the side panel runs in both.
 */

/** The assistant's own route, where the conversation is the page. */
const assistantPath = "/assistant";

/**
 * Reads a pathname the way React Router matches one: decoded, lowercase, and
 * with no trailing slash. A malformed escape keeps the raw pathname, which is
 * what the router does too.
 */
function normalizePathname(pathname: string): string {
	let decoded = pathname;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		// a malformed escape: the raw pathname stands
	}
	return decoded.toLowerCase().replace(/\/+$/, "") || "/";
}

/**
 * Returns true on the assistant's route and on its children, such as a
 * conversation's own URL. A sibling route that shares the prefix is a
 * different page. The comparison matches the router's: `/Assistant` and
 * `/assi%73tant` are the assistant's route, so the shell never renders the
 * page and the panel together.
 *
 * @example
 * ```ts
 * isAssistantPath("/assistant"); // true
 * isAssistantPath("/assistant/c_123"); // true
 * isAssistantPath("/Assistant/"); // true
 * isAssistantPath("/assistants"); // false
 * ```
 */
export function isAssistantPath(pathname: string): boolean {
	const normalized = normalizePathname(pathname);
	return normalized === assistantPath || normalized.startsWith(`${assistantPath}/`);
}

type DemoNavItem = {
	label: string;
	icon: ReactNode;
	path: string;
};

const demoNavItems: ReadonlyArray<DemoNavItem> = [
	{ label: "Assistant", icon: <SparkleIcon />, path: assistantPath },
	{ label: "Endpoints", icon: <GraphIcon />, path: "/endpoints" },
	{ label: "Domains", icon: <GlobeHemisphereWestIcon />, path: "/domains" },
];

type DemoEndpoint = {
	url: string;
	type: "Cloud" | "Agent";
	policy: "Traffic Policy" | "No Traffic Policy";
};

const demoEndpoints: ReadonlyArray<DemoEndpoint> = [
	{ url: "https://api.acme-demo.ngrok.app", type: "Cloud", policy: "Traffic Policy" },
	{ url: "https://checkout.acme-demo.com", type: "Cloud", policy: "Traffic Policy" },
	{ url: "https://billing.acme-demo.com", type: "Cloud", policy: "No Traffic Policy" },
	{ url: "https://nimble-otter-1423.ngrok.app", type: "Agent", policy: "No Traffic Policy" },
	{ url: "https://orders.internal", type: "Agent", policy: "No Traffic Policy" },
];

type DemoDomain = {
	name: string;
	certificate: "Managed" | "Pending";
};

const demoDomains: ReadonlyArray<DemoDomain> = [
	{ name: "api.acme-demo.ngrok.app", certificate: "Managed" },
	{ name: "checkout.acme-demo.com", certificate: "Managed" },
	{ name: "billing.acme-demo.com", certificate: "Pending" },
];

/**
 * A product page's chrome: the route-owned header with the assistant's trigger
 * in its actions slot, and the `main` body with the page heading at
 * production's scale.
 */
function DemoProductPage({
	title,
	description,
	action,
	children,
}: {
	title: string;
	description: string;
	action: ReactNode;
	children: ReactNode;
}) {
	return (
		<>
			<AppLayout.Header>
				<AppLayout.HeaderStart>
					<Sidebar.Trigger />
				</AppLayout.HeaderStart>
				<AppLayout.HeaderContent>
					<Breadcrumb.Root>
						<Breadcrumb.List>
							<Breadcrumb.Item>
								<Breadcrumb.Page>{title}</Breadcrumb.Page>
							</Breadcrumb.Item>
						</Breadcrumb.List>
					</Breadcrumb.Root>
				</AppLayout.HeaderContent>
				<AppLayout.HeaderActions>
					<AppLayout.SidePanelTrigger icon={<SparkleIcon />} label="Toggle the assistant" />
				</AppLayout.HeaderActions>
			</AppLayout.Header>
			<AppLayout.Body>
				<div className="mx-auto max-w-7xl p-6">
					<header className="mb-6">
						<h1 className="text-strong mb-2 text-3xl font-medium">{title}</h1>
						<p className="text-body max-w-prose text-sm">{description}</p>
					</header>
					<div className="mb-4 flex justify-end">{action}</div>
					{children}
				</div>
			</AppLayout.Body>
		</>
	);
}

function DemoEndpointsPage() {
	return (
		<DemoProductPage
			title="Endpoints"
			description="Endpoints are the starting point for all connections in ngrok: the gateway for your HTTP/S, TLS, or TCP applications, configurable with the Traffic Policy you control."
			action={
				<Button type="button" appearance="filled" intent="neutral" icon={<PlusIcon />}>
					New endpoint
				</Button>
			}
		>
			<Table.Root>
				<Table.Element>
					<Table.Head>
						<Table.Row>
							<Table.Header>URL</Table.Header>
							<Table.Header className="w-24">Type</Table.Header>
							<Table.Header className="w-40">Policy</Table.Header>
						</Table.Row>
					</Table.Head>
					<Table.Body>
						{demoEndpoints.map((endpoint) => (
							<Table.Row key={endpoint.url}>
								<Table.Cell className="text-strong font-medium" translate="no">
									{endpoint.url}
								</Table.Cell>
								<Table.Cell>{endpoint.type}</Table.Cell>
								<Table.Cell>
									<Badge
										appearance="muted"
										color={endpoint.policy === "Traffic Policy" ? "amber" : "neutral"}
									>
										{endpoint.policy}
									</Badge>
								</Table.Cell>
							</Table.Row>
						))}
					</Table.Body>
				</Table.Element>
			</Table.Root>
		</DemoProductPage>
	);
}

function DemoDomainsPage() {
	return (
		<DemoProductPage
			title="Domains"
			description="Reserve a domain and ngrok serves your endpoints on it, with a managed certificate and nothing to renew."
			action={
				<Button type="button" appearance="filled" intent="neutral" icon={<PlusIcon />}>
					New domain
				</Button>
			}
		>
			<Table.Root>
				<Table.Element>
					<Table.Head>
						<Table.Row>
							<Table.Header>Domain</Table.Header>
							<Table.Header className="w-36">Certificate</Table.Header>
						</Table.Row>
					</Table.Head>
					<Table.Body>
						{demoDomains.map((domain) => (
							<Table.Row key={domain.name}>
								<Table.Cell className="text-strong font-medium" translate="no">
									{domain.name}
								</Table.Cell>
								<Table.Cell>
									<Badge
										appearance="muted"
										color={domain.certificate === "Managed" ? "success" : "neutral"}
									>
										{domain.certificate}
									</Badge>
								</Table.Cell>
							</Table.Row>
						))}
					</Table.Body>
				</Table.Element>
			</Table.Root>
		</DemoProductPage>
	);
}

/**
 * The sidebar, the same shape a real app uses with its router. `Sidebar.Root`
 * closes the mobile sheet when a row navigates, so the rows need no close.
 */
function DemoNav({
	pathname,
	onNavigate,
}: {
	pathname: string;
	onNavigate: (path: string) => void;
}) {
	return (
		<Sidebar.Nav aria-label="Main">
			<Sidebar.Body>
				<Sidebar.Group>
					<Sidebar.GroupLabel>Workspace</Sidebar.GroupLabel>
					<Sidebar.List>
						{demoNavItems.map((item) => (
							<Sidebar.Item key={item.path}>
								<Sidebar.Tooltip label={item.label}>
									<Sidebar.ItemButton asChild current={pathname === item.path}>
										<a
											href={item.path}
											onClick={(event) => {
												event.preventDefault();
												onNavigate(item.path);
											}}
										>
											{item.icon}
											{item.label}
										</a>
									</Sidebar.ItemButton>
								</Sidebar.Tooltip>
							</Sidebar.Item>
						))}
					</Sidebar.List>
				</Sidebar.Group>
			</Sidebar.Body>
		</Sidebar.Nav>
	);
}

/** The control that starts a new conversation, in both headers. */
function NewChatButton() {
	const { reset } = useChatSession();

	return (
		<AppLayout.SharedPart name="new-chat">
			<Tooltip.Root>
				<Tooltip.Trigger asChild>
					<IconButton
						type="button"
						appearance="ghost"
						intent="neutral"
						size="sm"
						icon={<PencilSimpleLineIcon />}
						label="New chat"
						onClick={() => reset()}
					/>
				</Tooltip.Trigger>
				<Tooltip.Content>New chat</Tooltip.Content>
			</Tooltip.Root>
		</AppLayout.SharedPart>
	);
}

/**
 * The assistant's route: the chat as the page, inside the shell's
 * `AppLayout.Content`. The first message opens the side panel, so the
 * conversation comes along when the reader leaves.
 *
 * @example
 * ```tsx
 * // app/routes/assistant.tsx
 * export default function AssistantRoute() {
 *   return <AssistantPage />;
 * }
 * ```
 */
function AssistantPage() {
	const { setOpen } = useSidePanel();

	return (
		<>
			<AppLayout.Header>
				<AppLayout.HeaderStart>
					<Sidebar.Trigger />
				</AppLayout.HeaderStart>
				<AppLayout.HeaderContent>
					<AppLayout.SharedPart name="title">
						<h1 className="text-strong text-sm font-medium">Assistant</h1>
					</AppLayout.SharedPart>
				</AppLayout.HeaderContent>
				<AppLayout.HeaderActions>
					<AssistantChatOutline />
					<ScenarioMenu onSend={() => setOpen(true)} />
					<NewChatButton />
				</AppLayout.HeaderActions>
			</AppLayout.Header>
			{/* Why no scroll here: `Chat.Viewport` scrolls, so it can follow the answer as it streams. */}
			<AppLayout.Body className="flex flex-col overflow-y-hidden">
				<AssistantChat onSend={() => setOpen(true)} />
			</AppLayout.Body>
		</>
	);
}

/**
 * The assistant's side panel: the same chat beside a page. Render it as the
 * last child of `AppLayout.Workspace`. On the assistant's route,
 * `AppLayout.SidePanelRoot`'s `homeActive` makes it render nothing, because
 * the page is the chat's home there.
 *
 * @example
 * ```tsx
 * <AppLayout.SidePanelRoot homeActive={isAssistantPath(pathname)}>
 *   <AppLayout.Workspace>
 *     <Sidebar.Nav aria-label="Main">…</Sidebar.Nav>
 *     <AppLayout.Content>
 *       <Outlet />
 *     </AppLayout.Content>
 *     <AssistantPanel />
 *   </AppLayout.Workspace>
 * </AppLayout.SidePanelRoot>
 * ```
 */
function AssistantPanel() {
	return (
		<AppLayout.SidePanel aria-label="Assistant" mobileBreakpoint="md">
			<AppLayout.SidePanelHeader>
				<AppLayout.SharedPart name="title">
					<h2 className="text-strong min-w-0 flex-1 truncate text-sm font-medium">Assistant</h2>
				</AppLayout.SharedPart>
				<AssistantChatOutline />
				<ScenarioMenu />
				<NewChatButton />
				<AppLayout.SidePanelTrigger icon={<XIcon />} label="Close the assistant" />
			</AppLayout.SidePanelHeader>
			<AssistantChat />
		</AppLayout.SidePanel>
	);
}

/**
 * The assistant on its own route and beside every other one. The chat is
 * `main` on the assistant's route and the `complementary` side panel on the
 * others. One `ChatSessionProvider` above the shell feeds both, and
 * `homeActive` tells mantle which route is the chat's home, so a navigation
 * between the two morphs the page into the panel. Renders as an entire
 * framed-preview document (see preview-registry.ts). Ask a question, then
 * click Endpoints while the answer streams.
 */
export function AssistantDemo() {
	const [pathname, setPathname] = useState(assistantPath);
	const onAssistantPage = isAssistantPath(pathname);

	const navigate = (to: string) => {
		// What React Router does with every navigation: a transition, so the
		// morph that mantle owns runs on the crossing.
		startTransition(() => {
			setPathname(to);
		});
	};

	return (
		<ChatSessionProvider>
			{/* Open by default so the first crossing shows the morph. An app reads
			    the preference from the side panel cookie in its loader instead. */}
			<AppLayout.SidePanelRoot defaultOpen homeActive={onAssistantPage}>
				{/* the framed demo narrows the mobile breakpoints; most apps keep the "lg" default */}
				<Sidebar.Root mobileBreakpoint="md">
					<AppLayout.Root className="fixed inset-0">
						<SkipToMainLink />
						<AppLayout.Workspace>
							<DemoNav pathname={pathname} onNavigate={navigate} />
							<AppLayout.Content>
								{onAssistantPage && <AssistantPage />}
								{pathname === "/endpoints" && <DemoEndpointsPage />}
								{pathname === "/domains" && <DemoDomainsPage />}
							</AppLayout.Content>
							<AssistantPanel />
						</AppLayout.Workspace>
					</AppLayout.Root>
				</Sidebar.Root>
			</AppLayout.SidePanelRoot>
		</ChatSessionProvider>
	);
}
