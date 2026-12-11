import { Anchor } from "@ngrok/mantle/anchor";
import { HoverCard } from "@ngrok/mantle/hover-card";
import { Icon } from "@ngrok/mantle/icon";
import { CalendarIcon } from "@ngrok/mantle-icons/Calendar";
import { ShrimpIcon } from "@ngrok/mantle-icons/Shrimp";

import { PreviewCanvas } from "~/components/preview-canvas";

/** The first example on the Hover Card docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas className="min-h-160 gap-2">
			<HoverCard.Root>
				<HoverCard.Trigger asChild>
					<Anchor href="https://github.com/ngrok/mantle" target="_top">
						Open hover card
					</Anchor>
				</HoverCard.Trigger>
				<HoverCard.Content className="w-80">
					<div className="flex justify-between between:me-4">
						<div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-pink-300">
							<Icon svg={<ShrimpIcon />} className="size-12" />
						</div>
						<div className="between:mbe-1">
							<h4 className="text-sm font-medium">@ngrok/mantle</h4>
							<p className="text-sm">The Design System – created and maintained by @ngrok.</p>
							<div className="flex items-center pt-2">
								<Icon svg={<CalendarIcon />} className="mr-2 h-4 w-4 opacity-70" />{" "}
								<span className="text-muted text-xs">Joined November 2023</span>
							</div>
						</div>
					</div>
				</HoverCard.Content>
			</HoverCard.Root>
		</PreviewCanvas>
	);
}

/** The "Arrow" example on the Hover Card docs page. */
export function ArrowExample() {
	return (
		<PreviewCanvas className="min-h-160 gap-2">
			<HoverCard.Root>
				<HoverCard.Trigger asChild>
					<Anchor href="https://github.com/ngrok/mantle" target="_top">
						@ngrok/mantle
					</Anchor>
				</HoverCard.Trigger>
				<HoverCard.Content className="w-64">
					<HoverCard.Arrow />
					<p className="text-sm">The Design System – created and maintained by @ngrok.</p>
				</HoverCard.Content>
			</HoverCard.Root>
		</PreviewCanvas>
	);
}
