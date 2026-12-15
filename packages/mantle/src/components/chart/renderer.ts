import type { CurveKind, LineStyle, PointShape } from "./types.js";
import type { DecimatedColumns } from "./decimate.js";
import type { PaintContext } from "./paint-backend.js";
import { traceArea, traceLine, traceLonePoints } from "./curve.js";

/**
 * 2D draw routines over a {@link PaintContext}: a canvas context, or the SVG
 * backend's recorder. Fixed mark specs (the loud parts of a chart are
 * the data, never the chrome):
 *
 * - lines: 2px, round join/cap; a series can dash or dot its line (see
 *   {@link LINE_DASHES})
 * - bars: fill the band step except a 2px gap, which narrows to 1px and then
 *   to none as the step narrows; on a wide step, `barThickness` caps the bar
 *   (see ./bar-geometry.js); a bar or a whole stack rounds its data end at
 *   2px and keeps a square baseline end; the segments of a stack sit 1px apart
 * - bar textures: marks in the full series color over a ground that mixes 25%
 *   of that color into the card surface (see ./texture.js)
 * - area fills: the series hue at 10% opacity with a 2px band-edge stroke
 * - grid/axes: solid 1px hairlines, one step off the surface (chrome stays
 *   quiet, so it never dashes)
 * - markers: r ≥ 4 dots with a 2px surface ring
 *
 * All coordinates are CSS pixels (the engine sets a devicePixelRatio
 * transform). `ctx` never leaks out of this module: the renderer seam is
 * what would let a WebGL backend slot in later.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/**
 * The paintable plot rectangle in CSS pixels.
 */
type PlotRect = {
	left: number;
	top: number;
	width: number;
	height: number;
};

const LINE_WIDTH = 2;
const BAR_CORNER_RADIUS = 2;

/**
 * The dash array of each line style. Why these numbers: a round cap adds half
 * the 2px width to each end of a dash, so `[3, 7]` shows 5px dashes 5px apart
 * and `[0, 6]` shows 2px dots 4px apart. The legend key in `legend.tsx` draws
 * the same lengths.
 */
const LINE_DASHES: Record<Exclude<LineStyle, "solid">, number[]> = {
	dashed: [3, 7],
	dotted: [0, 6],
};

/** Stroke the current path in a line style. A solid line makes no dash call. */
const strokeLine = (ctx: PaintContext, lineStyle: LineStyle): void => {
	if (lineStyle === "solid") {
		ctx.stroke();
		return;
	}
	ctx.setLineDash(LINE_DASHES[lineStyle]);
	ctx.stroke();
	// Why the reset: the markers paint next in the same state, and a dashed ring is wrong.
	ctx.setLineDash([]);
};

const BAR_GAP = 2;
const MARKER_RADIUS = 4;
const MARKER_RING = 2;
/** The radius of a `size="sm"` scatter point, which wears no ring. */
const SMALL_POINT_RADIUS = 2;
const AXIS_FONT_SIZE = 11;

/**
 * Align a coordinate to the device grid for crisp 1px hairlines.
 */
const hairline = (position: number): number => Math.round(position) + 0.5;

/**
 * Draw solid hairline gridlines. Each line carries its own alpha: gridlines
 * share the axis labels' fade state so tick churn slides instead of popping.
 * Neighboring lines at one alpha share one stroke, so a settled grid costs one
 * stroke per direction.
 */
const drawGrid = (
	ctx: PaintContext,
	options: {
		plot: PlotRect;
		color: string;
		xLines: ReadonlyArray<{ position: number; alpha: number }>;
		yLines: ReadonlyArray<{ position: number; alpha: number }>;
	},
): void => {
	const { plot, color, xLines, yLines } = options;
	ctx.save();
	ctx.strokeStyle = color;
	ctx.lineWidth = 1;
	strokeGridLines(ctx, xLines, (position) => {
		ctx.moveTo(hairline(position), plot.top);
		ctx.lineTo(hairline(position), plot.top + plot.height);
	});
	strokeGridLines(ctx, yLines, (position) => {
		ctx.moveTo(plot.left, hairline(position));
		ctx.lineTo(plot.left + plot.width, hairline(position));
	});
	ctx.restore();
};

