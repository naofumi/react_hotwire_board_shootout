import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { cameraTransform, DEFAULT_CAMERA, panCamera, screenToDocument, setZoom, wheelZoom } from "./camera";
import { createBoxShape, type Tool } from "./documentOps";
import {
  applyBoundsToShape,
  replaceShape,
  resizeBounds,
  selectionBoundsFor,
  shapesWithGesture,
  translateShapes,
  type MoveGesture,
  type ResizeGesture,
  type ResizeHandleId,
  type TransformGesture,
} from "./geometry";
import { ResizeHandles } from "./ResizeHandles";
import { ShapeLayer } from "./ShapeNode";
import {
  applyMarqueeSelection,
  clearSelectionIds,
  marqueeRect,
  pointerMoved,
  selectOnly,
  shapeBounds,
  shapesIntersectingMarquee,
  toggleSelection,
  type Marquee,
} from "./selection";
import type { Camera, Point, Shape } from "./types";

declare global {
  interface Window {
    setCanvasZoomForTest?: (level: number) => void;
  }
}

type Pan = { pointerId: number; x: number; y: number };

type MarqueeGesture = {
  pointerId: number;
  shift: boolean;
  startScreen: Point;
  marquee: Marquee;
};

type CreateGesture = {
  pointerId: number;
  type: "rectangle" | "ellipse";
  startDoc: Point;
  startScreen: Point;
  currentDoc: Point;
};

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}

function shapeIdFromTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const shape = target.closest('[data-testid="shape"]');
  return shape?.getAttribute("data-shape-id") ?? null;
}

function handleFromTarget(target: EventTarget | null): ResizeHandleId | null {
  if (!(target instanceof Element)) return null;
  const handle = target.closest('[data-testid="resize-handle"]');
  const value = handle?.getAttribute("data-handle");
  if (
    value === "nw" ||
    value === "n" ||
    value === "ne" ||
    value === "e" ||
    value === "se" ||
    value === "s" ||
    value === "sw" ||
    value === "w"
  ) {
    return value;
  }
  return null;
}

function viewportPoint(viewport: HTMLElement, clientX: number, clientY: number): Point {
  const bounds = viewport.getBoundingClientRect();
  return { x: clientX - bounds.left, y: clientY - bounds.top };
}

