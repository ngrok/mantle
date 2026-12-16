import { Field } from "@ngrok/mantle/field";
import { NumberInput } from "@ngrok/mantle/input";
import { useState } from "react";

import { PreviewCanvas } from "~/components/preview-canvas";

function Replicas() {
	const [replicas, setReplicas] = useState<number | null>(3);

	return (
		<Field.Item className="max-w-40" name="replicas">
			<Field.Label>Replicas</Field.Label>
			<Field.Control>
				<NumberInput min={1} max={10} value={replicas} onValueChange={setReplicas} />
			</Field.Control>
		</Field.Item>
	);
}

function RateLimit() {
	const [limit, setLimit] = useState<number | null>(null);

	return (
		<Field.Item className="max-w-56" name="rate-limit">
			<Field.Label>Requests per minute</Field.Label>
			<Field.Control>
				<NumberInput min={1} placeholder="No limit" value={limit} onValueChange={setLimit} />
			</Field.Control>
			<Field.Description>{limit == null ? "No limit" : `${limit} per minute`}</Field.Description>
		</Field.Item>
	);
}

/** The first example on the Number Input docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas>
			<Replicas />
		</PreviewCanvas>
	);
}

/** The "Range and step" example on the Number Input docs page. */
export function RangeAndStepExample() {
	return (
		<PreviewCanvas>
			<Field.Item className="max-w-40" name="timeout">
				<Field.Label>Timeout (seconds)</Field.Label>
				<Field.Control>
					<NumberInput defaultValue={30} min={5} max={300} step={5} />
				</Field.Control>
				<Field.Description>From 5 to 300, in steps of 5.</Field.Description>
			</Field.Item>
		</PreviewCanvas>
	);
}

/** The "An empty value" example on the Number Input docs page. */
export function EmptyValueExample() {
	return (
		<PreviewCanvas>
			<RateLimit />
		</PreviewCanvas>
	);
}

/** The "Validation" example on the Number Input docs page. */
export function ValidationExample() {
	return (
		<PreviewCanvas>
			<Field.Item className="max-w-40" name="port">
				<Field.Label>Port</Field.Label>
				<Field.Control>
					<NumberInput defaultValue={70000} validation="error" />
				</Field.Control>
				<Field.Errors messages={["Use a port from 1 to 65535."]} />
			</Field.Item>
		</PreviewCanvas>
	);
}
