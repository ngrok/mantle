import {
	AutoThemeIcon,
	NgrokLettermarkIcon,
	NgrokWordmarkIcon,
	SortIcon,
	ThemeIcon,
	TrafficPolicyFileIcon,
} from "@ngrok/mantle/icons";
import { CheckCircleFillIcon } from "@ngrok/mantle-icons/CheckCircleFill";
import { WarningFillIcon } from "@ngrok/mantle-icons/WarningFill";
import { XCircleFillIcon } from "@ngrok/mantle-icons/XCircleFill";

import { Icon } from "@ngrok/mantle/icon";

import { PreviewCanvas } from "~/components/preview-canvas";

/** The first example on the Icons docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas className="gap-4">
			<SortIcon mode="time" direction="newest-to-oldest" />
			<ThemeIcon theme="system" />
			<AutoThemeIcon />
			<TrafficPolicyFileIcon />
			<NgrokLettermarkIcon />
			<NgrokWordmarkIcon />
		</PreviewCanvas>
	);
}

/** The "Color-coded icons" example on the Icons docs page. */
export function ColorCodedIconsExample() {
	return (
		<PreviewCanvas className="flex-col items-start gap-2">
			<p className="flex items-center gap-2">
				<Icon svg={<CheckCircleFillIcon />} className="text-success-600" />
				Online
			</p>
			<p className="flex items-center gap-2">
				<Icon svg={<WarningFillIcon />} className="text-warning-600" />
				Degraded
			</p>
			<p className="flex items-center gap-2">
				<Icon svg={<XCircleFillIcon />} className="text-danger-600" />
				Offline
			</p>
		</PreviewCanvas>
	);
}
