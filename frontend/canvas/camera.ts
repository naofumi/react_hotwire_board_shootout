import type { Camera, Point } from "./types";

export const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;

const WHEEL_ZOOM_RATE = 0.0015;

export function clampZoom(zoom: number): number {
  if (Number.isNaN(zoom)) return DEFAULT_CAMERA.zoom;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToDocument(camera: Camera, screen: Point): Point {
  return {
    x: (screen.x - camera.x) / camera.zoom,
    y: (screen.y - camera.y) / camera.zoom,
  };
}

export function panCamera(camera: Camera, delta: Point): Camera {
  return { ...camera, x: camera.x + delta.x, y: camera.y + delta.y };
}

export function setZoom(camera: Camera, level: number): Camera {
  return { ...camera, zoom: clampZoom(level) };
}

export function zoomAt(camera: Camera, screen: Point, level: number): Camera {
  const zoom = clampZoom(level);
  const anchor = screenToDocument(camera, screen);
  return {
    x: screen.x - anchor.x * zoom,
    y: screen.y - anchor.y * zoom,
    zoom,
  };
}

export function wheelZoom(camera: Camera, screen: Point, deltaY: number): Camera {
  return zoomAt(camera, screen, camera.zoom * Math.exp(-deltaY * WHEEL_ZOOM_RATE));
}

export function cameraTransform(camera: Camera): string {
  return `translate(${camera.x} ${camera.y}) scale(${camera.zoom})`;
}
