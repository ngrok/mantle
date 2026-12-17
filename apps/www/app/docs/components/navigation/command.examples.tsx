import { Command, MetaKey } from "@ngrok/mantle/command";
import { CalculatorIcon } from "@ngrok/mantle-icons/Calculator";
import { CalendarIcon } from "@ngrok/mantle-icons/Calendar";
import { NewspaperClippingIcon } from "@ngrok/mantle-icons/NewspaperClipping";
import { SmileyIcon } from "@ngrok/mantle-icons/Smiley";
import { TagIcon } from "@ngrok/mantle-icons/Tag";
import { UserIcon } from "@ngrok/mantle-icons/User";

import { CommandDialogDemo, CommandSearchTriggerDemo } from "~/features/command-demos";

import { PreviewCanvas } from "~/components/preview-canvas";

/** The first example on the Command docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas className="min-h-160 flex flex-col gap-6">
			<CommandSearchTriggerDemo />
		</PreviewCanvas>
	);
}

/** The "Inline palette" example on the Command docs page. */
export function InlinePaletteExample() {
	return (
		<PreviewCanvas className="min-h-160 flex flex-col gap-6">
			<Command.Root className="rounded-lg border border-dialog shadow-lg bg-dialog md:min-w-112.5">
				<Command.Input placeholder="Type a command or search..." />
				<Command.List>
					<Command.Empty>No results found.</Command.Empty>
					<Command.Group heading="Suggestions">
						<Command.Item>
							<CalendarIcon />
							<span>Calendar</span>
						</Command.Item>
						<Command.Item>
							<SmileyIcon />
							<span>Search emoji</span>
						</Command.Item>
						<Command.Item>
							<CalculatorIcon />
							<span>Calculator</span>
						</Command.Item>
					</Command.Group>
					<Command.Separator />
					<Command.Group heading="Settings">
						<Command.Item>
							<UserIcon />
							<span>Profile</span>
						</Command.Item>
					</Command.Group>
				</Command.List>
			</Command.Root>
		</PreviewCanvas>
	);
}

/** The "Items with a description" example on the Command docs page. */
export function ItemDescriptionExample() {
	return (
		<PreviewCanvas className="min-h-100 flex flex-col gap-6">
			<Command.Root className="rounded-lg border border-dialog shadow-lg bg-dialog md:min-w-112.5">
				<Command.Input placeholder="Search the blog..." />
				<Command.List>
					<Command.Empty>No results found.</Command.Empty>
					<Command.Group heading="Tags">
						<Command.Item icon={<TagIcon />}>Engineering</Command.Item>
					</Command.Group>
					<Command.Group heading="Posts">
						<Command.Item icon={<NewspaperClippingIcon />}>
							<span className="flex flex-col gap-1">
								<span className="font-medium">Shape traffic with Traffic Policy</span>
								<span className="text-muted text-xs">Jane Doe • Nov 12, 2026</span>
							</span>
						</Command.Item>
						<Command.Item icon={<NewspaperClippingIcon />}>
							<span className="flex flex-col gap-1">
								<span className="font-medium">Route model calls through the AI Gateway</span>
								<span className="text-muted text-xs">John Roe • Nov 3, 2026</span>
							</span>
						</Command.Item>
					</Command.Group>
				</Command.List>
			</Command.Root>
		</PreviewCanvas>
	);
}

/** The "Button trigger" example on the Command docs page. */
export function ButtonTriggerExample() {
	return (
		<PreviewCanvas className="min-h-160 flex flex-col gap-6">
			<CommandDialogDemo />
		</PreviewCanvas>
	);
}

/** The "MetaKey" example on the Command docs page. */
export function MetakeyExample() {
	return (
		<PreviewCanvas>
			{/* oxlint-disable-next-line ngrok/mantle-prefer-part -- Why: the example shows the markup of a custom metakey hint, so it renders the element. */}
			<kbd
				translate="no"
				className="bg-card-hover text-muted inline-flex h-5 items-center gap-1 rounded border border-card-muted px-1.5 font-mono text-[10px] font-medium"
			>
				<MetaKey /> K
			</kbd>
		</PreviewCanvas>
	);
}
