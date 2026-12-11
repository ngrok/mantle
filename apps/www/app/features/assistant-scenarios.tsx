import { IconButton } from "@ngrok/mantle/button";
import { DropdownMenu } from "@ngrok/mantle/dropdown-menu";
import { Tooltip } from "@ngrok/mantle/tooltip";
import { FlaskIcon } from "@ngrok/mantle-icons/Flask";
import { Fragment } from "react";
import type { ChatPermission } from "~/features/chat";
import { resetMockAccount } from "~/features/chat-mock";
import { useChatSession } from "~/features/chat-view";

/** One state the demo can show: the prompt that reaches it, at a permission level. */
type Scenario = {
	label: string;
	/** The message the scenario sends. The mock matches its words to a scenario. */
	prompt: string;
	permission: ChatPermission;
};

export const scenarioGroups: ReadonlyArray<{ label: string; scenarios: ReadonlyArray<Scenario> }> =
	[
		{
			label: "Answers",
			scenarios: [
				{
					label: "Read the account",
					prompt: "Give me an overview of my account",
					permission: "ask",
				},
				{
					label: "A tool call fails",
					prompt: "How close am I to my plan limits?",
					permission: "ask",
				},
				{
					label: "The connection drops",
					prompt: "Give me an overview of my account, and disconnect partway",
					permission: "ask",
				},
			],
		},
		{
			label: "Changes",
			scenarios: [
				{
					label: "Ask before a change",
					prompt: "Help me lock down my endpoint",
					permission: "ask",
				},
				{
					label: "Auto makes a safe change",
					prompt: "Help me set up a stable domain for my app",
					permission: "auto",
				},
				{
					label: "Auto asks before a risky change",
					prompt: "Help me lock down my endpoint",
					permission: "auto",
				},
				{
					label: "Read only blocks a change",
					prompt: "Help me set up a stable domain for my app",
					permission: "read-only",
				},
			],
		},
		{
			label: "Limits",
			scenarios: [
				{
					label: "Near the daily limit, Pay-as-you-go",
					prompt: "Show the warning near the daily limit on Pay-as-you-go",
					permission: "ask",
				},
				{
					label: "Near the daily limit, Free",
					prompt: "Show the warning near the daily limit on the Free plan",
					permission: "ask",
				},
				{
					label: "Daily limit, Pay-as-you-go",
					prompt: "Show the daily limit on Pay-as-you-go",
					permission: "ask",
				},
				{
					label: "Daily limit, Free or Hobbyist",
					prompt: "Show the daily limit on the Free plan",
					permission: "ask",
				},
				{
					label: "Daily limit, contract",
					prompt: "Show the daily limit on a contract plan",
					permission: "ask",
				},
				{
					label: "Burst limit",
					prompt: "Show the burst limit",
					permission: "ask",
				},
			],
		},
		{
			label: "Refusals",
			scenarios: [
				{
					label: "Plan without the assistant",
					prompt: "Show the refusal for a plan without the assistant",
					permission: "ask",
				},
				{
					label: "Unpaid account",
					prompt: "Show the refusal for an unpaid account",
					permission: "ask",
				},
				{
					label: "Suspended account",
					prompt: "Show the refusal for a suspended account",
					permission: "ask",
				},
				{
					label: "Impersonating a user",
					prompt: "Show the refusal while impersonating a user",
					permission: "ask",
				},
				{
					label: "Conversation from another account",
					prompt: "Show the refusal for a conversation from another account",
					permission: "ask",
				},
				{
					label: "Conversation too long",
					prompt: "Show the refusal for a conversation that is too long",
					permission: "ask",
				},
				{
					label: "Answer ran out of time",
					prompt: "Show the refusal when the answer runs out of time",
					permission: "ask",
				},
				{
					label: "Assistant restarted",
					prompt: "Show the refusal when the assistant restarts",
					permission: "ask",
				},
			],
		},
	];

/**
 * The demo's list of every state the assistant can reach. A pick starts a new
 * conversation at the scenario's permission level and sends its prompt. A real
 * assistant has no use for it, so the recipe leaves it out.
 *
 * @example
 * ```tsx
 * <AppLayout.HeaderActions>
 *   <ScenarioMenu />
 *   <NewConversationButton />
 * </AppLayout.HeaderActions>
 * ```
 */
export function ScenarioMenu({
	onSend,
}: {
	/** Runs after a scenario sends its message. The assistant's page opens the side panel here. */
	onSend?: () => void;
}) {
	const chat = useChatSession();

	return (
		<DropdownMenu.Root>
			<Tooltip.Root>
				<Tooltip.Trigger asChild>
					<DropdownMenu.Trigger asChild>
						<IconButton
							type="button"
							appearance="ghost"
							intent="neutral"
							size="sm"
							icon={<FlaskIcon />}
							label="Scenarios"
						/>
					</DropdownMenu.Trigger>
				</Tooltip.Trigger>
				<Tooltip.Content>Scenarios</Tooltip.Content>
			</Tooltip.Root>
			<DropdownMenu.Content align="end" className="w-72">
				{scenarioGroups.map((group, index) => (
					<Fragment key={group.label}>
						{index > 0 && <DropdownMenu.Separator />}
						<DropdownMenu.Group>
							<DropdownMenu.Label className="text-muted text-xs font-normal">
								{group.label}
							</DropdownMenu.Label>
							{group.scenarios.map((scenario) => (
								<DropdownMenu.Item
									key={scenario.label}
									onSelect={() => {
										// Why a new account: each scenario starts from the same limits and changes.
										chat.reset({ account: true });
										resetMockAccount();
										chat.setPermission(scenario.permission);
										chat.send({ text: scenario.prompt, permission: scenario.permission });
										onSend?.();
									}}
								>
									{scenario.label}
								</DropdownMenu.Item>
							))}
						</DropdownMenu.Group>
					</Fragment>
				))}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	);
}
