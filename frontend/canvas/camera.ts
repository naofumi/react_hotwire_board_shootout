import { DEFAULT_CAMERA, MAX_ZOOM, MIN_ZOOM, type Camera } from "./types";

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return DEFAULT_CAMERA.zoom;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function panCamera(camera: Camera, deltaScreen: { x: number; y: number }): Camera {
  return {
    x: camera.x + deltaScreen.x,
    y: camera.y + deltaScreen.y,
    zoom: camera.zoom,
  };
}

/** Keep the document point under `screen` fixed while changing zoom. */
export function zoomAt(
  camera: Camera,
  screen: { x: number; y: number },
  nextZoom: number,
): Camera {
  const zoom = clampZoom(nextZoom);
  const docX = (screen.x - camera.x) / camera.zoom;
  const docY = (screen.y - camera.y) / camera.zoom;
  return {
    x: screen.x - docX * zoom,
    y: screen.y - docY * zoom,
    zoom,
  };
}

export function setZoom(camera: Camera, level: number): Camera {
  return { x: camera.x, y: camera.y, zoom: clampZoom(level) };
}

export function screenToDocument(
  camera: Camera,
  screen: { x: number; y: number },
): { x: number; y: number } {
  return {
    x: (screen.x - camera.x) / camera.zoom,
    y: (screen.y - camera.y) / camera.zoom,
  };
}

export function cameraTransform(camera: Camera): string {
  return `translate(${camera.x} ${camera.y}) scale(${camera.zoom})`;
}

const WHEEL_ZOOM_FACTOR = 1.0015;

export function zoomFromWheelDelta(camera: Camera, deltaY: number): number {
  return clampZoom(camera.zoom * Math.pow(WHEEL_ZOOM_FACTOR, -deltaY));
}
