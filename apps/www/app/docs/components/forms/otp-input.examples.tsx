import { Button } from "@ngrok/mantle/button";
import { Field, toErrorMessages } from "@ngrok/mantle/field";
import { OtpInput, REGEXP_ONLY_CHARS, REGEXP_ONLY_DIGITS } from "@ngrok/mantle/otp-input";
import { useForm } from "@tanstack/react-form";
import { useRef, useState } from "react";
import { z } from "zod";

import { PreviewCanvas } from "~/components/preview-canvas";

export const formSchema = z.object({
	code: z.string().length(6, "Enter the 6-digit code."),
});

export function TanStackFormExample() {
	const defaultValues = {
		code: "",
	};
	const form = useForm({
		defaultValues,
		validators: {
			onSubmit: formSchema,
		},
		onSubmit: ({ value }) => {
			window.alert(`Submitted: ${JSON.stringify(value, null, 2)}`);
		},
	});

	return (
		<form
			className="w-full max-w-sm between:mbe-4"
			onSubmit={(event) => {
				event.preventDefault();
				event.stopPropagation();
				void form.handleSubmit();
			}}
		>
			<form.Field name="code">
				{(field) => (
					<Field.Item name={field.name}>
						<Field.Label>Verification code</Field.Label>
						<Field.Control>
							<OtpInput.Root
								value={field.state.value}
								onBlur={field.handleBlur}
								onChange={field.handleChange}
								maxLength={6}
								pattern={REGEXP_ONLY_DIGITS}
							>
								<OtpInput.Group>
									<OtpInput.Slot index={0} />
									<OtpInput.Slot index={1} />
									<OtpInput.Slot index={2} />
									<OtpInput.Slot index={3} />
									<OtpInput.Slot index={4} />
									<OtpInput.Slot index={5} />
								</OtpInput.Group>
							</OtpInput.Root>
						</Field.Control>
						<Field.Errors messages={toErrorMessages(field.state.meta.errors)} />
					</Field.Item>
				)}
			</form.Field>
			<Button type="submit" appearance="filled" intent="neutral">
				Submit
			</Button>
		</form>
	);
}

/** The first example on the OTP Input docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas>
			<Field.Item className="w-fit" name="otp">
				<Field.Label>Verification code</Field.Label>
				<Field.Control>
					<OtpInput.Root maxLength={6}>
						<OtpInput.Group>
							<OtpInput.Slot index={0} />
							<OtpInput.Slot index={1} />
							<OtpInput.Slot index={2} />
							<OtpInput.Slot index={3} />
							<OtpInput.Slot index={4} />
							<OtpInput.Slot index={5} />
						</OtpInput.Group>
					</OtpInput.Root>
				</Field.Control>
				<Field.Description>Enter the 6-digit code we emailed you.</Field.Description>
			</Field.Item>
		</PreviewCanvas>
	);
}

/** The "Without a Field" example on the OTP Input docs page. */
export function WithoutAFieldExample() {
	return (
		<PreviewCanvas>
			<OtpInput.Root aria-label="Verification code" maxLength={6}>
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
				</OtpInput.Group>
				<OtpInput.Separator />
				<OtpInput.Group>
					<OtpInput.Slot index={3} />
					<OtpInput.Slot index={4} />
					<OtpInput.Slot index={5} />
				</OtpInput.Group>
			</OtpInput.Root>
		</PreviewCanvas>
	);
}

/** The "With TanStack Form" example on the OTP Input docs page. */
export function WithTanstackFormExample() {
	return (
		<PreviewCanvas className="w-full">
			<TanStackFormExample />
		</PreviewCanvas>
	);
}

/** The "Single group" example on the OTP Input docs page. */
export function SingleGroupExample() {
	return (
		<PreviewCanvas>
			<OtpInput.Root aria-label="Verification code" maxLength={4}>
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
					<OtpInput.Slot index={3} />
				</OtpInput.Group>
			</OtpInput.Root>
		</PreviewCanvas>
	);
}

/** The "Digits only" example on the OTP Input docs page. */
export function DigitsOnlyExample() {
	return (
		<PreviewCanvas>
			<OtpInput.Root aria-label="Verification code" maxLength={6} pattern={REGEXP_ONLY_DIGITS}>
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
					<OtpInput.Slot index={3} />
					<OtpInput.Slot index={4} />
					<OtpInput.Slot index={5} />
				</OtpInput.Group>
			</OtpInput.Root>
		</PreviewCanvas>
	);
}

/** The sample codes that the "Pasted and suggested codes" demo inserts. */
const suggestedCodes = [
	{ label: "Keyboard suggestion", text: "BCDF-GHJK" },
	{ label: "Code with spaces", text: "BCDF GHJK" },
	{ label: "Lowercase code", text: "bcdf-ghjk" },
] as const;

