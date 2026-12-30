import { Field } from "@ngrok/mantle/field";
import { SearchSelect } from "@ngrok/mantle/search-select";
import { useState } from "react";

import { PreviewCanvas } from "~/components/preview-canvas";

export const vaults = [
	{ id: "vault_1", name: "prod-deploy-keys", env: "Production" },
	{ id: "vault_2", name: "prod-database", env: "Production" },
	{ id: "vault_3", name: "staging-deploy-keys", env: "Staging" },
	{ id: "vault_4", name: "staging-database", env: "Staging" },
	{ id: "vault_5", name: "ci-runner-secrets", env: "Staging" },
];

/** The primary example on the SearchSelect docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<Field.Item name="vault" className="max-w-96">
				<Field.Label>Vault</Field.Label>
				<Field.Control>
					<SearchSelect.Root>
						<SearchSelect.Trigger>
							<SearchSelect.Input placeholder="Select a vault" />
							<SearchSelect.Clear />
						</SearchSelect.Trigger>
						<SearchSelect.Content>
							<SearchSelect.Group>
								<SearchSelect.GroupLabel>Production</SearchSelect.GroupLabel>
								<SearchSelect.Item value="vault_1">prod-deploy-keys</SearchSelect.Item>
								<SearchSelect.Item value="vault_2">prod-database</SearchSelect.Item>
							</SearchSelect.Group>
							<SearchSelect.Separator />
							<SearchSelect.Group>
								<SearchSelect.GroupLabel>Staging</SearchSelect.GroupLabel>
								<SearchSelect.Item value="vault_3">staging-deploy-keys</SearchSelect.Item>
								<SearchSelect.Item value="vault_4">staging-database</SearchSelect.Item>
							</SearchSelect.Group>
							<SearchSelect.Empty>No vaults match</SearchSelect.Empty>
						</SearchSelect.Content>
					</SearchSelect.Root>
				</Field.Control>
				<Field.Description>Type any part of a vault name to filter the list.</Field.Description>
			</Field.Item>
		</PreviewCanvas>
	);
}

/** The "Keywords" example on the SearchSelect docs page. */
export function KeywordsExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<SearchSelect.Root>
				<SearchSelect.Trigger className="max-w-96">
					<SearchSelect.Input aria-label="Vault" placeholder="Search by name or ID" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					{vaults.map((vault) => (
						<SearchSelect.Item key={vault.id} value={vault.id} keywords={[vault.id, vault.env]}>
							{vault.name}
						</SearchSelect.Item>
					))}
					<SearchSelect.Empty>No vaults match</SearchSelect.Empty>
				</SearchSelect.Content>
			</SearchSelect.Root>
		</PreviewCanvas>
	);
}

/** The "Controlled" example on the SearchSelect docs page. */
export function ControlledExample() {
	const [vault, setVault] = useState("vault_3");
	return (
		<PreviewCanvas className="min-h-160 flex-col items-start gap-2">
			<SearchSelect.Root value={vault} onValueChange={setVault}>
				<SearchSelect.Trigger className="max-w-96">
					<SearchSelect.Input aria-label="Vault" placeholder="Select a vault" />
					<SearchSelect.Clear />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					{vaults.map((item) => (
						<SearchSelect.Item key={item.id} value={item.id}>
							{item.name}
						</SearchSelect.Item>
					))}
				</SearchSelect.Content>
			</SearchSelect.Root>
			<p className="text-muted text-sm">Value: {vault === "" ? "none" : vault}</p>
		</PreviewCanvas>
	);
}
