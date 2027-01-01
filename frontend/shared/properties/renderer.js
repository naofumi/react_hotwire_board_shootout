import {
  HANDLE_SIZE,
  RESIZE_HANDLES,
  handleAnchor,
  normalizeRect,
  pointerMoved,
  resizeBounds,
  shapeBounds,
  shapesIntersectingBox,
} from "shared/properties/geometry";
import {
  clearSelection,
  getState,
  moveBy,
  resizeTo,
  select,
  subscribe,
  toggleSelect,
} from "shared/properties/store";

/** @typedef {import("shared/properties/store").Shape} Shape */
/** @typedef {import("shared/properties/store").Bounds} Bounds */

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * @param {Shape} shape
 * @param {Element} node
 */
function applyCommonAttrs(shape, node) {
  node.setAttribute("data-testid", "shape");
  node.setAttribute("data-shape-id", shape.id);
  node.setAttribute("data-shape-type", shape.type);
  node.setAttribute("opacity", String(shape.opacity));
  node.style.fill = shape.fill;
  node.style.fillOpacity = String(shape.fillOpacity);
  node.style.stroke = shape.stroke;
  node.style.strokeWidth = String(shape.strokeWidth);
  node.style.strokeOpacity = String(shape.strokeOpacity);
  if (shape.rotation) {
    const cx = shape.x + shape.width / 2;
    const cy = shape.y + shape.height / 2;
    node.setAttribute("transform", `rotate(${shape.rotation} ${cx} ${cy})`);
  } else {
    node.removeAttribute("transform");
  }
}

/**
 * @param {Shape} shape
 * @returns {SVGElement}
 */
function createShapeNode(shape) {
  /** @type {SVGElement} */
  let node;
  if (shape.type === "rectangle") {
    node = document.createElementNS(SVG_NS, "rect");
    node.setAttribute("rx", String(shape.cornerRadius));
    node.setAttribute("ry", String(shape.cornerRadius));
  } else if (shape.type === "ellipse") {
    node = document.createElementNS(SVG_NS, "ellipse");
  } else {
    node = document.createElementNS(SVG_NS, "text");
    node.setAttribute("dominant-baseline", "hanging");
    node.style.fontSize = `${shape.fontSize}px`;
    node.style.fontWeight = String(shape.fontWeight);
    node.style.textAnchor =
      shape.textAlign === "center" ? "middle" : shape.textAlign === "right" ? "end" : "start";
  }
  updateShapeNode(shape, node, false);
  return node;
}

/**
 * @param {Shape} shape
 * @param {Element} node
 * @param {boolean} selected
 */
function updateShapeNode(shape, node, selected) {
  applyCommonAttrs(shape, node);
  node.setAttribute("data-selected", selected ? "true" : "false");

  if (shape.type === "rectangle") {
    node.setAttribute("x", String(shape.x));
    node.setAttribute("y", String(shape.y));
    node.setAttribute("width", String(shape.width));
    node.setAttribute("height", String(shape.height));
    node.setAttribute("rx", String(shape.cornerRadius));
    node.setAttribute("ry", String(shape.cornerRadius));
    return;
  }

  if (shape.type === "ellipse") {
    node.setAttribute("cx", String(shape.x + shape.width / 2));
    node.setAttribute("cy", String(shape.y + shape.height / 2));
    node.setAttribute("rx", String(shape.width / 2));
    node.setAttribute("ry", String(shape.height / 2));
    return;
  }

  const anchorX =
    shape.textAlign === "center"
      ? shape.x + shape.width / 2
      : shape.textAlign === "right"
        ? shape.x + shape.width
        : shape.x;
  node.setAttribute("x", String(anchorX));
  node.setAttribute("y", String(shape.y));
  node.style.fontSize = `${shape.fontSize}px`;
  node.style.fontWeight = String(shape.fontWeight);
  node.style.textAnchor =
    shape.textAlign === "center" ? "middle" : shape.textAlign === "right" ? "end" : "start";
  if (node.textContent !== shape.text) node.textContent = shape.text;
}

/**
 * @param {HTMLElement} host
 * @returns {{ destroy: () => void }}
 */
