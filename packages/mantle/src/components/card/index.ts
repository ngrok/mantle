/**
 * Re-exports for the Card component.
 *
 * @see https://mantle.ngrok.com/components/structure/card
 */

import * as CardParts from "./card-parts.js";

/**
 * A container that displays content in a box resembling a physical card.
 *
 * @useWhen Group related content in a raised box, with an optional header and footer.
 *
 * @siblings
 * - `Well`: the content is secondary and sits inset in the page, such as a code sample, a note, or a read-only summary.
 * - `Separator`: adjacent content needs a divider and no box.
 * - `MediaObject`: an icon or a figure sits beside a block of text, with no border.
 *
 * @do Put the content of a card in `Card.Body`, which adds the padding. Add `Card.Header` with a
 * `Card.Title` to name the card, and `Card.Footer` for actions or a summary.
 * @do Match `Card.Title` to the outline of the page. It renders an `<h3>`: pass `asChild` with an
 * `<h2>` child for a different level.
 * @dont Put content straight in `Card.Root`. The root draws only the border and the background,
 * with no padding.
 * @dont Look for a content, description, or action part, such as `CardContent`, `CardDescription`,
 * or `CardAction` in shadcn/ui, or `CardActions` in MUI. The parts are `Card.Header`, `Card.Title`, `Card.Body`, and
 * `Card.Footer`.
 * @dont Pass `title`, `extra`, or `actions` props, as Ant Design does. Compose `Card.Header` and
 * `Card.Footer` as children.
 * @dont Put a `Separator` between the parts. Each part after the first draws its own top border.
 *
 * @see https://mantle.ngrok.com/components/structure/card
 *
 * @example
 * Composition:
 * ```
 * Card.Root
 * ├── Card.Header
 * │   └── Card.Title
 * ├── Card.Body
 * └── Card.Footer
 * ```
 *
 * @example
 * ```tsx
 * <Card.Root>
 *   <Card.Body>
 *     <p>Laborum in aute officia adipisicing elit velit.</p>
 *   </Card.Body>
 * </Card.Root>
 *
 * <Card.Root>
 *   <Card.Header>
 *     <Card.Title>Card Title Here</Card.Title>
 *   </Card.Header>
 *   <Card.Body>
 *     <p>Laborum in aute officia adipisicing elit velit.</p>
 *   </Card.Body>
 *   <Card.Footer>
 *     <p>Card footer</p>
 *   </Card.Footer>
 * </Card.Root>
 * ```
 */
const Card = CardParts;

export {
	//,
	Card,
};

export type {
	//,
	CardProps,
	CardTitleProps,
} from "./card.js";