/** Stroke each run of same-alpha lines as one path. */
const strokeGridLines = (
	ctx: PaintContext,
	lines: ReadonlyArray<{ position: number; alpha: number }>,
	trace: (position: number) => void,
): void => {
	let alpha = Number.NaN;
	for (const line of lines) {
		if (line.alpha !== alpha) {
			if (!Number.isNaN(alpha)) {
				ctx.stroke();
			}
			alpha = line.alpha;
			ctx.globalAlpha = alpha;
			ctx.beginPath();
		}
		trace(line.position);
	}
	if (!Number.isNaN(alpha)) {
		ctx.stroke();
	}
};

/**
 * Draw the zero baseline bars grow from.
 */
const drawBaseline = (
	ctx: PaintContext,
	options: { plot: PlotRect; color: string; y: number },
): void => {
	const { plot, color, y } = options;
	ctx.strokeStyle = color;
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.moveTo(plot.left, hairline(y));
	ctx.lineTo(plot.left + plot.width, hairline(y));
	ctx.stroke();
};

/**
 * Draw the zero baseline horizontal bars grow rightward from.
 */
const drawVerticalBaseline = (
	ctx: PaintContext,
	options: { plot: PlotRect; color: string; x: number },
): void => {
	const { plot, color, x } = options;
	ctx.strokeStyle = color;
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.moveTo(hairline(x), plot.top);
	ctx.lineTo(hairline(x), plot.top + plot.height);
	ctx.stroke();
};

/**
 * One bar rectangle in CSS pixels. Only the data end can round; the baseline
 * end is always square, so a column sits flat on the zero line.
 */
type BarRect = {
	x: number;
	width: number;
	/** Pixel y of the segment edge nearer the baseline. */
	baselineY: number;
	/** Pixel y of the segment edge nearer the data end. */
	valueY: number;
	/** Round the data-end corners (outermost segment of a stack only). */
	rounded: boolean;
};

/**
 * The corner radius one bar end takes: `radius` while the bar is at least
 * twice that thick, else square, and never more than its length.
 */
/**
 * One radii list that every rounded bar end reuses. Why one: a tween paints
 * every bar on every frame, and a fresh array for each bar is garbage at frame
 * rate. Both backends read the list during the call and keep no reference.
 */
const endRadii = [0, 0, 0, 0];

/**
 * Fill {@link endRadii} with `radius` on the two corners at one bar end.
 * Corner order is top-left, top-right, bottom-right, bottom-left.
 */
const radiiAt = (end: "top" | "right" | "bottom" | "left", radius: number): number[] => {
	endRadii[0] = end === "top" || end === "left" ? radius : 0;
	endRadii[1] = end === "top" || end === "right" ? radius : 0;
	endRadii[2] = end === "bottom" || end === "right" ? radius : 0;
	endRadii[3] = end === "bottom" || end === "left" ? radius : 0;
	return endRadii;
};

const cornerRadius = (options: { radius: number; thickness: number; length: number }): number =>
	options.thickness >= options.radius * 2
		? Math.min(options.radius, options.thickness / 2, options.length)
		: 0;

/**
 * Fill one series' bars as a single batched path (one `fill()` per series).
 * `fill` is the series' solid color or its texture's `url(#…)` reference. The
 * `<pattern>` anchors to the SVG, so one pattern paints every bar of the
 * series in a continuous field. Corner radii collapse as bars get thin (< 4px:
 * square; width is clamped to a minimum of half a pixel so ten-thousand-category
 * charts degrade to a silhouette instead of vanishing).
 */
const drawBars = (
	ctx: PaintContext,
	options: {
		fill: string;
		rects: readonly BarRect[];
		/** How many leading `rects` to draw, so a caller can reuse one longer list. Defaults to all. */
		count?: number;
	},
): void => {
	const { fill, rects, count = rects.length } = options;
	ctx.fillStyle = fill;
	ctx.beginPath();
	for (let slot = 0; slot < count; slot++) {
		const rect = rects[slot];
		if (rect == null) {
			continue;
		}
		const width = Math.max(0.5, rect.width);
		const top = Math.min(rect.valueY, rect.baselineY);
		const height = Math.abs(rect.baselineY - rect.valueY);
		if (height === 0) {
			continue;
		}
		const end = rect.rounded
			? cornerRadius({ radius: BAR_CORNER_RADIUS, thickness: width, length: height })
			: 0;
		if (end === 0) {
			ctx.rect(rect.x, top, width, height);
		} else if (rect.valueY <= rect.baselineY) {
			ctx.roundRect(rect.x, top, width, height, radiiAt("top", end));
		} else {
			ctx.roundRect(rect.x, top, width, height, radiiAt("bottom", end));
		}
	}
	ctx.fill();
};

