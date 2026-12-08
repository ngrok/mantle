/**
 * The level lookup of `BarChart.Level`, shared by the bar painter, the hover
 * readout, and the data table so all three agree on each value's level.
 *
 * This module is internal shared implementation, not exported from the package.
 */

/**
 * The index of the level `value` falls in: the last level whose `from` is at
 * or below it. The levels run base first and `from` ascending, and the base
 * level has the `from` `-Infinity`, so each number has a level.
 *
 * @example
 * ```ts
 * const levels = [{ from: -Infinity }, { from: 160 }, { from: 200 }];
 * levelIndex(levels, 159); // 0
 * levelIndex(levels, 160); // 1
 * levelIndex(levels, 200); // 2
 * ```
 */
const levelIndex = (levels: ReadonlyArray<{ from: number }>, value: number): number => {
	let index = 0;
	while (
		index + 1 < levels.length &&
		value >= (levels[index + 1]?.from ?? Number.POSITIVE_INFINITY)
	) {
		index += 1;
	}
	return index;
};

export {
	//,
	levelIndex,
};
