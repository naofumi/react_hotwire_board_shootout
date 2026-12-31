import { MIN_SHAPE_SIZE, translateShapes } from "./geometry";
import { shapeBounds } from "./selection";
import type { Point, Shape } from "./types";

export const DUPLICATE_OFFSET = { x: 10, y: 10 } as const;
export const DEFAULT_TEXT = "Text";

export type Tool = "select" | "rectangle" | "ellipse" | "text";

export type PropertyKey = "x" | "y" | "width" | "height" | "text";

export function layersTopFirst(shapes: readonly Shape[]): Shape[] {
  return [...shapes].sort((a, b) => b.zIndex - a.zIndex || b.id.localeCompare(a.id));
}

export function nextShapeIds(shapes: readonly Shape[], count: number): string[] {
  let max = 0;
  for (const shape of shapes) {
    const parsed = Number(shape.id);
    if (Number.isInteger(parsed) && parsed > max) max = parsed;
  }
  return Array.from({ length: count }, (_, index) => String(max + index + 1));
}

function orderByZ(shapes: readonly Shape[]): Shape[] {
  return [...shapes].sort((a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id));
}

function withZOrder(order: readonly Shape[]): Shape[] {
  return order.map((shape, index) =>
    shape.zIndex === index ? shape : { ...shape, zIndex: index },
  );
}

/** Bring selection forward one stacking step, moving the set as a block. */
export function bringForward(
  shapes: readonly Shape[],
  selectedIds: ReadonlySet<string>,
): Shape[] {
  if (selectedIds.size === 0) return shapes as Shape[];
  const order = orderByZ(shapes);
  let moved = false;
  for (let i = order.length - 2; i >= 0; i -= 1) {
    if (selectedIds.has(order[i]!.id) && !selectedIds.has(order[i + 1]!.id)) {
      const tmp = order[i]!;
      order[i] = order[i + 1]!;
      order[i + 1] = tmp;
      moved = true;
    }
  }
  return moved ? withZOrder(order) : (shapes as Shape[]);
}

/** Send selection backward one stacking step, moving the set as a block. */
export function sendBackward(
  shapes: readonly Shape[],
  selectedIds: ReadonlySet<string>,
): Shape[] {
  if (selectedIds.size === 0) return shapes as Shape[];
  const order = orderByZ(shapes);
  let moved = false;
  for (let i = 1; i < order.length; i += 1) {
    if (selectedIds.has(order[i]!.id) && !selectedIds.has(order[i - 1]!.id)) {
      const tmp = order[i]!;
      order[i] = order[i - 1]!;
      order[i - 1] = tmp;
      moved = true;
    }
  }
  return moved ? withZOrder(order) : (shapes as Shape[]);
}

export function deleteShapes(
  shapes: readonly Shape[],
  selectedIds: ReadonlySet<string>,
): Shape[] {
  if (selectedIds.size === 0) return shapes as Shape[];
  return shapes.filter((shape) => !selectedIds.has(shape.id));
}

export function duplicateShapes(
  shapes: readonly Shape[],
  selectedIds: ReadonlySet<string>,
): { shapes: Shape[]; selectedIds: ReadonlySet<string> } {
  if (selectedIds.size === 0) {
    return { shapes: shapes as Shape[], selectedIds };
  }

  const selected = orderByZ(shapes.filter((shape) => selectedIds.has(shape.id)));
  const ids = nextShapeIds(shapes, selected.length);
  let maxZ = 0;
  for (const shape of shapes) {
    if (shape.zIndex > maxZ) maxZ = shape.zIndex;
  }

  const copies: Shape[] = selected.map((shape, index) => {
    const moved = translateShapes([shape], new Set([shape.id]), DUPLICATE_OFFSET)[0]!;
    return { ...moved, id: ids[index]!, zIndex: maxZ + 1 + index };
  });

  return {
    shapes: [...shapes, ...copies],
    selectedIds: new Set(ids),
  };
}

function roundDoc(n: number): number {
  return Math.round(n);
}

