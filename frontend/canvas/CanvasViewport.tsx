import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { cameraTransform, DEFAULT_CAMERA, panCamera, screenToDocument, setZoom, wheelZoom } from "./camera";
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

function viewportPoint(viewport: HTMLElement, clientX: number, clientY: number): Point {
  const bounds = viewport.getBoundingClientRect();
  return { x: clientX - bounds.left, y: clientY - bounds.top };
}

export function CanvasViewport({ shapes }: { readonly shapes: readonly Shape[] }) {
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(clearSelectionIds);
  const [marquee, setMarquee] = useState<Marquee | null>(null);
  const [panning, setPanning] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<Pan | null>(null);
  const marqueeRef = useRef<MarqueeGesture | null>(null);
  const spaceHeld = useRef(false);
  const cameraRef = useRef(camera);
  const shapesRef = useRef(shapes);

  cameraRef.current = camera;
  shapesRef.current = shapes;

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
      setCamera((current) => wheelZoom(current, cursor, event.deltaY));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && !isEditable(event.target)) {
        event.preventDefault();
        spaceHeld.current = true;
        return;
      }
      if (event.key !== "Escape" || isEditable(event.target)) return;
      event.preventDefault();
      if (marqueeRef.current) {
        const gesture = marqueeRef.current;
        marqueeRef.current = null;
        setMarquee(null);
        const viewport = viewportRef.current;
        if (viewport?.hasPointerCapture(gesture.pointerId)) {
          viewport.releasePointerCapture(gesture.pointerId);
        }
        return;
      }
      setSelectedIds(clearSelectionIds());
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
  }, []);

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
      setSelectedIds(clearSelectionIds());
      return;
    }
    const endDoc = screenToDocument(cameraRef.current, endScreen);
    const finalMarquee = { start: gesture.marquee.start, end: endDoc };
    const hits = shapesIntersectingMarquee(shapesRef.current, finalMarquee, boundsForShape);
    setSelectedIds((current) => applyMarqueeSelection(current, hits, gesture.shift));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const startsPan = event.button === 1 || (event.button === 0 && spaceHeld.current);
    if (startsPan) {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      panRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      setPanning(true);
      return;
    }
    if (event.button !== 0) return;

    const shapeId = shapeIdFromTarget(event.target);
    if (shapeId) {
      event.preventDefault();
      setSelectedIds((current) =>
        event.shiftKey ? toggleSelection(current, shapeId) : selectOnly(shapeId),
      );
      return;
    }

    const viewport = event.currentTarget;
    const screen = viewportPoint(viewport, event.clientX, event.clientY);
    const doc = screenToDocument(cameraRef.current, screen);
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

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (pan?.pointerId === event.pointerId) {
      const delta = { x: event.clientX - pan.x, y: event.clientY - pan.y };
      pan.x = event.clientX;
      pan.y = event.clientY;
      setCamera((current) => panCamera(current, delta));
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

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = marqueeRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    const screen = viewportPoint(event.currentTarget, event.clientX, event.clientY);
    finishMarquee(gesture, screen);
  };

  const onLostPointerCapture = (event: PointerEvent<HTMLDivElement>) => {
    if (panRef.current?.pointerId === event.pointerId) {
      panRef.current = null;
      setPanning(false);
    }
    const gesture = marqueeRef.current;
    if (gesture?.pointerId === event.pointerId) {
      const screen = viewportPoint(event.currentTarget, event.clientX, event.clientY);
      finishMarquee(gesture, screen);
    }
  };

  const box = marquee ? marqueeRect(marquee) : null;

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
          <ShapeLayer shapes={shapes} selectedIds={selectedIds} />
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
