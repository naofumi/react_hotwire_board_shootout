/** @typedef {"rectangle" | "ellipse" | "text"} ShapeType */
/** @typedef {"left" | "center" | "right"} TextAlign */
/** @typedef {"left" | "center" | "right" | "top" | "middle" | "bottom"} AlignEdge */
/** @typedef {"horizontal" | "vertical"} DistributeAxis */

/**
 * @typedef {object} Shape
 * @property {string} id
 * @property {ShapeType} type
 * @property {number} x
 * @property {number} y
 * @property {number} width
 * @property {number} height
 * @property {number} rotation
 * @property {number} cornerRadius
 * @property {string} fill
 * @property {number} fillOpacity
 * @property {string} stroke
 * @property {number} strokeWidth
 * @property {number} strokeOpacity
 * @property {number} opacity
 * @property {boolean} constraintLeft
 * @property {boolean} constraintRight
 * @property {boolean} constraintTop
 * @property {boolean} constraintBottom
 * @property {boolean} constraintCenterH
 * @property {boolean} constraintCenterV
 * @property {string} text
 * @property {number} fontSize
 * @property {number} fontWeight
 * @property {TextAlign} textAlign
 * @property {number} zIndex
 */

/**
 * @typedef {object} PropertiesState
 * @property {readonly Shape[]} shapes
 * @property {readonly string[]} selectedIds
 */

/**
 * @typedef {object} Bounds
 * @property {number} x
 * @property {number} y
 * @property {number} width
 * @property {number} height
 */

const GEOMETRY_KEYS = new Set(["x", "y", "width", "height"]);
const EVERY_SHAPE_KEYS = new Set([
  "x",
  "y",
  "width",
  "height",
  "rotation",
  "opacity",
  "fill",
  "fillOpacity",
  "stroke",
  "strokeWidth",
  "strokeOpacity",
  "constraintLeft",
  "constraintRight",
  "constraintTop",
  "constraintBottom",
  "constraintCenterH",
  "constraintCenterV",
]);
const RECTANGLE_ONLY_KEYS = new Set(["cornerRadius"]);
const TEXT_ONLY_KEYS = new Set(["text", "fontSize", "fontWeight", "textAlign"]);
const OPACITY_KEYS = new Set(["opacity", "fillOpacity", "strokeOpacity"]);
const NUMERIC_KEYS = new Set([
  "x",
  "y",
  "width",
  "height",
  "rotation",
  "cornerRadius",
  "fillOpacity",
  "strokeWidth",
  "strokeOpacity",
  "opacity",
  "fontSize",
  "fontWeight",
]);

/** @type {PropertiesState} */
let state = Object.freeze({ shapes: Object.freeze([]), selectedIds: Object.freeze([]) });

/** @type {Set<() => void>} */
const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

/**
 * @param {PropertiesState} next
 */