/**
 * One horizontal bar rectangle in CSS pixels, with a square baseline end: the
 * mirror of {@link BarRect} for `orientation="horizontal"`.
 */
type HorizontalBarRect = {
	y: number;
	height: number;
	/** Pixel x of the segment edge nearer the baseline. */
	baselineX: number;
	/** Pixel x of the segment edge nearer the data end. */
	valueX: number;
	/** Round the data-end corners (outermost segment of a stack only). */
	rounded: boolean;
};

/**
 * Fill one series' horizontal bars as a single batched path, as
 * {@link drawBars} does for vertical bars. Bars grow rightward from the
 * baseline (leftward for negative values) and round the data end when their
 * rect says so, with the same thin-bar corner collapse and half-pixel minimum.
 */
const drawHorizontalBars = (
	ctx: PaintContext,
	options: {
		fill: string;
		rects: readonly HorizontalBarRect[];
		/** How many leading `rects` to draw, so a caller can reuse one longer list. Defaults to all. */
		count?: number;
	},
): void => {
	const { fill, rects, count = rects.length } = options;
	ctx.fillStyle = fill;
	ctx.beginPath();
	for (let slot = 0; slot < count; slot++) {
		const rect = rects[slot];
		if (rect == null) {
			continue;
		}
		const height = Math.max(0.5, rect.height);
		const left = Math.min(rect.valueX, rect.baselineX);
		const width = Math.abs(rect.valueX - rect.baselineX);
		if (width === 0) {
			continue;
		}
		const end = rect.rounded
			? cornerRadius({ radius: BAR_CORNER_RADIUS, thickness: height, length: width })
			: 0;
		if (end === 0) {
			ctx.rect(left, rect.y, width, height);
		} else if (rect.valueX >= rect.baselineX) {
			ctx.roundRect(left, rect.y, width, height, radiiAt("right", end));
		} else {
			ctx.roundRect(left, rect.y, width, height, radiiAt("left", end));
		}
	}
	ctx.fill();
};

/**
 * Full-resolution line stroke through accessors (used below the decimation
 * threshold; supports curves and gaps). `indexes` is the ordered
 * list of datum indexes to draw: pass every index for gap semantics (with
 * `definedAt` marking gaps) or a prefiltered finite-only list for
 * `connectNulls`.
 */
const drawLinePath = (
	ctx: PaintContext,
	options: {
		color: string;
		curve: CurveKind;
		indexes: readonly number[];
		xAt: (index: number) => number;
		yAt: (index: number) => number;
		definedAt: (index: number) => boolean;
		lineStyle: LineStyle;
	},
): void => {
	const { color, curve, indexes, xAt, yAt, definedAt, lineStyle } = options;
	ctx.strokeStyle = color;
	ctx.lineWidth = LINE_WIDTH;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.beginPath();
	traceLine(ctx, { curve, indexes, xAt, yAt, definedAt });
	strokeLine(ctx, lineStyle);
	// Why: a dash pattern paints no zero-length subpath, so the dot of a point
	// between two gaps would vanish. It paints solid, as it does on a solid line.
	if (lineStyle !== "solid") {
		ctx.beginPath();
		if (traceLonePoints(ctx, { indexes, xAt, yAt, definedAt }) > 0) {
			ctx.stroke();
		}
	}
};

/**
 * Full-resolution area band (between y0 and y1) with a 10% wash fill and a
 * 2px band-edge stroke on the outer boundary.
 */
const drawAreaPath = (
	ctx: PaintContext,
	options: {
		color: string;
		curve: CurveKind;
		indexes: readonly number[];
		xAt: (index: number) => number;
		y0At: (index: number) => number;
		y1At: (index: number) => number;
		definedAt: (index: number) => boolean;
	},
): void => {
	const { color, curve, indexes, xAt, y0At, y1At, definedAt } = options;
	ctx.beginPath();
	traceArea(ctx, { curve, indexes, xAt, y0At, y1At, definedAt });
	ctx.save();
	ctx.globalAlpha = 0.1;
	ctx.fillStyle = color;
	ctx.fill();
	ctx.restore();
	ctx.strokeStyle = color;
	ctx.lineWidth = LINE_WIDTH;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.beginPath();
	traceLine(ctx, { curve, indexes, xAt, yAt: y1At, definedAt });
	ctx.stroke();
};

