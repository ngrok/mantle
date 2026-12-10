import { CheckCircleIcon } from "@ngrok/mantle-icons/CheckCircle";
import { WarningIcon } from "@ngrok/mantle-icons/Warning";
import { WarningDiamondIcon } from "@ngrok/mantle-icons/WarningDiamond";
import { AppLayout } from "@ngrok/mantle/app-layout";
import { Button } from "@ngrok/mantle/button";
import { LineChart } from "@ngrok/mantle/line-chart";
import { ProgressDonut } from "@ngrok/mantle/progress";
import { SkipToMainLink } from "@ngrok/mantle/skip-to-main-link";
import { Table } from "@ngrok/mantle/table";
import type { ReactNode } from "react";

const HISTORY_DAYS = 30;

/** How close a limit is to its cap. */
type LimitStatus = "good" | "approaching" | "reached";

/** One day of usage: the x value and the count the line reads. */
type DailyUsage = {
	day: Date;
	used: number;
};

/** One limit on the account, as the demo API returns it. */
type Limit = {
	id: string;
	name: string;
	status: LimitStatus;
	/** A second line under the status, such as when the limit last applied. */
	note?: string;
	used: number;
	cap: number;
	/** The last 30 days of usage, oldest first. A limit with no history shows no chart. */
	history?: ReadonlyArray<DailyUsage>;
	action?: "Upgrade" | "Request increase";
};

/** One section of the table. */
type LimitGroup = {
	name: string;
	limits: ReadonlyArray<Limit>;
};

/** Local midnight `days` before the demo's clock, so every load shows the same dates. */
function daysBefore(days: number): Date {
	return new Date(2026, 11, 10 - days);
}

/**
 * A 30-day history that runs from `start` to `end` with a small wobble. Why
 * no random source: the server and the browser must draw the same line.
 */
function history(start: number, end: number): ReadonlyArray<DailyUsage> {
	return Array.from({ length: HISTORY_DAYS }, (_, position) => {
		const progress = position / (HISTORY_DAYS - 1);
		// Why no wobble on the last day: the end dot is today's value, the number beside the chart.
		const wobble = progress === 1 ? 0 : Math.sin(position * 1.7) * 0.01 * end;
		return {
			day: daysBefore(HISTORY_DAYS - 1 - position),
			used: Math.round(start + (end - start) * progress + wobble),
		};
	});
}

/** Why a module constant: each `LineChart.Root` compares `data` by reference. */
const groups: ReadonlyArray<LimitGroup> = [
	{
		name: "Endpoints",
		limits: [
			{
				id: "cloud-endpoints",
				name: "Cloud endpoints",
				status: "good",
				note: "Last limited 5d ago",
				used: 2,
				cap: 3,
				action: "Upgrade",
			},
			{
				id: "endpoint-pool-size",
				name: "Endpoint pool size",
				status: "approaching",
				note: "Last limited 1d ago",
				used: 187,
				cap: 200,
				history: history(184, 187),
				action: "Request increase",
			},
		],
	},
	{
		name: "Domains & addresses",
		limits: [
			{ id: "domains", name: "Domains", status: "good", used: 3, cap: 100 },
			{
				id: "tcp-addresses",
				name: "TCP addresses",
				status: "approaching",
				used: 85,
				cap: 100,
				history: history(84, 85),
				action: "Request increase",
			},
		],
	},
	{
		name: "Traffic",
		limits: [
			{
				id: "tcp-connections",
				name: "Connections to TCP endpoints per month",
				status: "approaching",
				used: 4_200,
				cap: 5_000,
				history: history(2_600, 4_200),
			},
			{
				id: "https-connections",
				name: "Connections to HTTP/S endpoints per month",
				status: "reached",
				note: "Until in 5d",
				used: 20_000,
				cap: 20_000,
				history: history(15_500, 20_000),
			},
		],
	},
];

/** `4.2K`, `20K`, `187`: the magnitude a reader compares down the column. */
const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact" });

const statusLabels = {
	good: "Good",
	approaching: "Approaching limit",
	reached: "Limit reached",
} as const satisfies Record<LimitStatus, string>;

/** The icon per status. A shape per status, so the status never reads as a color alone. */
const statusIcons = {
	good: <CheckCircleIcon className="text-success-600 size-4 shrink-0" />,
	approaching: <WarningDiamondIcon className="text-warning-600 size-4 shrink-0" />,
	reached: <WarningIcon className="text-danger-600 size-4 shrink-0" />,
} as const satisfies Record<LimitStatus, ReactNode>;