export function mountPropertiesCanvas(host) {
  host.replaceChildren();
  host.classList.add("properties-canvas-host");
  host.tabIndex = 0;

  const root = document.createElement("div");
  root.className = "properties-canvas-root";
  root.dataset.testid = "properties-canvas-surface";

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.classList.add("properties-scene");
  svg.setAttribute("data-testid", "properties-scene");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");

  const shapesLayer = document.createElementNS(SVG_NS, "g");
  shapesLayer.classList.add("properties-shapes");

  const overlayLayer = document.createElementNS(SVG_NS, "g");
  overlayLayer.classList.add("properties-overlay");

  const marquee = document.createElementNS(SVG_NS, "rect");
  marquee.classList.add("properties-selection-box");
  marquee.setAttribute("data-testid", "selection-box");
  marquee.setAttribute("hidden", "");
  marquee.setAttribute("pointer-events", "none");

  const handlesGroup = document.createElementNS(SVG_NS, "g");
  handlesGroup.classList.add("properties-resize-handles");
  handlesGroup.setAttribute("pointer-events", "all");

  /** @type {Map<string, SVGRectElement>} */
  const handleNodes = new Map();
  for (const handle of RESIZE_HANDLES) {
    const node = document.createElementNS(SVG_NS, "rect");
    node.classList.add("properties-resize-handle");
    node.setAttribute("data-testid", "resize-handle");
    node.setAttribute("data-handle", handle);
    node.setAttribute("width", String(HANDLE_SIZE));
    node.setAttribute("height", String(HANDLE_SIZE));
    node.setAttribute("hidden", "");
    handleNodes.set(handle, node);
    handlesGroup.appendChild(node);
  }

  overlayLayer.append(marquee, handlesGroup);
  svg.append(shapesLayer, overlayLayer);
  root.appendChild(svg);
  host.appendChild(root);

  /** @type {Map<string, SVGElement>} */
  const shapeNodes = new Map();
  /** @type {Map<string, Shape>} */
  const renderedShapes = new Map();
  /** @type {readonly string[]} */
  let renderedSelectedIds = [];
  let renderedOrderKey = "";

  /**
   * @param {MouseEvent | PointerEvent} event
   */
  function clientToDoc(event) {
    const rect = svg.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  /**
   * @param {Shape | undefined} prev
   * @param {Shape} next
   */
  function shapeNeedsUpdate(prev, next) {
    if (!prev) return true;
    return (
      prev.x !== next.x ||
      prev.y !== next.y ||
      prev.width !== next.width ||
      prev.height !== next.height ||
      prev.rotation !== next.rotation ||
      prev.cornerRadius !== next.cornerRadius ||
      prev.fill !== next.fill ||
      prev.fillOpacity !== next.fillOpacity ||
      prev.stroke !== next.stroke ||
      prev.strokeWidth !== next.strokeWidth ||
      prev.strokeOpacity !== next.strokeOpacity ||
      prev.opacity !== next.opacity ||
      prev.text !== next.text ||
      prev.fontSize !== next.fontSize ||
      prev.fontWeight !== next.fontWeight ||
      prev.textAlign !== next.textAlign ||
      prev.type !== next.type ||
      prev.zIndex !== next.zIndex
    );
  }

  function syncFromStore() {
    const current = getState();
    const selected = new Set(current.selectedIds);
    const prevSelected = new Set(renderedSelectedIds);
    const nextIds = new Set(current.shapes.map((shape) => shape.id));

    for (const [id, node] of shapeNodes) {
      if (!nextIds.has(id)) {
        node.remove();
        shapeNodes.delete(id);
        renderedShapes.delete(id);
      }
    }

    const ordered = current.shapes.slice().sort((a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id));
    const orderKey = ordered.map((shape) => shape.id).join(",");
    const reorder = orderKey !== renderedOrderKey;

    for (const shape of ordered) {
      let node = shapeNodes.get(shape.id);
      const prev = renderedShapes.get(shape.id);
      const selectedChanged = selected.has(shape.id) !== prevSelected.has(shape.id);
      if (!node) {
        node = createShapeNode(shape);
        shapeNodes.set(shape.id, node);
        updateShapeNode(shape, node, selected.has(shape.id));
        shapesLayer.appendChild(node);
      } else if (shapeNeedsUpdate(prev, shape) || selectedChanged) {
        updateShapeNode(shape, node, selected.has(shape.id));
      }
      if (reorder) shapesLayer.appendChild(node);
      renderedShapes.set(shape.id, shape);
    }

    renderedOrderKey = orderKey;
    renderedSelectedIds = current.selectedIds;

    const single =
      current.selectedIds.length === 1
        ? current.shapes.find((shape) => shape.id === current.selectedIds[0])
        : null;
    if (single) {
      const bounds = shapeBounds(single);
      const half = HANDLE_SIZE / 2;
      for (const handle of RESIZE_HANDLES) {
        const node = handleNodes.get(handle);
        if (!node) continue;
        const anchor = handleAnchor(bounds, handle);
        node.setAttribute("x", String(anchor.x - half));
        node.setAttribute("y", String(anchor.y - half));
        node.removeAttribute("hidden");
      }
    } else {
      for (const node of handleNodes.values()) node.setAttribute("hidden", "");
    }
  }

  /** @type {null | {
   *   kind: "marquee",
   *   pointerId: number,
   *   start: {x:number,y:number},
   *   end: {x:number,y:number},
   *   shift: boolean,
   *   originIds: readonly string[],
   * }} */
  let gesture = null;

  /** @type {null | {
   *   kind: "move",
   *   pointerId: number,
   *   start: {x:number,y:number},
   *   last: {x:number,y:number},
   *   moved: boolean,
   *   anchorId: string,
   * }} */
  let moveGesture = null;

  /** @type {null | {
   *   kind: "resize",
   *   pointerId: number,
   *   handle: string,
   *   shapeId: string,
   *   origin: Bounds,
   * }} */
  let resizeGesture = null;

  /**
   * @param {Bounds | null} box
   */
  function setMarquee(box) {
    if (!box || (box.width === 0 && box.height === 0)) {
      marquee.setAttribute("hidden", "");
      return;
    }
    marquee.removeAttribute("hidden");
    marquee.setAttribute("x", String(box.x));
    marquee.setAttribute("y", String(box.y));
    marquee.setAttribute("width", String(box.width));
    marquee.setAttribute("height", String(box.height));
  }

  /**
   * @param {PointerEvent} event
   */
  function onPointerDown(event) {
    if (event.button !== 0) return;
    const point = clientToDoc(event);
    const target = /** @type {Element | null} */ (event.target);
    const handle = target?.closest?.("[data-testid='resize-handle']");
    if (handle instanceof Element) {
      const current = getState();
      if (current.selectedIds.length !== 1) return;
      const shapeId = current.selectedIds[0];
      const shape = current.shapes.find((item) => item.id === shapeId);
      if (!shape) return;
      resizeGesture = {
        kind: "resize",
        pointerId: event.pointerId,
        handle: handle.getAttribute("data-handle") || "se",
        shapeId,
        origin: shapeBounds(shape),
      };
      svg.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }

    const shapeNode = target?.closest?.("[data-testid='shape']");
    if (shapeNode instanceof Element) {
      const id = shapeNode.getAttribute("data-shape-id");
      if (!id) return;
      if (event.shiftKey) {
        toggleSelect(id);
      } else if (!getState().selectedIds.includes(id)) {
        select([id]);
      }
      moveGesture = {
        kind: "move",
        pointerId: event.pointerId,
        start: point,
        last: point,
        moved: false,
        anchorId: id,
      };
      svg.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }

    gesture = {
      kind: "marquee",
      pointerId: event.pointerId,
      start: point,
      end: point,
      shift: event.shiftKey,
      originIds: getState().selectedIds.slice(),
    };
    if (!event.shiftKey) clearSelection();
    setMarquee(normalizeRect(point, point));
    svg.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  /**
   * @param {PointerEvent} event
   */
  function onPointerMove(event) {
    const point = clientToDoc(event);

    if (resizeGesture && resizeGesture.pointerId === event.pointerId) {
      const next = resizeBounds(resizeGesture.origin, resizeGesture.handle, point);
      resizeTo(resizeGesture.shapeId, next);
      return;
    }

    if (moveGesture && moveGesture.pointerId === event.pointerId) {
      if (!moveGesture.moved && !pointerMoved(moveGesture.start, point)) return;
      moveGesture.moved = true;
      const dx = point.x - moveGesture.last.x;
      const dy = point.y - moveGesture.last.y;
      moveGesture.last = point;
      if (dx !== 0 || dy !== 0) moveBy(dx, dy);
      return;
    }

    if (gesture && gesture.pointerId === event.pointerId) {
      gesture.end = point;
      const box = normalizeRect(gesture.start, gesture.end);
      setMarquee(box);
      const hits = shapesIntersectingBox(getState().shapes, box);
      if (gesture.shift) {
        const union = new Set(gesture.originIds);
        for (const id of hits) union.add(id);
        select([...union]);
      } else {
        select(hits);
      }
    }
  }

  /**
   * @param {PointerEvent} event
   */
  function onPointerUp(event) {
    if (resizeGesture && resizeGesture.pointerId === event.pointerId) {
      resizeGesture = null;
      setMarquee(null);
      return;
    }

    if (moveGesture && moveGesture.pointerId === event.pointerId) {
      if (!moveGesture.moved) {
        if (!event.shiftKey) select([moveGesture.anchorId]);
      }
      moveGesture = null;
      return;
    }

    if (gesture && gesture.pointerId === event.pointerId) {
      const box = normalizeRect(gesture.start, gesture.end);
      const hits = shapesIntersectingBox(getState().shapes, box);
      if (hits.length === 0 && !pointerMoved(gesture.start, gesture.end)) {
        if (!gesture.shift) clearSelection();
      } else if (gesture.shift) {
        const union = new Set(gesture.originIds);
        for (const id of hits) union.add(id);
        select([...union]);
      } else if (hits.length > 0) {
        select(hits);
      }
      gesture = null;
      setMarquee(null);
    }
  }

  svg.addEventListener("pointerdown", onPointerDown);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerup", onPointerUp);
  svg.addEventListener("pointercancel", onPointerUp);

  const unsubscribe = subscribe(syncFromStore);
  syncFromStore();

  window.getPropertiesStateForTest = () => {
    const current = getState();
    return {
      shapes: current.shapes.map((shape) => ({ ...shape })),
      selectedIds: current.selectedIds.slice(),
    };
  };
  window.setPropertiesSelectionForTest = (ids) => {
    select(ids);
  };

  return {
    destroy() {
      unsubscribe();
      svg.removeEventListener("pointerdown", onPointerDown);
      svg.removeEventListener("pointermove", onPointerMove);
      svg.removeEventListener("pointerup", onPointerUp);
      svg.removeEventListener("pointercancel", onPointerUp);
      delete window.getPropertiesStateForTest;
      delete window.setPropertiesSelectionForTest;
      host.replaceChildren();
    },
  };
}