export function CanvasViewport({
  shapes,
  selectedIds,
  tool,
  onShapesCommit,
  onSelectedIdsChange,
  onToolChange,
  onNudge,
  onDuplicate,
  onDelete,
  onBringForward,
  onSendBackward,
  onCreateText,
  onUndo,
  onRedo,
  onEscape,
  viewportRef,
}: {
  readonly shapes: readonly Shape[];
  readonly selectedIds: ReadonlySet<string>;
  readonly tool: Tool;
  readonly onShapesCommit: (shapes: readonly Shape[], selectedIds?: ReadonlySet<string>) => void;
  readonly onSelectedIdsChange: (selectedIds: ReadonlySet<string>) => void;
  readonly onToolChange: (tool: Tool) => void;
  readonly onNudge: (key: string, shift: boolean) => void;
  readonly onDuplicate: () => void;
  readonly onDelete: () => void;
  readonly onBringForward: () => void;
  readonly onSendBackward: () => void;
  readonly onCreateText: (point: Point) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onEscape: () => void;
  readonly viewportRef: RefObject<HTMLDivElement | null>;
}) {
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [marquee, setMarquee] = useState<Marquee | null>(null);
  const [transform, setTransform] = useState<TransformGesture | null>(null);
  const [createPreview, setCreatePreview] = useState<CreateGesture | null>(null);
  const [panning, setPanning] = useState(false);
  const panRef = useRef<Pan | null>(null);
  const marqueeRef = useRef<MarqueeGesture | null>(null);
  const transformRef = useRef<TransformGesture | null>(null);
  const createRef = useRef<CreateGesture | null>(null);
  const spaceHeld = useRef(false);
  const cameraRef = useRef(camera);
  const shapesRef = useRef(shapes);
  const selectedIdsRef = useRef(selectedIds);
  const toolRef = useRef(tool);
  const onShapesCommitRef = useRef(onShapesCommit);
  const onSelectedIdsChangeRef = useRef(onSelectedIdsChange);
  const onToolChangeRef = useRef(onToolChange);
  const onNudgeRef = useRef(onNudge);
  const onDuplicateRef = useRef(onDuplicate);
  const onDeleteRef = useRef(onDelete);
  const onBringForwardRef = useRef(onBringForward);
  const onSendBackwardRef = useRef(onSendBackward);
  const onCreateTextRef = useRef(onCreateText);
  const onUndoRef = useRef(onUndo);
  const onRedoRef = useRef(onRedo);
  const onEscapeRef = useRef(onEscape);

  cameraRef.current = camera;
  shapesRef.current = shapes;
  selectedIdsRef.current = selectedIds;
  toolRef.current = tool;
  onShapesCommitRef.current = onShapesCommit;
  onSelectedIdsChangeRef.current = onSelectedIdsChange;
  onToolChangeRef.current = onToolChange;
  onNudgeRef.current = onNudge;
  onDuplicateRef.current = onDuplicate;
  onDeleteRef.current = onDelete;
  onBringForwardRef.current = onBringForward;
  onSendBackwardRef.current = onSendBackward;
  onCreateTextRef.current = onCreateText;
  onUndoRef.current = onUndo;
  onRedoRef.current = onRedo;
  onEscapeRef.current = onEscape;
  transformRef.current = transform;
  createRef.current = createPreview;

  useLayoutEffect(() => {
    window.setCanvasZoomForTest = (level) => {
      flushSync(() => setCamera((current) => setZoom(current, level)));
    };
    return () => {
      delete window.setCanvasZoomForTest;
    };
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = viewport.getBoundingClientRect();
      const cursor = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      setCamera((current) => {
        const nextCamera = wheelZoom(current, cursor, event.deltaY);
        const create = createRef.current;
        if (create) {
          const next = {
            ...create,
            startDoc: screenToDocument(nextCamera, create.startScreen),
            currentDoc: screenToDocument(nextCamera, {
              x: event.clientX - bounds.left,
              y: event.clientY - bounds.top,
            }),
          };
          createRef.current = next;
          setCreatePreview(next);
        }
        return nextCamera;
      });
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [viewportRef]);

  useEffect(() => {
    const releasePointer = (pointerId: number) => {
      const viewport = viewportRef.current;
      if (viewport?.hasPointerCapture(pointerId)) {
        viewport.releasePointerCapture(pointerId);
      }
    };

    const cancelTransform = () => {
      const gesture = transformRef.current;
      if (!gesture) return;
      transformRef.current = null;
      setTransform(null);
      releasePointer(gesture.pointerId);
    };

    const cancelCreate = () => {
      const gesture = createRef.current;
      if (!gesture) return;
      createRef.current = null;
      setCreatePreview(null);
      releasePointer(gesture.pointerId);
    };

    const canvasFocused = () => {
      const viewport = viewportRef.current;
      if (!viewport) return false;
      const active = document.activeElement;
      return active === viewport || (active instanceof Node && viewport.contains(active));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && !isEditable(event.target)) {
        event.preventDefault();
        spaceHeld.current = true;
        return;
      }

      if (event.key === "Escape" && !isEditable(event.target)) {
        event.preventDefault();
        if (transformRef.current) {
          cancelTransform();
          return;
        }
        if (createRef.current) {
          cancelCreate();
          return;
        }
        if (marqueeRef.current) {
          const gesture = marqueeRef.current;
          marqueeRef.current = null;
          setMarquee(null);
          releasePointer(gesture.pointerId);
          return;
        }
        onEscapeRef.current();
        return;
      }

      if (isEditable(event.target) || !canvasFocused()) return;
      if (transformRef.current || marqueeRef.current || createRef.current) return;

      const meta = event.metaKey || event.ctrlKey;

      if (meta && (event.key === "z" || event.key === "Z")) {
        event.preventDefault();
        if (event.shiftKey) onRedoRef.current();
        else onUndoRef.current();
        return;
      }
      if (meta && (event.key === "y" || event.key === "Y")) {
        event.preventDefault();
        onRedoRef.current();
        return;
      }
      if (meta && (event.key === "d" || event.key === "D")) {
        event.preventDefault();
        onDuplicateRef.current();
        return;
      }
      if (meta && event.key === "]") {
        event.preventDefault();
        onBringForwardRef.current();
        return;
      }
      if (meta && event.key === "[") {
        event.preventDefault();
        onSendBackwardRef.current();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        onDeleteRef.current();
        return;
      }

      const deltaKey = event.key;
      if (
        deltaKey !== "ArrowLeft" &&
        deltaKey !== "ArrowRight" &&
        deltaKey !== "ArrowUp" &&
        deltaKey !== "ArrowDown"
      ) {
        return;
      }
      event.preventDefault();
      onNudgeRef.current(deltaKey, event.shiftKey);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") spaceHeld.current = false;
    };
    const onBlur = () => {
      spaceHeld.current = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [viewportRef]);

  const boundsForShape = (shape: Shape) => {
    const el = viewportRef.current?.querySelector(
      `[data-testid="shape"][data-shape-id="${CSS.escape(shape.id)}"]`,
    );
    if (el instanceof SVGGraphicsElement) {
      const box = el.getBBox();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    }
    return shapeBounds(shape);
  };

  const finishMarquee = (gesture: MarqueeGesture, endScreen: Point) => {
    marqueeRef.current = null;
    setMarquee(null);
    if (!pointerMoved(gesture.startScreen, endScreen)) {
      onSelectedIdsChangeRef.current(clearSelectionIds());
      return;
    }
    const endDoc = screenToDocument(cameraRef.current, endScreen);
    const finalMarquee = { start: gesture.marquee.start, end: endDoc };
    const hits = shapesIntersectingMarquee(shapesRef.current, finalMarquee, boundsForShape);
    onSelectedIdsChangeRef.current(
      applyMarqueeSelection(selectedIdsRef.current, hits, gesture.shift),
    );
  };

  const commitTransform = (gesture: TransformGesture) => {
    transformRef.current = null;
    setTransform(null);
    if (gesture.kind === "move") {
      if (gesture.delta.x === 0 && gesture.delta.y === 0) {
        // Plain click on a shape selects only that shape (including within a multi-selection).
        if (gesture.ids.size !== 1 || !gesture.ids.has(gesture.anchorId)) {
          onSelectedIdsChangeRef.current(selectOnly(gesture.anchorId));
        }
        return;
      }
      // Commit point: move gesture end
      onShapesCommitRef.current(translateShapes(shapesRef.current, gesture.ids, gesture.delta));
      return;
    }
    const current = shapesRef.current.find((shape) => shape.id === gesture.shapeId);
    if (!current) return;
    // Commit point: resize gesture end
    onShapesCommitRef.current(
      replaceShape(shapesRef.current, applyBoundsToShape(current, gesture.bounds)),
    );
  };

  const commitCreate = (gesture: CreateGesture, endScreen: Point) => {
    createRef.current = null;
    setCreatePreview(null);
    if (!pointerMoved(gesture.startScreen, endScreen)) return;
    const camera = cameraRef.current;
    // Re-project both corners with the current camera so a mid-drag zoom
    // cannot mix pre- and post-zoom document points.
    const startDoc = screenToDocument(camera, gesture.startScreen);
    const endDoc = screenToDocument(camera, endScreen);
    const created = createBoxShape(shapesRef.current, gesture.type, startDoc, endDoc);
    // Commit point: shape creation
    onShapesCommitRef.current(created.shapes, selectOnly(created.shape.id));
    onToolChangeRef.current("select");
    viewportRef.current?.focus({ preventScroll: true });
  };

  // Native capture-phase pointerup so gesture commits (and save fetch) run inside
  // Playwright's mouse.up, before withForceSaveError unroutes X-Force-Error.
  // React's synthetic pointerup can land after mouse.up returns under capture.
  const endPointerGesture = (pointerId: number, clientX: number, clientY: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    if (panRef.current?.pointerId === pointerId) {
      panRef.current = null;
      setPanning(false);
    }
    const screen = viewportPoint(viewport, clientX, clientY);
    const createGesture = createRef.current;
    if (createGesture?.pointerId === pointerId) {
      commitCreate(createGesture, screen);
      return;
    }
    const transformGesture = transformRef.current;
    if (transformGesture?.pointerId === pointerId) {
      commitTransform(transformGesture);
      return;
    }
    const gesture = marqueeRef.current;
    if (gesture?.pointerId === pointerId) {
      finishMarquee(gesture, screen);
    }
  };

  const endPointerGestureRef = useRef(endPointerGesture);
  endPointerGestureRef.current = endPointerGesture;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onNativePointerUp = (event: PointerEvent) => {
      endPointerGestureRef.current(event.pointerId, event.clientX, event.clientY);
    };
    viewport.addEventListener("pointerup", onNativePointerUp, true);
    viewport.addEventListener("pointercancel", onNativePointerUp, true);
    return () => {
      viewport.removeEventListener("pointerup", onNativePointerUp, true);
      viewport.removeEventListener("pointercancel", onNativePointerUp, true);
    };
  }, [viewportRef]);

  const beginMove = (
    viewport: HTMLDivElement,
    event: ReactPointerEvent<HTMLDivElement>,
    ids: ReadonlySet<string>,
    anchorId: string,
  ) => {
    const screen = viewportPoint(viewport, event.clientX, event.clientY);
    const doc = screenToDocument(cameraRef.current, screen);
    const gesture: MoveGesture = {
      kind: "move",
      pointerId: event.pointerId,
      startDoc: doc,
      startScreen: screen,
      ids,
      anchorId,
      delta: { x: 0, y: 0 },
    };
    transformRef.current = gesture;
    setTransform(gesture);
    viewport.setPointerCapture(event.pointerId);
  };

  const onHandlePointerDown = (
    handle: ResizeHandleId,
    event: ReactPointerEvent<SVGRectElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const selectedId = [...selectedIdsRef.current][0];
    if (!selectedId || selectedIdsRef.current.size !== 1) return;
    const shape = shapesRef.current.find((entry) => entry.id === selectedId);
    if (!shape) return;
    const originBounds = selectionBoundsFor(shape, boundsForShape);
    const gesture: ResizeGesture = {
      kind: "resize",
      pointerId: event.pointerId,
      handle,
      shapeId: selectedId,
      originBounds,
      bounds: originBounds,
    };
    transformRef.current = gesture;
    setTransform(gesture);
    viewport.setPointerCapture(event.pointerId);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const startsPan = event.button === 1 || (event.button === 0 && spaceHeld.current);
    if (startsPan) {
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      panRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      setPanning(true);
      return;
    }
    if (event.button !== 0) return;
    if (handleFromTarget(event.target)) return;

    const currentTool = toolRef.current;
    const viewport = event.currentTarget;
    const screen = viewportPoint(viewport, event.clientX, event.clientY);
    const doc = screenToDocument(cameraRef.current, screen);

    if (currentTool === "rectangle" || currentTool === "ellipse") {
      event.preventDefault();
      viewport.focus({ preventScroll: true });
      const gesture: CreateGesture = {
        pointerId: event.pointerId,
        type: currentTool,
        startDoc: doc,
        startScreen: screen,
        currentDoc: doc,
      };
      createRef.current = gesture;
      setCreatePreview(gesture);
      viewport.setPointerCapture(event.pointerId);
      return;
    }

    if (currentTool === "text") {
      event.preventDefault();
      onCreateTextRef.current(doc);
      return;
    }

    const shapeId = shapeIdFromTarget(event.target);
    if (shapeId) {
      event.preventDefault();
      viewport.focus({ preventScroll: true });
      if (event.shiftKey) {
        onSelectedIdsChangeRef.current(toggleSelection(selectedIdsRef.current, shapeId));
        return;
      }
      const alreadySelected = selectedIdsRef.current.has(shapeId);
      const ids = alreadySelected ? selectedIdsRef.current : selectOnly(shapeId);
      if (!alreadySelected) onSelectedIdsChangeRef.current(ids);
      beginMove(viewport, event, ids, shapeId);
      return;
    }

    viewport.focus({ preventScroll: true });
    const gesture: MarqueeGesture = {
      pointerId: event.pointerId,
      shift: event.shiftKey,
      startScreen: screen,
      marquee: { start: doc, end: doc },
    };
    marqueeRef.current = gesture;
    viewport.setPointerCapture(event.pointerId);
    setMarquee(gesture.marquee);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (pan?.pointerId === event.pointerId) {
      const delta = { x: event.clientX - pan.x, y: event.clientY - pan.y };
      pan.x = event.clientX;
      pan.y = event.clientY;
      setCamera((current) => panCamera(current, delta));
      return;
    }

    const createGesture = createRef.current;
    if (createGesture?.pointerId === event.pointerId) {
      const screen = viewportPoint(event.currentTarget, event.clientX, event.clientY);
      const camera = cameraRef.current;
      const next = {
        ...createGesture,
        startDoc: screenToDocument(camera, createGesture.startScreen),
        currentDoc: screenToDocument(camera, screen),
      };
      createRef.current = next;
      setCreatePreview(next);
      return;
    }

    const transformGesture = transformRef.current;
    if (transformGesture?.pointerId === event.pointerId) {
      const viewport = event.currentTarget;
      const screen = viewportPoint(viewport, event.clientX, event.clientY);
      const doc = screenToDocument(cameraRef.current, screen);
      if (transformGesture.kind === "move") {
        if (!pointerMoved(transformGesture.startScreen, screen)) return;
        const next: MoveGesture = {
          ...transformGesture,
          delta: {
            x: doc.x - transformGesture.startDoc.x,
            y: doc.y - transformGesture.startDoc.y,
          },
        };
        transformRef.current = next;
        setTransform(next);
        return;
      }
      const next: ResizeGesture = {
        ...transformGesture,
        bounds: resizeBounds(transformGesture.originBounds, transformGesture.handle, doc),
      };
      transformRef.current = next;
      setTransform(next);
      return;
    }

    const gesture = marqueeRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    const viewport = event.currentTarget;
    const screen = viewportPoint(viewport, event.clientX, event.clientY);
    const doc = screenToDocument(cameraRef.current, screen);
    gesture.marquee = { start: gesture.marquee.start, end: doc };
    setMarquee(gesture.marquee);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Native capture listener usually already committed; this covers non-capture paths.
    endPointerGesture(event.pointerId, event.clientX, event.clientY);
  };

  const onLostPointerCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    endPointerGesture(event.pointerId, event.clientX, event.clientY);
  };

  const displayShapes = shapesWithGesture(shapes, transform);
  const box = marquee ? marqueeRect(marquee) : null;
  const createRect = createPreview
    ? {
        x: Math.min(createPreview.startDoc.x, createPreview.currentDoc.x),
        y: Math.min(createPreview.startDoc.y, createPreview.currentDoc.y),
        width: Math.max(1, Math.abs(createPreview.currentDoc.x - createPreview.startDoc.x)),
        height: Math.max(1, Math.abs(createPreview.currentDoc.y - createPreview.startDoc.y)),
      }
    : null;

  const handleBounds = (() => {
    if (transform?.kind === "resize") return transform.bounds;
    if (selectedIds.size !== 1) return null;
    const soleSelected = displayShapes.find((shape) => selectedIds.has(shape.id));
    return soleSelected ? shapeBounds(soleSelected) : null;
  })();

  return (
    <div
      ref={viewportRef}
      className={panning ? "canvas-viewport is-panning" : "canvas-viewport"}
      data-testid="canvas-viewport"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onLostPointerCapture={onLostPointerCapture}
    >
      <svg className="canvas-scene" data-testid="canvas-scene">
        <g transform={cameraTransform(camera)}>
          <ShapeLayer shapes={displayShapes} selectedIds={selectedIds} />
          {createRect ? (
            createPreview?.type === "ellipse" ? (
              <ellipse
                className="create-preview"
                cx={createRect.x + createRect.width / 2}
                cy={createRect.y + createRect.height / 2}
                rx={createRect.width / 2}
                ry={createRect.height / 2}
                pointerEvents="none"
              />
            ) : (
              <rect
                className="create-preview"
                x={createRect.x}
                y={createRect.y}
                width={createRect.width}
                height={createRect.height}
                pointerEvents="none"
              />
            )
          ) : null}
          {handleBounds ? (
            <ResizeHandles
              bounds={handleBounds}
              zoom={camera.zoom}
              onHandlePointerDown={onHandlePointerDown}
            />
          ) : null}
          {box ? (
            <rect
              className="selection-box"
              data-testid="selection-box"
              x={box.x}
              y={box.y}
              width={Math.max(box.width, 1)}
              height={Math.max(box.height, 1)}
              pointerEvents="none"
            />
          ) : null}
        </g>
      </svg>
    </div>
  );
}