/** The "Pasted and suggested codes" example on the OTP Input docs page. */
export function PastedAndSuggestedCodesExample() {
	const inputRef = useRef<HTMLInputElement>(null);
	const [value, setValue] = useState("");
	const [arrival, setArrival] = useState("Nothing yet");

	/** Inserts `text` over the whole code as one `insertText` input, as a phone keyboard suggestion does. */
	const suggest = (text: string) => {
		const input = inputRef.current;
		if (input == null) {
			return;
		}
		input.focus();
		input.setSelectionRange(0, input.value.length);
		setArrival(`One insertText input of "${text}"`);
		// Why `execCommand`: it sends the whole text as one input, not a paste, as a keyboard suggestion does.
		// oxlint-disable-next-line typescript/no-deprecated -- Why: no other API sends a real `insertText` input.
		document.execCommand("insertText", false, text);
	};

	const copy = async () => {
		try {
			await navigator.clipboard.writeText("BCDF-GHJK");
			setArrival("Copied BCDF-GHJK. Paste it into the code with Ctrl+V or ⌘V.");
		} catch {
			setArrival("Your browser blocked the copy. Select BCDF-GHJK on this page and copy it.");
		}
		inputRef.current?.focus();
	};

	return (
		<PreviewCanvas>
			<div className="flex w-full max-w-md flex-col items-center gap-4">
				{/* Why `max-sm:w-7`: eight 40px slots do not fit the preview on a 320px screen. */}
				<OtpInput.Root
					ref={inputRef}
					aria-label="Device code"
					inputMode="text"
					maxLength={8}
					pattern={REGEXP_ONLY_CHARS}
					value={value}
					// The device page shows the code in capitals, so the demo uppercases it.
					onChange={(next) => setValue(next.toUpperCase())}
					onPaste={(event) => {
						setArrival(`A paste of "${event.clipboardData.getData("text/plain")}"`);
					}}
				>
					<OtpInput.Group>
						<OtpInput.Slot className="max-sm:w-7" index={0} />
						<OtpInput.Slot className="max-sm:w-7" index={1} />
						<OtpInput.Slot className="max-sm:w-7" index={2} />
						<OtpInput.Slot className="max-sm:w-7" index={3} />
					</OtpInput.Group>
					<OtpInput.Separator />
					<OtpInput.Group>
						<OtpInput.Slot className="max-sm:w-7" index={4} />
						<OtpInput.Slot className="max-sm:w-7" index={5} />
						<OtpInput.Slot className="max-sm:w-7" index={6} />
						<OtpInput.Slot className="max-sm:w-7" index={7} />
					</OtpInput.Group>
				</OtpInput.Root>
				<div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Sample codes">
					{suggestedCodes.map(({ label, text }) => (
						<Button
							key={text}
							type="button"
							appearance="outlined"
							intent="neutral"
							onClick={() => suggest(text)}
						>
							<span>
								{label}: <code translate="no">{text}</code>
							</span>
						</Button>
					))}
					<Button type="button" appearance="outlined" intent="neutral" onClick={() => void copy()}>
						<span>
							Copy <code translate="no">BCDF-GHJK</code> to paste
						</span>
					</Button>
					<Button
						type="button"
						appearance="ghost"
						intent="neutral"
						onClick={() => {
							setValue("");
							setArrival("Nothing yet");
						}}
					>
						Clear
					</Button>
				</div>
				<output aria-live="polite" className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
					<span className="text-muted">Arrived as</span>
					<span>{arrival}</span>
					<span className="text-muted">Value</span>
					<code translate="no">{value === "" ? "(empty)" : value}</code>
				</output>
			</div>
		</PreviewCanvas>
	);
}

/** The "Disabled" example on the OTP Input docs page. */
export function DisabledExample() {
	return (
		<PreviewCanvas>
			<OtpInput.Root aria-label="Verification code" maxLength={6} disabled>
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
				</OtpInput.Group>
				<OtpInput.Separator />
				<OtpInput.Group>
					<OtpInput.Slot index={3} />
					<OtpInput.Slot index={4} />
					<OtpInput.Slot index={5} />
				</OtpInput.Group>
			</OtpInput.Root>
		</PreviewCanvas>
	);
}

/** The "Validation" example on the OTP Input docs page. */
export function ValidationExample() {
	return (
		<PreviewCanvas className="flex-col gap-4">
			<OtpInput.Root aria-label="Verification code" maxLength={6} validation="error">
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
				</OtpInput.Group>
				<OtpInput.Separator />
				<OtpInput.Group>
					<OtpInput.Slot index={3} />
					<OtpInput.Slot index={4} />
					<OtpInput.Slot index={5} />
				</OtpInput.Group>
			</OtpInput.Root>
			<OtpInput.Root aria-label="Verification code" maxLength={6} validation="success">
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
				</OtpInput.Group>
				<OtpInput.Separator />
				<OtpInput.Group>
					<OtpInput.Slot index={3} />
					<OtpInput.Slot index={4} />
					<OtpInput.Slot index={5} />
				</OtpInput.Group>
			</OtpInput.Root>
			<OtpInput.Root aria-label="Verification code" maxLength={6} validation="warning">
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
				</OtpInput.Group>
				<OtpInput.Separator />
				<OtpInput.Group>
					<OtpInput.Slot index={3} />
					<OtpInput.Slot index={4} />
					<OtpInput.Slot index={5} />
				</OtpInput.Group>
			</OtpInput.Root>
		</PreviewCanvas>
	);
}

/** The "Polymorphism" example on the OTP Input docs page. */
export function PolymorphismExample() {
	return (
		<PreviewCanvas>
			<OtpInput.Root aria-label="Verification code" maxLength={6}>
				<OtpInput.Group>
					<OtpInput.Slot index={0} />
					<OtpInput.Slot index={1} />
					<OtpInput.Slot index={2} />
				</OtpInput.Group>
				<OtpInput.Separator asChild>
					<span aria-hidden>·</span>
				</OtpInput.Separator>
				<OtpInput.Group>
					<OtpInput.Slot index={3} />
					<OtpInput.Slot index={4} />
					<OtpInput.Slot index={5} />
				</OtpInput.Group>
			</OtpInput.Root>
		</PreviewCanvas>
	);
}
