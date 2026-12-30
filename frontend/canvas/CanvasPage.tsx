import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { fetchDocument } from "./api";
import {
  cameraTransform,
  panCamera,
  setZoom,
  zoomAt,
  zoomFromWheelDelta,
} from "./camera";
import { ShapeNode } from "./ShapeNode";
import { DEFAULT_CAMERA, type Camera, type CanvasDocument } from "./types";

declare global {
  interface Window {
    setCanvasZoomForTest?: (level: number) => void;
  }
}

type Props = {
  readonly documentId: string;
};

type PanSession = {
  readonly pointerId: number;
  readonly lastX: number;
  readonly lastY: number;
};

export function CanvasPage({ documentId }: Props) {
  const [canvasDocument, setCanvasDocument] = useState<CanvasDocument | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);

  const panRef = useRef<PanSession | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setCanvasDocument(null);
    setLoadError(null);
    setCamera(DEFAULT_CAMERA);
    void fetchDocument(documentId, controller.signal).then(
      (loaded) => setCanvasDocument(loaded),
      (error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Failed to load document");
      },
    );
    return () => controller.abort();
  }, [documentId]);

  useEffect(() => {
    window.setCanvasZoomForTest = (level: number) => {
      setCamera((current) => setZoom(current, level));
    };
    return () => {
      delete window.setCanvasZoomForTest;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable) return;
      }
      event.preventDefault();
      setSpaceHeld(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceHeld(false);
    };
    const onBlur = () => setSpaceHeld(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = viewport.getBoundingClientRect();
      const screen = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      setCamera((current) => zoomAt(current, screen, zoomFromWheelDelta(current, event.deltaY)));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [canvasDocument]);

  const endPan = (pointerId: number) => {
    if (panRef.current?.pointerId !== pointerId) return;
    panRef.current = null;
    setPanning(false);
    viewportRef.current?.releasePointerCapture(pointerId);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const middle = event.button === 1;
    const spacePan = event.button === 0 && spaceHeld;
    if (!middle && !spacePan) return;
    event.preventDefault();
    panRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
    };
    setPanning(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    const dx = event.clientX - pan.lastX;
    const dy = event.clientY - pan.lastY;
    panRef.current = { pointerId: pan.pointerId, lastX: event.clientX, lastY: event.clientY };
    setCamera((current) => panCamera(current, { x: dx, y: dy }));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    endPan(event.pointerId);
  };

  const onContextMenu = (event: ReactMouseEvent) => {
    if (event.button === 1 || spaceHeld) event.preventDefault();
  };

  if (loadError) {
    return (
      <div data-testid="canvas-root">
        <p className="canvas-load-error">{loadError}</p>
      </div>
    );
  }

  if (!canvasDocument) {
    return <div data-testid="canvas-root" />;
  }

  return (
    <div data-testid="canvas-root">
      <div
        ref={viewportRef}
        data-testid="canvas-viewport"
        data-panning={panning ? "true" : "false"}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={onContextMenu}
      >
        <svg data-testid="canvas-scene">
          <g transform={cameraTransform(camera)}>
            {canvasDocument.shapes.map((shape) => (
              <ShapeNode key={shape.id} shape={shape} />
            ))}
          </g>
        </svg>
      </div>
    </div>
  );
}
