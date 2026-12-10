import { Button } from "@ngrok/mantle/button";
import { cx } from "@ngrok/mantle/cx";
import { Toast, makeToast } from "@ngrok/mantle/toast";
import { $cssProperties } from "@ngrok/mantle/types";
import { CopyIcon } from "@ngrok/mantle-icons/Copy";
import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import { useLocation } from "react-router";
import { copyMarkdown } from "./doc-actions";

/** The glyphs that mark each rule: a check for a Do, a cross for a Don't. */
const checkGlyph = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3 8.5l3 3 7-7' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`;
const crossGlyph = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 4l8 8M12 4l-8 8' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E")`;

/**
 * Returns the "Do and don't" section of a page's Markdown twin, titled with
 * the component name, so an agent prompt gets the rules with their context.
 */
function selectRules(markdown: string): string {
	const title = /^title:\s*(.+)$/m.exec(markdown)?.[1]?.trim();
	const start = markdown.search(/^## Do and don't$/m);
	if (start === -1) {
		return markdown;
	}
	const rest = markdown.slice(start);
	const end = rest.slice(3).search(/^## /m);
	const section = (end === -1 ? rest : rest.slice(0, end + 3)).trim();
	return title == null ? section : section.replace("## Do and don't", `## ${title}: do and don't`);
}

/** The one `ul` the docs build writes as the children of a rule list. */
function findList(children: ReactNode) {
	const [list] = Children.toArray(children).filter(
		isValidElement<{ children?: ReactNode; role?: string }>,
	);
	return list;
}

/**
 * The "Do and don't" rules of a docs page: the Do list above the Don't list,
 * each under a large colored heading. The docs build writes its children from
 * the component's `@do` and `@dont` JSDoc tags, so a page writes only
 * `<DosAndDonts />`. A toolbar copies the rules as Markdown. The `house` rules
 * on the agents page skip it: that page is about agents already and has no
 * "Do and don't" section to copy.
 *
 * @example
 * ```mdx
 * ## Do and don't
 *
 * <DosAndDonts />
 * ```
 */
function DosAndDonts({ children, house = false }: { children: ReactNode; house?: boolean }) {
	const { pathname } = useLocation();

	async function copyRules() {
		try {
			await copyMarkdown(`${pathname}.md`, selectRules);
			makeToast(
				<Toast.Root intent="success">
					<Toast.Icon />
					<Toast.Message>Copied the rules as Markdown</Toast.Message>
				</Toast.Root>,
			);
		} catch {
			makeToast(
				<Toast.Root intent="danger">
					<Toast.Icon />
					<Toast.Message>Failed to copy the rules</Toast.Message>
				</Toast.Root>,
			);
		}
	}

	return (
		<div data-slot="dos-and-donts" className="mb-8">
			{!house && (
				<div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
					<p className="m-0 text-xs text-muted [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-strong">
						Agents read these rules too, through <a href="/llms.txt">llms.txt</a> and{" "}
						<a href="/for-ai-agents#connect-over-mcp">the MCP</a>.
					</p>
					<Button
						appearance="ghost"
						intent="neutral"
						size="xs"
						icon={<CopyIcon />}
						onClick={copyRules}
						className="-mx-2"
					>
						Copy rules
					</Button>
				</div>
			)}
			{children}
		</div>
	);
}

/** One list of rules under its heading, with a mark on each rule. */
function RuleList({
	children,
	className,
	glyph,
	title,
}: {
	children: ReactNode;
	className: string;
	glyph: string;
	title: string;
}) {
	const list = findList(children);
	const count = Children.toArray(list?.props.children).filter(isValidElement).length;
	return (
		<section
			style={$cssProperties({ "--rule-glyph": glyph })}
			className={cx(
				"not-first:mt-8",
				"[&_ul]:m-0 [&_ul]:mt-0! [&_ul]:p-0",
				"[&_li]:relative [&_li]:mt-0 [&_li]:list-none [&_li]:py-3 [&_li]:pl-8 [&_li]:not-first:border-t [&_li]:not-first:border-card-muted",
				"[&_li]:before:absolute [&_li]:before:top-[calc(0.75rem+0.15em)] [&_li]:before:left-0 [&_li]:before:size-5 [&_li]:before:rounded-full [&_li]:before:content-['']",
				"[&_li]:after:absolute [&_li]:after:top-[calc(1rem+0.15em)] [&_li]:after:left-1 [&_li]:after:size-3 [&_li]:after:mask-(--rule-glyph) [&_li]:after:mask-contain [&_li]:after:mask-no-repeat [&_li]:after:content-['']",
				className,
			)}
		>
			<h3 className="m-0 flex items-baseline gap-2 border-b-2 pb-2 text-2xl font-medium tracking-tight">
				<span>{title}</span>{" "}
				<span className="text-xs font-normal tracking-normal text-muted tabular-nums">
					{`${count} ${count === 1 ? "rule" : "rules"}`}
				</span>
			</h3>
			{/* Why: Safari drops the list role from a `ul` with no markers, so VoiceOver reads the rules as loose text. */}
			{list && cloneElement(list, { role: "list" })}
		</section>
	);
}

/** The rules to follow. */
function DoList({ children }: { children: ReactNode }) {
	return (
		<RuleList
			className="[&_h3]:border-success-600 [&_h3]:text-success-700 [&_li]:before:bg-success-500/15 [&_li]:after:bg-success-600"
			glyph={checkGlyph}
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
			className="[&_h3]:border-danger-600 [&_h3]:text-danger-700 [&_li]:before:bg-danger-500/15 [&_li]:after:bg-danger-600"
			glyph={crossGlyph}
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