function setState(next) {
  state = Object.freeze({
    shapes: Object.freeze(next.shapes.slice()),
    selectedIds: Object.freeze(next.selectedIds.slice()),
  });
  emit();
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function parseNumber(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * @param {number} value
 */
function roundInt(value) {
  return Math.round(value);
}

/**
 * @param {number} value
 */
function clampOpacity(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * @param {number} value
 */
function clampSize(value) {
  return Math.max(1, value);
}

/**
 * @param {Shape} shape
 * @param {string} key
 */
export function shapeOwnsKey(shape, key) {
  if (EVERY_SHAPE_KEYS.has(key)) return true;
  if (RECTANGLE_ONLY_KEYS.has(key)) return shape.type === "rectangle";
  if (TEXT_ONLY_KEYS.has(key)) return shape.type === "text";
  return false;
}

/**
 * @param {PropertiesState} current
 * @returns {Bounds | null}
 */
export function selectionBounds(current) {
  if (current.selectedIds.length === 0) return null;
  const selected = new Set(current.selectedIds);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = false;
  for (const shape of current.shapes) {
    if (!selected.has(shape.id)) continue;
    found = true;
    minX = Math.min(minX, shape.x);
    minY = Math.min(minY, shape.y);
    maxX = Math.max(maxX, shape.x + shape.width);
    maxY = Math.max(maxY, shape.y + shape.height);
  }
  if (!found) return null;
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * @returns {PropertiesState}
 */
export function getState() {
  return state;
}

/**
 * @param {() => void} listener
 * @returns {() => void}
 */
export function subscribe(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * @param {readonly Shape[]} shapes
 */
export function hydrate(shapes) {
  setState({
    shapes: shapes.map((shape) => ({ ...shape })),
    selectedIds: [],
  });
}

/**
 * @param {readonly string[]} ids
 */
export function select(ids) {
  const known = new Set(state.shapes.map((shape) => shape.id));
  const next = [];
  const seen = new Set();
  for (const id of ids) {
    if (!known.has(id) || seen.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  setState({ shapes: state.shapes, selectedIds: next });
}

/**
 * @param {string} id
 */
export function toggleSelect(id) {
  if (!state.shapes.some((shape) => shape.id === id)) return;
  const index = state.selectedIds.indexOf(id);
  if (index >= 0) {
    const next = state.selectedIds.slice();
    next.splice(index, 1);
    setState({ shapes: state.shapes, selectedIds: next });
    return;
  }
  setState({ shapes: state.shapes, selectedIds: [...state.selectedIds, id] });
}

export function clearSelection() {
  if (state.selectedIds.length === 0) return;
  setState({ shapes: state.shapes, selectedIds: [] });
}

/**
 * @param {number} dx
 * @param {number} dy
 */
export function moveBy(dx, dy) {
  if (state.selectedIds.length === 0) return;
  if (dx === 0 && dy === 0) return;
  const selected = new Set(state.selectedIds);
  const shapes = state.shapes.map((shape) => {
    if (!selected.has(shape.id)) return shape;
    return {
      ...shape,
      x: roundInt(shape.x + dx),
      y: roundInt(shape.y + dy),
    };
  });
  setState({ shapes, selectedIds: state.selectedIds });
}

/**
 * @param {string} id
 * @param {Bounds} bounds
 */
export function resizeTo(id, bounds) {
  const shapes = state.shapes.map((shape) => {
    if (shape.id !== id) return shape;
    return {
      ...shape,
      x: roundInt(bounds.x),
      y: roundInt(bounds.y),
      width: roundInt(clampSize(bounds.width)),
      height: roundInt(clampSize(bounds.height)),
    };
  });
  setState({ shapes, selectedIds: state.selectedIds });
}

/**
 * @param {Shape} shape
 * @param {string} key
 * @param {unknown} value
 * @returns {Shape | null}
 */
function applyPropertyToShape(shape, key, value) {
  if (!shapeOwnsKey(shape, key)) return null;

  if (key === "text" || key === "fill" || key === "stroke" || key === "textAlign") {
    if (typeof value !== "string") return null;
    return { ...shape, [key]: value };
  }

  if (
    key === "constraintLeft" ||
    key === "constraintRight" ||
    key === "constraintTop" ||
    key === "constraintBottom" ||
    key === "constraintCenterH" ||
    key === "constraintCenterV"
  ) {
    if (typeof value !== "boolean") return null;
    return { ...shape, [key]: value };
  }

  const number = parseNumber(value);
  if (number === null) return null;

  if (OPACITY_KEYS.has(key)) {
    return { ...shape, [key]: clampOpacity(number) };
  }

  if (key === "width" || key === "height") {
    return { ...shape, [key]: roundInt(clampSize(number)) };
  }

  if (GEOMETRY_KEYS.has(key) || key === "rotation" || key === "cornerRadius" || key === "strokeWidth" || key === "fontSize" || key === "fontWeight") {
    return { ...shape, [key]: roundInt(number) };
  }

  return null;
}

/**
 * @param {string} key
 * @param {unknown} value
 */
export function setProperty(key, value) {
  if (state.selectedIds.length === 0) return;

  if ((key === "x" || key === "y") && state.selectedIds.length >= 2) {
    const bounds = selectionBounds(state);
    if (!bounds) return;
    const number = parseNumber(value);
    if (number === null) return;
    const target = roundInt(number);
    if (key === "x") moveBy(target - bounds.x, 0);
    else moveBy(0, target - bounds.y);
    return;
  }

  if ((key === "width" || key === "height") && state.selectedIds.length >= 2) {
    return;
  }

  const selected = new Set(state.selectedIds);
  let changed = false;
  const shapes = state.shapes.map((shape) => {
    if (!selected.has(shape.id)) return shape;
    const next = applyPropertyToShape(shape, key, value);
    if (!next) return shape;
    if (next === shape) return shape;
    changed = true;
    return next;
  });
  if (!changed) return;
  setState({ shapes, selectedIds: state.selectedIds });
}

/**
 * @param {AlignEdge} edge
 */
export function align(edge) {
  if (state.selectedIds.length < 2) return;
  const bounds = selectionBounds(state);
  if (!bounds) return;
  const selected = new Set(state.selectedIds);
  const shapes = state.shapes.map((shape) => {
    if (!selected.has(shape.id)) return shape;
    switch (edge) {
      case "left":
        return { ...shape, x: roundInt(bounds.x) };
      case "center":
        return { ...shape, x: roundInt(bounds.x + bounds.width / 2 - shape.width / 2) };
      case "right":
        return { ...shape, x: roundInt(bounds.x + bounds.width - shape.width) };
      case "top":
        return { ...shape, y: roundInt(bounds.y) };
      case "middle":
        return { ...shape, y: roundInt(bounds.y + bounds.height / 2 - shape.height / 2) };
      case "bottom":
        return { ...shape, y: roundInt(bounds.y + bounds.height - shape.height) };
      default:
        return shape;
    }
  });
  setState({ shapes, selectedIds: state.selectedIds });
}

/**
 * @param {DistributeAxis} axis
 */
export function distribute(axis) {
  if (state.selectedIds.length < 2) return;
  const selected = new Set(state.selectedIds);
  const items = state.shapes.filter((shape) => selected.has(shape.id));
  if (items.length < 2) return;

  if (axis === "horizontal") {
    const ordered = items.slice().sort((a, b) => a.x - b.x || a.id.localeCompare(b.id));
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    const span = last.x + last.width - first.x;
    const totalWidth = ordered.reduce((sum, shape) => sum + shape.width, 0);
    const gap = (span - totalWidth) / (ordered.length - 1);
    let cursor = first.x;
    /** @type {Map<string, number>} */
    const nextX = new Map();
    for (const shape of ordered) {
      nextX.set(shape.id, roundInt(cursor));
      cursor += shape.width + gap;
    }
    const shapes = state.shapes.map((shape) => {
      if (!nextX.has(shape.id)) return shape;
      return { ...shape, x: /** @type {number} */ (nextX.get(shape.id)) };
    });
    setState({ shapes, selectedIds: state.selectedIds });
    return;
  }

  const ordered = items.slice().sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  const span = last.y + last.height - first.y;
  const totalHeight = ordered.reduce((sum, shape) => sum + shape.height, 0);
  const gap = (span - totalHeight) / (ordered.length - 1);
  let cursor = first.y;
  /** @type {Map<string, number>} */
  const nextY = new Map();
  for (const shape of ordered) {
    nextY.set(shape.id, roundInt(cursor));
    cursor += shape.height + gap;
  }
  const shapes = state.shapes.map((shape) => {
    if (!nextY.has(shape.id)) return shape;
    return { ...shape, y: /** @type {number} */ (nextY.get(shape.id)) };
  });
  setState({ shapes, selectedIds: state.selectedIds });
}

/** Test helper: reset listeners between vitest cases. */
export function __resetStoreForTests() {
  listeners.clear();
  state = Object.freeze({ shapes: Object.freeze([]), selectedIds: Object.freeze([]) });
}

export const OWNED_KEYS = {
  every: EVERY_SHAPE_KEYS,
  rectangleOnly: RECTANGLE_ONLY_KEYS,
  textOnly: TEXT_ONLY_KEYS,
  numeric: NUMERIC_KEYS,
};