/** The color of the sparkline and the donut per status. A good limit shows no chart. */
const statusColors = {
	good: { chart: "success", donut: "text-success-600" },
	approaching: { chart: "warning", donut: "text-warning-600" },
	reached: { chart: "danger", donut: "text-danger-600" },
} as const satisfies Record<LimitStatus, { chart: string; donut: string }>;

/**
 * The 30-day usage of one limit, measured against its cap. The hidden `YAxis`
 * runs the range from `0` to the cap, so the line's height reads as a share
 * of the limit, and the dashed reference line is the cap itself.
 */
function UsageSparkline({ limit }: { limit: Limit & { history: ReadonlyArray<DailyUsage> } }) {
	return (
		<LineChart.Root
			data={limit.history}
			xKey="day"
			mode="static"
			aria-label={`${limit.name}, last 30 days, against a limit of ${compactNumber.format(limit.cap)}`}
			className="aspect-auto h-6 w-20"
		>
			<LineChart.YAxis domain={[0, limit.cap]} hidden />
			<LineChart.ReferenceLine y={limit.cap} />
			<LineChart.Line
				dataKey="used"
				label="Used"
				color={statusColors[limit.status].chart}
				markers="last"
			/>
		</LineChart.Root>
	);
}

/** One limit's row: name, status, usage with its trend and its share, and the action. */
function LimitRow({ limit }: { limit: Limit }) {
	const { history: usage } = limit;
	return (
		<Table.Row>
			<Table.Cell className="text-strong">{limit.name}</Table.Cell>
			<Table.Cell>
				<div className="flex items-start gap-2">
					{statusIcons[limit.status]}
					<div className="flex flex-col">
						<span>{statusLabels[limit.status]}</span>
						{limit.note != null && <span className="text-muted text-xs">{limit.note}</span>}
					</div>
				</div>
			</Table.Cell>
			<Table.Cell>
				<div className="flex items-center justify-end gap-3">
					{usage != null && <UsageSparkline limit={{ ...limit, history: usage }} />}
					<span className="tabular-nums">
						{compactNumber.format(limit.used)} <span className="text-muted">of</span>{" "}
						{compactNumber.format(limit.cap)}
					</span>
					<ProgressDonut.Root
						aria-label={`${limit.name} used`}
						value={limit.used}
						max={limit.cap}
						className="size-4 shrink-0"
						strokeWidth="0.1875rem"
					>
						<ProgressDonut.Indicator className={statusColors[limit.status].donut} />
					</ProgressDonut.Root>
				</div>
			</Table.Cell>
			<Table.Cell className="text-right">
				{limit.action == null ? (
					<span className="text-muted">None</span>
				) : (
					<Button type="button" appearance="link" intent="accent">
						{limit.action}
					</Button>
				)}
			</Table.Cell>
		</Table.Row>
	);
}

/**
 * The recipe: the account's limits by section, each with its status, its use
 * against the cap, and a 30-day sparkline for the limits that are close.
 */
export function UsageAndLimitsPage() {
	return (
		<div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-6">
			<h1 className="text-strong text-2xl font-medium">Usage & limits</h1>
			<Table.Root>
				<Table.Element>
					<Table.Head>
						<Table.Row>
							<Table.Header>Limit</Table.Header>
							<Table.Header width="fit">Status</Table.Header>
							<Table.Header width="fit" className="text-right">
								Usage
							</Table.Header>
							<Table.Header width="fit" className="text-right">
								Action
							</Table.Header>
						</Table.Row>
					</Table.Head>
					{groups.map((group) => (
						<Table.Body key={group.name}>
							<Table.Row>
								<Table.Header scope="rowgroup" colSpan={4} className="text-strong">
									{group.name}
								</Table.Header>
							</Table.Row>
							{group.limits.map((limit) => (
								<LimitRow key={limit.id} limit={limit} />
							))}
						</Table.Body>
					))}
				</Table.Element>
			</Table.Root>
		</div>
	);
}

/**
 * The framed preview: the limits page inside an app shell. Renders as an
 * entire framed-preview document (see preview-registry.ts), so it pins itself
 * with `fixed inset-0` and owns the `Main` landmark.
 */
export function UsageAndLimitsDemo() {
	return (
		<AppLayout.Root className="fixed inset-0">
			<SkipToMainLink />
			<AppLayout.Workspace>
				<AppLayout.Content>
					<AppLayout.Header>
						<p className="text-strong text-sm font-medium">Usage & limits</p>
					</AppLayout.Header>
					<AppLayout.Body>
						<UsageAndLimitsPage />
					</AppLayout.Body>
				</AppLayout.Content>
			</AppLayout.Workspace>
		</AppLayout.Root>
	);
}
