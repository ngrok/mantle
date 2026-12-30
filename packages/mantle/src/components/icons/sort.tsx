import { SortAscendingIcon } from "@ngrok/mantle-icons/SortAscending";
import { SortDescendingIcon } from "@ngrok/mantle-icons/SortDescending";
import {
	$timeSortingDirection,
	type AlphanumericSortingDirection,
	type SortingDirection,
	type SortingMode,
	type TimeSortingDirection,
} from "../../utils/sorting/direction.js";
import type { SvgAttributes } from "../icon/types.js";

type Props = SvgAttributes &
	(
		| {
				/** The kind of sort the icon shows: `"alphanumeric"` or `"time"`. */
				mode: Extract<SortingMode, "alphanumeric">;
				/**
				 * The sort direction. With `mode="alphanumeric"`: `"asc"` for A-Z, 0-9,
				 * and `"desc"` for Z-A, 9-0. With `mode="time"`: `"newest-to-oldest"`
				 * (or `"desc"`) and `"oldest-to-newest"` (or `"asc"`).
				 */
				direction: AlphanumericSortingDirection;
		  }
		| {
				mode: Extract<SortingMode, "time">;
				/**
				 * The sort direction. With `mode="alphanumeric"`: `"asc"` for A-Z, 0-9,
				 * and `"desc"` for Z-A, 9-0. With `mode="time"`: `"newest-to-oldest"`
				 * (or `"desc"`) and `"oldest-to-newest"` (or `"asc"`).
				 */
				direction: TimeSortingDirection | SortingDirection;
		  }
	);

/**
 * A sorting icon that indicates the sorting direction of a table column or list.
 * The `mode` (alphanumeric or time) and the `direction` (ascending or descending)
 * together pick the glyph.
 *
 * @see https://mantle.ngrok.com/components/data-display/icons
 *
 * @example
 * ```tsx
 * <SortIcon mode="time" direction="newest-to-oldest" />
 * ```
 */
const SortIcon = ({ mode, direction, ...props }: Props) => {
	switch (mode) {
		case "alphanumeric": {
			switch (direction) {
				case "asc":
					return <SortAscendingIcon {...props} />;
				case "desc":
					return <SortDescendingIcon {...props} />;
				default:
					throw new Error(`Invalid alphanumeric sorting direction given: "${String(direction)}"`);
			}
		}
		case "time": {
			const timeSortingDirection = $timeSortingDirection(direction);

			switch (timeSortingDirection) {
				case "oldest-to-newest":
					return <SortDescendingIcon {...props} />;
				case "newest-to-oldest":
					return <SortAscendingIcon {...props} />;
				default:
					throw new Error(`Invalid time sorting direction given: "${direction}"`);
			}
		}
	}
};
export {
	//,
	SortIcon,
};
