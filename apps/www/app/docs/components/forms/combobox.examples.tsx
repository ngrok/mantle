import { Button } from "@ngrok/mantle/button";
import { Combobox } from "@ngrok/mantle/combobox";
import { Field, toErrorMessages } from "@ngrok/mantle/field";
import { Switch } from "@ngrok/mantle/switch";
import { useState } from "react";
import { CirclesThreePlusDuotoneIcon } from "@ngrok/mantle-icons/CirclesThreePlusDuotone";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";

import { PreviewCanvas } from "~/components/preview-canvas";

export const formSchema = z.object({
	region: z.string().min(1, "Choose a region."),
});

export function TanStackFormExample() {
	const defaultValues = {
		region: "",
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
			<form.Field name="region">
				{(field) => (
					<Field.Item name={field.name}>
						<Field.Label>Region</Field.Label>
						<Combobox.Root
							value={field.state.value}
							onValueChange={(value) => {
								field.handleChange(value);
							}}
						>
							<Field.Control>
								<Combobox.Input onBlur={field.handleBlur} placeholder="Choose a region..." />
							</Field.Control>
							<Combobox.Content>
								<Combobox.Item value="us-east-1">US East</Combobox.Item>
								<Combobox.Item value="us-west-2">US West</Combobox.Item>
								<Combobox.Item value="eu-west-1">EU West</Combobox.Item>
							</Combobox.Content>
						</Combobox.Root>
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

const domains = ["acme.ngrok.app", "acme.ngrok.dev", "acme.ngrok.io"];

/** The first example on the Combobox docs page. */
export function OverviewExample() {
	const [query, setQuery] = useState("");
	const matches = domains.filter((domain) => domain.includes(query.toLowerCase()));
	return (
		<PreviewCanvas className="min-h-160">
			<Field.Item name="subdomain" className="max-w-96">
				<Field.Label>Subdomain</Field.Label>
				<Combobox.Root onInputValueChange={setQuery}>
					<Field.Control>
						<Combobox.Input placeholder="Choose an ngrok subdomain..." />
					</Field.Control>
					<Combobox.Content>
						<Combobox.Group>
							<Combobox.GroupLabel>Available domains</Combobox.GroupLabel>
							{matches.map((domain) => (
								<Combobox.Item key={domain} value={domain} />
							))}
						</Combobox.Group>
					</Combobox.Content>
				</Combobox.Root>
				<Field.Description>Start typing to filter available domains.</Field.Description>
			</Field.Item>
		</PreviewCanvas>
	);
}

/** The "Without helper text" example on the Combobox docs page. */
export function WithoutHelperTextExample() {
	return (
		<PreviewCanvas className="min-h-160 gap-2">
			<Field.Item name="subdomain-standalone" className="max-w-96">
				<Field.Label>Subdomain</Field.Label>
				<Combobox.Root>
					<Field.Control>
						<Combobox.Input />
					</Field.Control>
					<Combobox.Content>
						<Combobox.Group>
							<Combobox.GroupLabel>Choose an ngrok subdomain</Combobox.GroupLabel>
							<Combobox.Item value="https://" disabled>
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.app">
								<CirclesThreePlusDuotoneIcon className="text-accent-600" />
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.dev">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.io">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.free">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.pizza">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.ninja">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.wtf">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.biz">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.online">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.space">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.tld0">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.tld1">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.tld2">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.tld3">
								<Combobox.ItemValue />
							</Combobox.Item>
							<Combobox.Item value="https://${random}.ngrok.tld4">
								<Combobox.ItemValue />
							</Combobox.Item>
						</Combobox.Group>
						<Combobox.Separator />
						<Combobox.Item>
							Sit dolor enim eiusmod nulla nostrud officia in magna deserunt ut ex veniam cillum.
						</Combobox.Item>
					</Combobox.Content>
				</Combobox.Root>
			</Field.Item>
		</PreviewCanvas>
	);
}

/** The "With TanStack Form" example on the Combobox docs page. */
export function WithTanstackFormExample() {
	return (
		<PreviewCanvas className="min-h-160 w-full">
			<TanStackFormExample />
		</PreviewCanvas>
	);
}

/** The "Polymorphism" example on the Combobox docs page. */
export function PolymorphismExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<Combobox.Root>
				<Combobox.Input placeholder="Search links..." />
				<Combobox.Content>
					<Combobox.Item value="Dashboard" asChild>
						<a href="#dashboard">Dashboard</a>
					</Combobox.Item>
					<Combobox.Item value="Settings" asChild>
						<a href="#settings">Settings</a>
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>
		</PreviewCanvas>
	);
}

const releases = ["v1.4.0", "v1.3.2", "v1.3.1", "v1.3.0", "v1.2.0", "v1.1.0"];

/** The "With a footer" example on the Combobox docs page. */
export function WithAFooterExample() {
	const [showAll, setShowAll] = useState(false);
	const [count, setCount] = useState(3);
	const shown = releases.slice(0, showAll ? releases.length : count);
	return (
		<PreviewCanvas className="min-h-160">
			<Field.Item name="release" className="max-w-96">
				<Field.Label>Release</Field.Label>
				<Combobox.Root>
					<Field.Control>
						<Combobox.Input placeholder="Search releases..." />
					</Field.Control>
					<Combobox.Content>
						{shown.map((release) => (
							<Combobox.Item key={release} value={release} />
						))}
						<Combobox.ContentFooter className="flex items-center justify-between gap-2 p-2">
							<div className="flex items-center gap-2 text-sm">
								<Switch id="show-all-releases" checked={showAll} onCheckedChange={setShowAll} />
								<label htmlFor="show-all-releases">Show all releases</label>
							</div>
							<Button
								type="button"
								appearance="ghost"
								intent="accent"
								disabled={showAll || count >= releases.length}
								onClick={() => setCount((current) => current + 3)}
							>
								Load more
							</Button>
						</Combobox.ContentFooter>
					</Combobox.Content>
				</Combobox.Root>
			</Field.Item>
		</PreviewCanvas>
	);
}

const integrations = ["GitHub", "Stripe"];

/** The "Free-text entry" example on the Combobox docs page. */
export function FreeTextEntryExample() {
	const [integration, setIntegration] = useState("");
	const matches = integrations.filter((name) =>
		name.toLowerCase().includes(integration.toLowerCase()),
	);
	return (
		<PreviewCanvas className="min-h-160">
			<form
				className="flex items-end gap-2"
				onSubmit={(event) => {
					event.preventDefault();
					window.alert(`Submitted: ${integration}`);
				}}
			>
				<Field.Item name="integration">
					<Field.Label>Integration</Field.Label>
					<Combobox.Root inputValue={integration} onInputValueChange={setIntegration}>
						<Field.Control>
							<Combobox.Input
								autoSelect={false}
								placeholder="Type or pick a name..."
								onKeyDown={(event) => {
									const hasActiveOption =
										event.currentTarget.getAttribute("aria-activedescendant") != null;
									// Why 229: Safari ends composition before keydown, so only keyCode 229 marks the confirming Enter.
									// oxlint-disable-next-line typescript/no-deprecated -- Why: no other field marks a Safari IME confirm.
									const composing = event.nativeEvent.isComposing || event.keyCode === 229;
									if (event.key === "Enter" && !composing && !hasActiveOption) {
										event.preventDefault();
										event.currentTarget.form?.requestSubmit();
									}
								}}
							/>
						</Field.Control>
						<Combobox.Content>
							{matches.map((name) => (
								<Combobox.Item key={name} value={name} />
							))}
						</Combobox.Content>
					</Combobox.Root>
				</Field.Item>
				<Button type="submit" appearance="filled" intent="neutral">
					Add
				</Button>
			</form>
		</PreviewCanvas>
	);
}
