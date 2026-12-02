import { DisclosureNav } from "@ngrok/mantle/disclosure-nav";
import { Typography } from "@ngrok/mantle/typography";
import { Link, useLocation } from "react-router";

import { PreviewCanvas } from "~/components/preview-canvas";

export function OverviewExample() {
	return (
		<PreviewCanvas className="min-h-72 items-start">
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content className="w-56">
							<DisclosureNav.List>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#ai-gateway">AI Gateway</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#secure-tunnels">Secure Tunnels</DisclosureNav.Link>
								</DisclosureNav.Item>
							</DisclosureNav.List>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#docs">Docs</DisclosureNav.Link>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#pricing" current>
							Pricing
						</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		</PreviewCanvas>
	);
}

export function MegaMenuExample() {
	return (
		<PreviewCanvas className="min-h-96 items-start">
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content className="grid w-120 grid-cols-2 gap-4 p-4">
							<section aria-labelledby="mega-platform">
								<Typography.H6 id="mega-platform" className="px-3">
									Platform
								</Typography.H6>
								<DisclosureNav.List>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
									</DisclosureNav.Item>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#ai-gateway">AI Gateway</DisclosureNav.Link>
									</DisclosureNav.Item>
								</DisclosureNav.List>
							</section>
							<section aria-labelledby="mega-connect">
								<Typography.H6 id="mega-connect" className="px-3">
									Connect
								</Typography.H6>
								<DisclosureNav.List>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#secure-tunnels">Secure Tunnels</DisclosureNav.Link>
									</DisclosureNav.Item>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#device-gateway">Device Gateway</DisclosureNav.Link>
									</DisclosureNav.Item>
								</DisclosureNav.List>
							</section>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Resources</DisclosureNav.Trigger>
						<DisclosureNav.Content className="w-64">
							<DisclosureNav.List>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#blog">Blog</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#changelog">Changelog</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#customers">Customers</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#community">Community</DisclosureNav.Link>
								</DisclosureNav.Item>
							</DisclosureNav.List>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
				<DisclosureNav.Viewport />
			</DisclosureNav.Root>
		</PreviewCanvas>
	);
}

export function TopLevelLinksExample() {
	return (
		<PreviewCanvas className="min-h-64 items-start">
			<DisclosureNav.Root aria-label="Workspace">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#endpoints" current>
							Endpoints
						</DisclosureNav.Link>
						<DisclosureNav.Trigger aria-label="More endpoint pages" />
						<DisclosureNav.Content className="w-56">
							<DisclosureNav.List>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#cloud-endpoints">Cloud endpoints</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#agent-endpoints">Agent endpoints</DisclosureNav.Link>
								</DisclosureNav.Item>
							</DisclosureNav.List>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#domains">Domains</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		</PreviewCanvas>
	);
}

export function RouterLinksExample() {
	// Why hash links: the example stays on its own page in the docs frame.
	const { hash } = useLocation();
	return (
		<PreviewCanvas className="min-h-16 items-start">
			<DisclosureNav.Root aria-label="Docs">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Link asChild current={hash !== "#sidebar"}>
							<Link to="#disclosure-nav">Disclosure Nav</Link>
						</DisclosureNav.Link>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link asChild current={hash === "#sidebar"}>
							<Link to="#sidebar">Sidebar</Link>
						</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		</PreviewCanvas>
	);
}

export function MobileExample() {
	return (
		// Why overflow-x-visible: a scroll box around the nav would clip its overlay.
		<PreviewCanvas className="min-h-96 items-start overflow-x-visible">
			<header className="flex w-full items-center justify-between gap-4">
				<span className="text-strong font-medium">ngrok</span>
				<DisclosureNav.Root aria-label="Main">
					<DisclosureNav.ListTrigger aria-label="Site navigation" />
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content className="w-56">
								<DisclosureNav.List>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
									</DisclosureNav.Item>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#secure-tunnels">Secure Tunnels</DisclosureNav.Link>
									</DisclosureNav.Item>
								</DisclosureNav.List>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger>Resources</DisclosureNav.Trigger>
							<DisclosureNav.Content align="center" className="w-72">
								<DisclosureNav.List>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#blog">Blog</DisclosureNav.Link>
									</DisclosureNav.Item>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#changelog">Changelog</DisclosureNav.Link>
									</DisclosureNav.Item>
								</DisclosureNav.List>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
						</DisclosureNav.Item>
					</DisclosureNav.List>
					<DisclosureNav.Viewport />
				</DisclosureNav.Root>
			</header>
		</PreviewCanvas>
	);
}
