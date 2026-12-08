import { cx } from "@ngrok/mantle/cx";
import { CheckCircleIcon } from "@ngrok/mantle-icons/CheckCircle";
import { XCircleIcon } from "@ngrok/mantle-icons/XCircle";
import type { ReactNode } from "react";

/**
 * The "Do and don't" lists of a docs page, side by side from the `sm`
 * breakpoint. A page with one list gives it the full width. The docs build writes its children from the component's `@do`
 * and `@dont` JSDoc tags, so a page writes only `<DosAndDonts />`.
 *
 * @example
 * ```mdx
 * ## Do and don't
 *
 * <DosAndDonts />
 * ```
 */
function DosAndDonts({ children }: { children: ReactNode }) {
	return (
		<div data-slot="dos-and-donts" className="mb-8 grid gap-4 sm:auto-cols-fr sm:grid-flow-col">
			{children}
		</div>
	);
}

/** One column of rules, with its heading. */
function RuleList({
	children,
	icon,
	title,
	className,
}: {
	children: ReactNode;
	icon: ReactNode;
	title: string;
	className: string;
}) {
	return (
		<section
			className={cx(
				"rounded-lg border border-t-4 border-card bg-card p-4 [&_li]:mt-2 [&_ul]:mb-0 [&_ul]:pl-5",
				className,
			)}
		>
			<h3 className="flex items-center gap-1.5 text-sm font-medium text-strong">
				{icon}
				<span>{title}</span>
			</h3>
			{children}
		</section>
	);
}

/** The rules to follow. */
function DoList({ children }: { children: ReactNode }) {
	return (
		<RuleList
			className="border-t-success-600"
			icon={<CheckCircleIcon className="size-5 text-success-600" />}
			title="Do"
		>
			{children}
		</RuleList>
	);
}

/** The habits from other UI libraries that mantle does not follow. */
function DontList({ children }: { children: ReactNode }) {
	return (
		<RuleList
			className="border-t-danger-600"
			icon={<XCircleIcon className="size-5 text-danger-600" />}
			title="Don't"
		>
			{children}
		</RuleList>
	);
}

export {
	//,
	DoList,
	DontList,
	DosAndDonts,
};