/**
 * Decimated line stroke: at most four vertices per device-pixel column
 * (entry, min, max, exit), so O(plot width) regardless of point count.
 * `valueK`/`valueB` map data values to pixel y; `columnToX` maps a column
 * index to pixel x.
 */
const drawDecimatedLine = (
	ctx: PaintContext,
	options: {
		color: string;
		columns: DecimatedColumns;
		columnToX: (column: number) => number;
		valueK: number;
		valueB: number;
		lineStyle: LineStyle;
	},
): void => {
	const { color, columns, columnToX, valueK, valueB, lineStyle } = options;
	ctx.strokeStyle = color;
	ctx.lineWidth = LINE_WIDTH;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.beginPath();
	let penDown = false;
	for (let column = 0; column < columns.columnCount; column++) {
		if (columns.hasData[column] === 0) {
			penDown = false;
			continue;
		}
		const x = columnToX(column);
		const inY = (columns.inValue[column] ?? 0) * valueK + valueB;
		const minY = (columns.minValue[column] ?? 0) * valueK + valueB;
		const maxY = (columns.maxValue[column] ?? 0) * valueK + valueB;
		const outY = (columns.outValue[column] ?? 0) * valueK + valueB;
		if (penDown) {
			ctx.lineTo(x, inY);
		} else {
			ctx.moveTo(x, inY);
			penDown = true;
		}
		if (minY !== inY || maxY !== inY) {
			ctx.lineTo(x, minY);
			ctx.lineTo(x, maxY);
		}
		if (outY !== maxY) {
			ctx.lineTo(x, outY);
		}
	}
	strokeLine(ctx, lineStyle);
};

/**
 * Decimated area band: per column, fill the sliver between the lower
 * boundary's minimum envelope and the upper boundary's maximum envelope,
 * stroking the upper envelope as the band edge.
 */
const drawDecimatedArea = (
	ctx: PaintContext,
	options: {
		color: string;
		lowerColumns: DecimatedColumns;
		upperColumns: DecimatedColumns;
		columnToX: (column: number) => number;
		valueK: number;
		valueB: number;
	},
): void => {
	const { color, lowerColumns, upperColumns, columnToX, valueK, valueB } = options;
	// Fill per contiguous run of data columns so gap columns stay unpainted:
	// bridging an outage window would fabricate data presence.
	ctx.beginPath();
	let runStart = -1;
	const closeRun = (runEnd: number): void => {
		if (runStart < 0) {
			return;
		}
		let penDown = false;
		for (let column = runStart; column <= runEnd; column++) {
			const x = columnToX(column);
			const y = (upperColumns.maxValue[column] ?? 0) * valueK + valueB;
			if (penDown) {
				ctx.lineTo(x, y);
			} else {
				ctx.moveTo(x, y);
				penDown = true;
			}
		}
		for (let column = runEnd; column >= runStart; column--) {
			const x = columnToX(column);
			const y = (lowerColumns.minValue[column] ?? 0) * valueK + valueB;
			ctx.lineTo(x, y);
		}
		ctx.closePath();
		runStart = -1;
	};
	for (let column = 0; column < upperColumns.columnCount; column++) {
		if (upperColumns.hasData[column] === 0) {
			closeRun(column - 1);
			continue;
		}
		if (runStart < 0) {
			runStart = column;
		}
	}
	closeRun(upperColumns.columnCount - 1);
	ctx.save();
	ctx.globalAlpha = 0.1;
	ctx.fillStyle = color;
	ctx.fill();
	ctx.restore();
	drawDecimatedLine(ctx, {
		color,
		columns: upperColumns,
		columnToX,
		valueK,
		valueB,
		lineStyle: "solid",
	});
};

/**
 * The subset of the 2D context {@link tracePointShape} traces into:
 * structural, so unit tests can record calls without type assertions.
 */
type PathTraceContext = Pick<PaintContext, "arc" | "moveTo" | "lineTo" | "closePath">;

/**
 * A closed outline as unit offsets from the glyph's center, in the winding
 * order the path traces. A tracer multiplies each offset by one length, so the
 * shape's whole size lives in that single constant.
 */
type UnitOutline = readonly (readonly [number, number])[];

/**
 * Trace a unit outline scaled by `size` and centered on (x, y).
 */
