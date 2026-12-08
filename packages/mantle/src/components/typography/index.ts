/**
 * Re-exports for the Typography component.
 *
 * @see https://mantle.ngrok.com/components/data-display/typography
 */

import * as TypographyParts from "./typography-parts.js";

/**
 * Headings and paragraphs in mantle's type roles. Each part renders the element it is named for,
 * so an MDX `components` map assigns one part to each element. Each part reads a type-role token
 * (`--text-heading-xs` to `--text-heading-8xl`, `--text-paragraph-xs` to `--text-paragraph-xl`,
 * and `--font-heading`), whose steps follow Tailwind's `text-*` scale. A site sets its own scale
 * in CSS, and the markup stays the same. The parts hold no state and use no hooks or context.
 *
 * @useWhen Show a heading or a paragraph of copy in the site's type scale, in JSX or as the MDX
 * `h1` to `h6` and `p` elements.
 *
 * @siblings
 * - `Card`: the heading is the title of a card; use `Card.Title`.
 * - `Dialog`: the heading is the title of a dialog; use `Dialog.Title`.
 * - `Code`: the text is a fragment of code.
 *
 * @do Pick the heading part by its level in the outline, and change its size with a step class,
 * such as `className="text-heading-xl"`. Your step replaces the part's own.
 * @do Pass `text-paragraph-lg` to `Typography.P` for the lead paragraph under a page title.
 * @do Map the MDX `h1` to `h6` and `p` elements to the parts in your MDX `components`.
 * @dont Pass `variant="h1"` with `component="h2"`, as in MUI, or `level={2}`, as Ant Design
 * `Typography.Title` takes. Each part renders its own element: render `Typography.H2`.
 * @dont Look for `Typography.Text`, `Typography.Title`, or `Typography.Paragraph`, as in Ant Design.
 * The parts are `Typography.H1` to `Typography.H6` and `Typography.P`. Write a plain `<span>` for
 * inline text.
 * @dont Skip a heading level to get a smaller heading, such as `Typography.H4` under an `H2`. Keep
 * the level and pass a smaller step.
 * @dont Write the slash form, such as `text-heading-xl/8`. The heading then loses the weight and
 * the letter spacing of its step: add `leading-8` instead.
 *
 * @see https://mantle.ngrok.com/components/data-display/typography
 *
 * @example
 * Composition:
 * ```
 * Typography
 * ├── Typography.H1
 * ├── Typography.H2
 * ├── Typography.H3
 * ├── Typography.H4
 * ├── Typography.H5
 * ├── Typography.H6
 * └── Typography.P
 * ```
 *
 * @example
 * ```tsx
 * <Typography.H1>Endpoints</Typography.H1>
 * <Typography.P className="text-paragraph-lg">Each endpoint gets a public URL.</Typography.P>
 * <Typography.H2>Traffic policy</Typography.H2>
 * <Typography.P>Attach a traffic policy to filter, route, or rewrite requests.</Typography.P>
 *
 * // MDX: map each element to its part.
 * <MDXProvider components={{ h1: Typography.H1, h2: Typography.H2, p: Typography.P }}>
 *   <Content />
 * </MDXProvider>
 * ```
 */
const Typography = TypographyParts;

export {
	//,
	Typography,
};

export type {
	//,
	TypographyHeadingProps,
	TypographyParagraphProps,
} from "./typography.js";