export function createBoxShape(
  shapes: readonly Shape[],
  type: "rectangle" | "ellipse",
  a: Point,
  b: Point,
): { shapes: Shape[]; shape: Shape } {
  const left = roundDoc(Math.min(a.x, b.x));
  const right = roundDoc(Math.max(a.x, b.x));
  const top = roundDoc(Math.min(a.y, b.y));
  const bottom = roundDoc(Math.max(a.y, b.y));
  const x = left;
  const y = top;
  const width = Math.max(MIN_SHAPE_SIZE, right - left);
  const height = Math.max(MIN_SHAPE_SIZE, bottom - top);
  let maxZ = -1;
  for (const shape of shapes) {
    if (shape.zIndex > maxZ) maxZ = shape.zIndex;
  }
  const shape: Shape = {
    id: nextShapeIds(shapes, 1)[0]!,
    type,
    x,
    y,
    width,
    height,
    zIndex: maxZ + 1,
  };
  return { shapes: [...shapes, shape], shape };
}

export function createTextShape(
  shapes: readonly Shape[],
  point: Point,
  text = DEFAULT_TEXT,
): { shapes: Shape[]; shape: Shape } {
  let maxZ = -1;
  for (const shape of shapes) {
    if (shape.zIndex > maxZ) maxZ = shape.zIndex;
  }
  const shape: Shape = {
    id: nextShapeIds(shapes, 1)[0]!,
    type: "text",
    x: roundDoc(point.x),
    y: roundDoc(point.y),
    text,
    zIndex: maxZ + 1,
  };
  return { shapes: [...shapes, shape], shape };
}

export function commonPropertyValue(
  shapes: readonly Shape[],
  selectedIds: ReadonlySet<string>,
  key: PropertyKey,
): string {
  const selected = shapes.filter((shape) => selectedIds.has(shape.id));
  if (selected.length === 0) return "";

  const values = selected.map((shape) => {
    switch (key) {
      case "x":
        return String(shape.x);
      case "y":
        return String(shape.y);
      case "width": {
        if (shape.type === "text") return String(Math.round(shapeBounds(shape).width));
        return String(shape.width);
      }
      case "height": {
        if (shape.type === "text") return String(Math.round(shapeBounds(shape).height));
        return String(shape.height);
      }
      case "text":
        return shape.type === "text" ? shape.text : null;
      default: {
        const _exhaustive: never = key;
        return _exhaustive;
      }
    }
  });

  const defined = values.filter((value): value is string => value !== null);
  if (defined.length === 0) return "";
  const first = defined[0]!;
  return defined.every((value) => value === first) ? first : "";
}

export function selectionHasText(
  shapes: readonly Shape[],
  selectedIds: ReadonlySet<string>,
): boolean {
  return shapes.some((shape) => selectedIds.has(shape.id) && shape.type === "text");
}

export function applyProperty(
  shapes: readonly Shape[],
  selectedIds: ReadonlySet<string>,
  key: PropertyKey,
  raw: string,
): Shape[] {
  if (selectedIds.size === 0) return shapes as Shape[];

  if (key === "text") {
    if (raw.trim() === "") return shapes as Shape[];
    return shapes.map((shape) =>
      selectedIds.has(shape.id) && shape.type === "text" ? { ...shape, text: raw } : shape,
    );
  }

  const trimmed = raw.trim();
  if (trimmed === "") return shapes as Shape[];
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return shapes as Shape[];
  const value = Math.round(parsed);

  return shapes.map((shape) => {
    if (!selectedIds.has(shape.id)) return shape;
    switch (key) {
      case "x":
        return { ...shape, x: value };
      case "y":
        return { ...shape, y: value };
      case "width":
        if (shape.type === "text") return shape;
        return { ...shape, width: Math.max(MIN_SHAPE_SIZE, value) };
      case "height":
        if (shape.type === "text") return shape;
        return { ...shape, height: Math.max(MIN_SHAPE_SIZE, value) };
      default: {
        const _exhaustive: never = key;
        return _exhaustive;
      }
    }
  });
}