const traceOutline = (
	ctx: PathTraceContext,
	x: number,
	y: number,
	size: number,
	outline: UnitOutline,
): void => {
	let started = false;
	for (const [unitX, unitY] of outline) {
		if (started) {
			ctx.lineTo(x + unitX * size, y + unitY * size);
		} else {
			ctx.moveTo(x + unitX * size, y + unitY * size);
			started = true;
		}
	}
	ctx.closePath();
};

/**
 * The Greek cross in units of its half-extent, clockwise from the upper arm's
 * left corner. Arms are a third of the span, which is what the area constant
 * in the `plus` tracer solves for.
 */
const GREEK_CROSS_OUTLINE: UnitOutline = [
	[-1 / 3, -1],
	[1 / 3, -1],
	[1 / 3, -1 / 3],
	[1, -1 / 3],
	[1, 1 / 3],
	[1 / 3, 1 / 3],
	[1 / 3, 1],
	[-1 / 3, 1],
	[-1 / 3, 1 / 3],
	[-1, 1 / 3],
	[-1, -1 / 3],
	[-1 / 3, -1 / 3],
];

/**
 * The same Greek cross turned 45°. Rotation keeps every distance, so the
 * `cross` tracer scales it by the `plus` tracer's half-extent unchanged.
 */
const DIAGONAL_CROSS_OUTLINE: UnitOutline = GREEK_CROSS_OUTLINE.map(
	([unitX, unitY]) => [(unitX - unitY) / Math.SQRT2, (unitX + unitY) / Math.SQRT2] as const,
);

/**
 * The five-pointed star in units of its outer radius, apex up: ten vertices
 * alternating between the outer radius and the classic 0.382 pentagram notch
 * (cos 72° / cos 36°, the ratio d3's `symbolStar` uses).
 */
const STAR_OUTLINE: UnitOutline = Array.from({ length: 10 }, (_unused, vertex) => {
	const angle = -Math.PI / 2 + (vertex * Math.PI) / 5;
	const distance = vertex % 2 === 0 ? 1 : 0.382;
	return [Math.cos(angle) * distance, Math.sin(angle) * distance] as const;
});

/**
 * How far each glyph reaches from its center along x or y, in units of its
 * radius. The edge inset of a chart without ticks reads it, so a point at the
 * edge keeps its tip.
 */
const POINT_SHAPE_EXTENTS: Record<PointShape, number> = {
	circle: 1,
	square: 0.886,
	triangle: 1.55,
	diamond: 1.253,
	"triangle-down": 1.55,
	plus: 1.189,
	// Why: the diagonal cross reaches (1 + 1/3) / √2 of its 1.189r outline.
	cross: 1.121,
	star: 1.673,
};

/**
 * One path tracer per {@link PointShape}, keyed by the union so a new glyph
 * cannot ship without a canvas path. Every non-circle constant solves
 * area = πr², so no glyph carries more ink than its siblings.
 */
const POINT_SHAPE_TRACERS: Record<
	PointShape,
	(ctx: PathTraceContext, x: number, y: number, radius: number) => void
