import type { Point, Shape } from "./types";

export type Rect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type Marquee = {
  readonly start: Point;
  readonly end: Point;
};

/** Approximate single-line text metrics matching canvas.css (16px system-ui). */
const TEXT_FONT_SIZE = 16;
const TEXT_CHAR_WIDTH = 8.8;

export function normalizeRect(a: Point, b: Point): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function shapeBounds(shape: Shape): Rect {
  if (shape.type === "text") {
    return {
      x: shape.x,
      y: shape.y,
      width: Math.max(1, shape.text.length * TEXT_CHAR_WIDTH),
      height: TEXT_FONT_SIZE,
    };
  }
  return { x: shape.x, y: shape.y, width: shape.width, height: shape.height };
}

export function marqueeRect(marquee: Marquee): Rect {
  return normalizeRect(marquee.start, marquee.end);
}

export function shapesIntersectingMarquee(
  shapes: readonly Shape[],
  marquee: Marquee,
  boundsFor: (shape: Shape) => Rect = shapeBounds,
): readonly string[] {
  const box = marqueeRect(marquee);
  return shapes.filter((shape) => rectsIntersect(box, boundsFor(shape))).map((shape) => shape.id);
}

export function selectOnly(shapeId: string): ReadonlySet<string> {
  return new Set([shapeId]);
}

export function clearSelectionIds(): ReadonlySet<string> {
  return new Set();
}

export function toggleSelection(
  selected: ReadonlySet<string>,
  shapeId: string,
): ReadonlySet<string> {
  const next = new Set(selected);
  if (next.has(shapeId)) next.delete(shapeId);
  else next.add(shapeId);
  return next;
}

/**
 * Plain marquee replaces when it hits anything; an empty hit list leaves the
 * selection unchanged (suite scenario 4). Shift+marquee unions.
 */
export function applyMarqueeSelection(
  selected: ReadonlySet<string>,
  hitIds: readonly string[],
  shift: boolean,
): ReadonlySet<string> {
  if (hitIds.length === 0) return selected;
  if (shift) {
    const next = new Set(selected);
    for (const id of hitIds) next.add(id);
    return next;
  }
  return new Set(hitIds);
}

export function pointerMoved(from: Point, to: Point, threshold = 3): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= threshold;
}
