import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { cameraTransform, DEFAULT_CAMERA, panCamera, setZoom, wheelZoom } from "./camera";
import { ShapeLayer } from "./ShapeNode";
import type { Camera, Shape } from "./types";

declare global {
  interface Window {
    setCanvasZoomForTest?: (level: number) => void;
  }
}

type Pan = { pointerId: number; x: number; y: number };

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}

export function CanvasViewport({ shapes }: { readonly shapes: readonly Shape[] }) {
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [panning, setPanning] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<Pan | null>(null);
  const spaceHeld = useRef(false);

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
      if (event.code !== "Space" || isEditable(event.target)) return;
      event.preventDefault();
      spaceHeld.current = true;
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

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const startsPan = event.button === 1 || (event.button === 0 && spaceHeld.current);
    if (!startsPan) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    panRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    setPanning(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (pan?.pointerId !== event.pointerId) return;
    const delta = { x: event.clientX - pan.x, y: event.clientY - pan.y };
    pan.x = event.clientX;
    pan.y = event.clientY;
    setCamera((current) => panCamera(current, delta));
  };

  const onLostPointerCapture = () => {
    panRef.current = null;
    setPanning(false);
  };

  return (
    <div
      ref={viewportRef}
      className={panning ? "canvas-viewport is-panning" : "canvas-viewport"}
      data-testid="canvas-viewport"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onLostPointerCapture={onLostPointerCapture}
    >
      <svg className="canvas-scene" data-testid="canvas-scene">
        <g transform={cameraTransform(camera)}>
          <ShapeLayer shapes={shapes} />
        </g>
      </svg>
    </div>
  );
}