> = {
	circle: (ctx, x, y, radius) => {
		// Why the move: an arc joins the current point with a line, and a
		// batched path of markers holds the previous glyph's last point.
		ctx.moveTo(x + radius, y);
		ctx.arc(x, y, radius, 0, Math.PI * 2);
	},
	square: (ctx, x, y, radius) => {
		// side 2·0.886r ⇒ area (1.772r)² ≈ πr².
		const half = radius * 0.886;
		ctx.moveTo(x - half, y - half);
		ctx.lineTo(x + half, y - half);
		ctx.lineTo(x + half, y + half);
		ctx.lineTo(x - half, y + half);
		ctx.closePath();
	},
	triangle: (ctx, x, y, radius) => {
		// Equilateral with circumradius 1.55r ⇒ (3√3/4)(1.55r)² ≈ πr².
		const circumradius = radius * 1.55;
		ctx.moveTo(x, y - circumradius);
		ctx.lineTo(x + circumradius * 0.866, y + circumradius * 0.5);
		ctx.lineTo(x - circumradius * 0.866, y + circumradius * 0.5);
		ctx.closePath();
	},
	diamond: (ctx, x, y, radius) => {
		// Half-diagonal 1.253r ⇒ 2(1.253r)² ≈ πr².
		const half = radius * 1.253;
		ctx.moveTo(x, y - half);
		ctx.lineTo(x + half, y);
		ctx.lineTo(x, y + half);
		ctx.lineTo(x - half, y);
		ctx.closePath();
	},
	"triangle-down": (ctx, x, y, radius) => {
		// Equilateral with circumradius 1.55r, the triangle flipped
		// ⇒ (3√3/4)(1.55r)² ≈ πr².
		const circumradius = radius * 1.55;
		ctx.moveTo(x, y + circumradius);
		ctx.lineTo(x + circumradius * 0.866, y - circumradius * 0.5);
		ctx.lineTo(x - circumradius * 0.866, y - circumradius * 0.5);
		ctx.closePath();
	},
	plus: (ctx, x, y, radius) => {
		// Greek cross, arms a third of the span: half-extent 1.189r
		// ⇒ 5(2.378r)²/9 ≈ πr².
		traceOutline(ctx, x, y, radius * 1.189, GREEK_CROSS_OUTLINE);
	},
	cross: (ctx, x, y, radius) => {
		// The plus turned 45°: rotation keeps the area, so the same 1.189r
		// half-extent holds. Widening it to fill a box would multiply the ink by
		// 9/8 and break the pair.
		traceOutline(ctx, x, y, radius * 1.189, DIAGONAL_CROSS_OUTLINE);
	},
	star: (ctx, x, y, radius) => {
		// Five-pointed star at the classic 0.382 notch: outer radius 1.673r
		// (inner 0.639r) ⇒ 5·0.382·sin36°·(1.673r)² ≈ πr².
		traceOutline(ctx, x, y, radius * 1.673, STAR_OUTLINE);
	},
};

/**
 * Trace one point glyph into the current path, centered on (x, y). Non-circle
 * sizes are scaled so every shape carries roughly the same visual weight
 * (equal fill area) as a circle of `radius`.
 *
 * @example
 * ```ts
 * ctx.beginPath();
 * tracePointShape(ctx, x, y, MARKER_RADIUS, "diamond");
 * ctx.fill();
 * ```
 */
const tracePointShape = (
	ctx: PathTraceContext,
	x: number,
	y: number,
	radius: number,
	shape: PointShape,
): void => {
	POINT_SHAPE_TRACERS[shape](ctx, x, y, radius);
};

/**
 * Point markers with a 2px surface ring so dots stay legible where they cross
 * lines. One series' markers fill as one path and ring as one path. The
 * engine draws markers only at 12px or more of average spacing, so they
 * rarely overlap; where two do, both rings paint above both fills.
 */
const drawMarkers = (
	ctx: PaintContext,
	options: {
		color: string;
		surface: string;
		shape: PointShape;
		indexes: readonly number[];
		xAt: (index: number) => number;
		yAt: (index: number) => number;
		definedAt: (index: number) => boolean;
	},
): void => {
	const { color, surface, shape, indexes, xAt, yAt, definedAt } = options;
	ctx.fillStyle = color;
	ctx.strokeStyle = surface;
	ctx.lineWidth = MARKER_RING;
	// Why round: a mitered ring on a pointed glyph reaches past the edge inset.
	ctx.lineJoin = "round";
	ctx.beginPath();
	for (const index of indexes) {
		if (definedAt(index)) {
			tracePointShape(ctx, xAt(index), yAt(index), MARKER_RADIUS, shape);
		}
	}
	ctx.fill();
	ctx.stroke();
};

/**
 * A dashed reference line with an optional right-aligned label above it, or
 * below it when the line is too near the top of the surface.
 * Why it reads as a marker and not a series: it is 1px, neutral, and
 * labeled, where a dashed series is 2px in its own color with a legend key.
 */
const drawReferenceLine = (
	ctx: PaintContext,
	options: {
		plot: PlotRect;
		color: string;
		textColor: string;
		y: number;
		label: string | undefined;
		fontFamily: string;
	},
): void => {
	const { plot, color, textColor, y, label, fontFamily } = options;
	ctx.strokeStyle = color;
	ctx.lineWidth = 1;
	ctx.setLineDash([4, 4]);
	ctx.beginPath();
	ctx.moveTo(plot.left, hairline(y));
	ctx.lineTo(plot.left + plot.width, hairline(y));
	ctx.stroke();
	ctx.setLineDash([]);
	if (label != null && label.length > 0) {
		ctx.font = `${AXIS_FONT_SIZE}px ${fontFamily}`;
		ctx.fillStyle = textColor;
		ctx.textAlign = "right";
		// Above the line, flipping below it when the surface has no room above,
		// as a limit at the top of the axis does, so the label never clips.
		const fitsAbove = y - 3 - AXIS_FONT_SIZE >= 0;
		ctx.textBaseline = fitsAbove ? "bottom" : "top";
		ctx.fillText(label, plot.left + plot.width - 4, fitsAbove ? y - 3 : y + 3);
	}
};

