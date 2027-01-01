/** @typedef {import("shared/properties/store").Shape} Shape */
/** @typedef {import("shared/properties/store").Bounds} Bounds */

export const RESIZE_HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
export const MIN_SHAPE_SIZE = 1;
export const HANDLE_SIZE = 8;

/**
 * @param {{ x: number, y: number }} a
 * @param {{ x: number, y: number }} b
 * @returns {Bounds}
 */
export function normalizeRect(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}

/**
 * @param {Bounds} a
 * @param {Bounds} b
 */
export function rectsIntersect(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * @param {Shape} shape
 * @returns {Bounds}
 */
export function shapeBounds(shape) {
  return { x: shape.x, y: shape.y, width: shape.width, height: shape.height };
}

/**
 * @param {readonly Shape[]} shapes
 * @param {Bounds} box
 * @returns {string[]}
 */
export function shapesIntersectingBox(shapes, box) {
  return shapes.filter((shape) => rectsIntersect(box, shapeBounds(shape))).map((shape) => shape.id);
}

/**
 * @param {Bounds} origin
 * @param {string} handle
 * @param {{ x: number, y: number }} pointer
 * @returns {Bounds}
 */
export function resizeBounds(origin, handle, pointer) {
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
    default:
      break;
  }

  return { x, y, width, height };
}

/**
 * @param {Bounds} bounds
 * @param {string} handle
 */
export function handleAnchor(bounds, handle) {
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
    default:
      return { x: cx, y: cy };
  }
}

/**
 * @param {{ x: number, y: number }} from
 * @param {{ x: number, y: number }} to
 * @param {number} [threshold]
 */
export function pointerMoved(from, to, threshold = 3) {
  return Math.hypot(to.x - from.x, to.y - from.y) >= threshold;
}
