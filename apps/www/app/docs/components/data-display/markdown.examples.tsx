import { PreviewCanvas } from "~/components/preview-canvas";
import {
	BurstAnswerDemo,
	FootnotesDemo,
	MathDemo,
	StaticAnswerDemo,
	StreamingAnswerDemo,
} from "~/features/markdown-demos";

/** The first example on the Markdown docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas className="items-start">
			<StreamingAnswerDemo />
		</PreviewCanvas>
	);
}

/** The "Text that arrives in bursts" example on the Markdown docs page. */
export function BurstExample() {
	return (
		<PreviewCanvas className="items-start">
			<BurstAnswerDemo />
		</PreviewCanvas>
	);
}

/** The "Complete answers" example on the Markdown docs page. */
export function CompleteAnswersExample() {
	return (
		<PreviewCanvas>
			<StaticAnswerDemo />
		</PreviewCanvas>
	);
}

/** The "Math" example on the Markdown docs page. */
export function MathExample() {
	return (
		<PreviewCanvas>
			<MathDemo />
		</PreviewCanvas>
	);
}

/** The "Footnotes" example on the Markdown docs page. */
export function FootnotesExample() {
	return (
		<PreviewCanvas className="items-start">
			<FootnotesDemo />
		</PreviewCanvas>
	);
}