/**
 * A dashed vertical reference line with an optional label beside its top end:
 * the {@link drawReferenceLine} mirror for horizontal bars, where the value
 * axis runs along x.
 */
const drawVerticalReferenceLine = (
	ctx: PaintContext,
	options: {
		plot: PlotRect;
		color: string;
		textColor: string;
		x: number;
		label: string | undefined;
		fontFamily: string;
	},
): void => {
	const { plot, color, textColor, x, label, fontFamily } = options;
	ctx.strokeStyle = color;
	ctx.lineWidth = 1;
	ctx.setLineDash([4, 4]);
	ctx.beginPath();
	ctx.moveTo(hairline(x), plot.top);
	ctx.lineTo(hairline(x), plot.top + plot.height);
	ctx.stroke();
	ctx.setLineDash([]);
	if (label != null && label.length > 0) {
		ctx.font = `${AXIS_FONT_SIZE}px ${fontFamily}`;
		ctx.fillStyle = textColor;
		// Beside the top end, flipping to the left side near the plot's right
		// edge so the label never clips.
		const labelWidth = ctx.measureText(label).width;
		const fitsRight = x + 4 + labelWidth <= plot.left + plot.width;
		ctx.textAlign = fitsRight ? "left" : "right";
		ctx.textBaseline = "top";
		ctx.fillText(label, fitsRight ? x + 4 : x - 4, plot.top + 3);
	}
};

/**
 * Axis tick labels: y labels right-aligned in the left gutter, x labels
 * centered under their positions. Callers pre-thin x labels to avoid
 * collisions (skip, never rotate); per-label alpha carries the fade state so
 * entering/exiting ticks slide instead of popping.
 */
const drawAxisLabels = (
	ctx: PaintContext,
	options: {
		plot: PlotRect;
		color: string;
		fontFamily: string;
		xLabels: ReadonlyArray<{ position: number; text: string; alpha: number }>;
		yLabels: ReadonlyArray<{ position: number; text: string; alpha: number }>;
		/** The right axis's labels, left-aligned past the plot's right edge. */
		rightLabels: ReadonlyArray<{ position: number; text: string; alpha: number }>;
	},
): void => {
	const { plot, color, fontFamily, xLabels, yLabels, rightLabels } = options;
	ctx.save();
	ctx.font = `${AXIS_FONT_SIZE}px ${fontFamily}`;
	ctx.fillStyle = color;
	ctx.textAlign = "right";
	ctx.textBaseline = "middle";
	for (const label of yLabels) {
		ctx.globalAlpha = label.alpha;
		ctx.fillText(label.text, plot.left - 8, label.position);
	}
	ctx.textAlign = "left";
	for (const label of rightLabels) {
		ctx.globalAlpha = label.alpha;
		ctx.fillText(label.text, plot.left + plot.width + 8, label.position);
	}
	ctx.textAlign = "center";
	ctx.textBaseline = "top";
	for (const label of xLabels) {
		ctx.globalAlpha = label.alpha;
		ctx.fillText(label.text, label.position, plot.top + plot.height + 8);
	}
	ctx.restore();
};

export type {
	//,
	BarRect,
	HorizontalBarRect,
	PlotRect,
};
export {
	//,
	AXIS_FONT_SIZE,
	BAR_CORNER_RADIUS,
	BAR_GAP,
	cornerRadius,
	drawAreaPath,
	drawAxisLabels,
	drawBars,
	drawBaseline,
	drawDecimatedArea,
	drawDecimatedLine,
	drawGrid,
	drawHorizontalBars,
	drawLinePath,
	drawMarkers,
	drawReferenceLine,
	drawVerticalBaseline,
	drawVerticalReferenceLine,
	hairline,
	LINE_WIDTH,
	MARKER_RADIUS,
	MARKER_RING,
	SMALL_POINT_RADIUS,
	POINT_SHAPE_EXTENTS,
	tracePointShape,
};
