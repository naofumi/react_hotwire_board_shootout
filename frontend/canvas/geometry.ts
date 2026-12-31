import { shapeBounds, type Rect } from "./selection";
import type { Point, Shape } from "./types";

export const RESIZE_HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
export type ResizeHandleId = (typeof RESIZE_HANDLES)[number];

export const NUDGE_STEP = 1;
export const NUDGE_STEP_SHIFT = 10;
export const MIN_SHAPE_SIZE = 1;

const ARROW_DELTA: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

export function translateShapes(
  shapes: readonly Shape[],
  ids: ReadonlySet<string>,
  delta: Point,
): Shape[] {
  if (ids.size === 0 || (delta.x === 0 && delta.y === 0)) return shapes as Shape[];
  return shapes.map((shape) =>
    ids.has(shape.id) ? { ...shape, x: shape.x + delta.x, y: shape.y + delta.y } : shape,
  );
}

export function nudgeDelta(key: string, shift: boolean): Point | null {
  const unit = ARROW_DELTA[key];
  if (!unit) return null;
  const step = shift ? NUDGE_STEP_SHIFT : NUDGE_STEP;
  return { x: unit.x * step, y: unit.y * step };
}

export function nudgeShapes(
  shapes: readonly Shape[],
  ids: ReadonlySet<string>,
  key: string,
  shift: boolean,
): Shape[] {
  if (ids.size === 0) return shapes as Shape[];
  const delta = nudgeDelta(key, shift);
  if (!delta) return shapes as Shape[];
  return translateShapes(shapes, ids, delta);
}

export function resizeBounds(
  origin: Rect,
  handle: ResizeHandleId,
  pointer: Point,
): Rect {
  let { x, y, width, height } = origin;
  const right = origin.x + origin.width;
  const bottom = origin.y + origin.height;

  switch (handle) {
    case "nw":
      x = Math.min(pointer.x, right - MIN_SHAPE_SIZE);
      y = Math.min(pointer.y, bottom - MIN_SHAPE_SIZE);
      width = right - x;
      height = bottom - y;
      break;
    case "n":
      y = Math.min(pointer.y, bottom - MIN_SHAPE_SIZE);
      height = bottom - y;
      break;
    case "ne":
      y = Math.min(pointer.y, bottom - MIN_SHAPE_SIZE);
      width = Math.max(MIN_SHAPE_SIZE, pointer.x - origin.x);
      height = bottom - y;
      break;
    case "e":
      width = Math.max(MIN_SHAPE_SIZE, pointer.x - origin.x);
      break;
    case "se":
      width = Math.max(MIN_SHAPE_SIZE, pointer.x - origin.x);
      height = Math.max(MIN_SHAPE_SIZE, pointer.y - origin.y);
      break;
    case "s":
      height = Math.max(MIN_SHAPE_SIZE, pointer.y - origin.y);
      break;
    case "sw":
      x = Math.min(pointer.x, right - MIN_SHAPE_SIZE);
      width = right - x;
      height = Math.max(MIN_SHAPE_SIZE, pointer.y - origin.y);
      break;
    case "w":
      x = Math.min(pointer.x, right - MIN_SHAPE_SIZE);
      width = right - x;
      break;
    default: {
      const _exhaustive: never = handle;
      return _exhaustive;
    }
  }

  return { x, y, width, height };
}

/** Apply resized bounds. Text keeps metrics and only moves its origin. */
export function applyBoundsToShape(shape: Shape, bounds: Rect): Shape {
  if (shape.type === "text") {
    return { ...shape, x: bounds.x, y: bounds.y };
  }
  return {
    ...shape,
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
  };
}

export function replaceShape(shapes: readonly Shape[], next: Shape): Shape[] {
  return shapes.map((shape) => (shape.id === next.id ? next : shape));
}

export type MoveGesture = {
  readonly kind: "move";
  readonly pointerId: number;
  readonly startDoc: Point;
  readonly startScreen: Point;
  readonly ids: ReadonlySet<string>;
  /** Shape under the pointer at gesture start; a no-drag click selects only this. */
  readonly anchorId: string;
  readonly delta: Point;
};

export type ResizeGesture = {
  readonly kind: "resize";
  readonly pointerId: number;
  readonly handle: ResizeHandleId;
  readonly shapeId: string;
  readonly originBounds: Rect;
  readonly bounds: Rect;
};

export type TransformGesture = MoveGesture | ResizeGesture;

export function shapesWithGesture(
  shapes: readonly Shape[],
  gesture: TransformGesture | null,
): readonly Shape[] {
  if (!gesture) return shapes;
  if (gesture.kind === "move") {
    return translateShapes(shapes, gesture.ids, gesture.delta);
  }
  return shapes.map((shape) =>
    shape.id === gesture.shapeId ? applyBoundsToShape(shape, gesture.bounds) : shape,
  );
}

export function handleAnchor(bounds: Rect, handle: ResizeHandleId): Point {
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  switch (handle) {
    case "nw":
      return { x: bounds.x, y: bounds.y };
    case "n":
      return { x: cx, y: bounds.y };
    case "ne":
      return { x: right, y: bounds.y };
    case "e":
      return { x: right, y: cy };
    case "se":
      return { x: right, y: bottom };
    case "s":
      return { x: cx, y: bottom };
    case "sw":
      return { x: bounds.x, y: bottom };
    case "w":
      return { x: bounds.x, y: cy };
    default: {
      const _exhaustive: never = handle;
      return _exhaustive;
    }
  }
}

export function selectionBoundsFor(
  shape: Shape,
  boundsFor: (shape: Shape) => Rect = shapeBounds,
): Rect {
  return boundsFor(shape);
}
