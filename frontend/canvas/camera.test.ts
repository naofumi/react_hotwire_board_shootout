import { describe, expect, it } from "vitest";
import {
  cameraTransform,
  clampZoom,
  DEFAULT_CAMERA,
  MAX_ZOOM,
  MIN_ZOOM,
  panCamera,
  screenToDocument,
  setZoom,
  wheelZoom,
  zoomAt,
} from "./camera";

describe("camera", () => {
  it("starts at the origin with zoom 1", () => {
    expect(DEFAULT_CAMERA).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(cameraTransform(DEFAULT_CAMERA)).toBe("translate(0 0) scale(1)");
  });

  it("maps screen to document as (screen - offset) / zoom", () => {
    expect(screenToDocument({ x: 10, y: 20, zoom: 2 }, { x: 30, y: 60 })).toEqual({ x: 10, y: 20 });
  });

  it("pans by the screen delta and keeps zoom", () => {
    expect(panCamera({ x: 10, y: 20, zoom: 1.5 }, { x: 5, y: -8 })).toEqual({
      x: 15,
      y: 12,
      zoom: 1.5,
    });
  });

  it("clamps zoom to 0.1..4", () => {
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(0.05)).toBe(MIN_ZOOM);
    expect(clampZoom(10)).toBe(MAX_ZOOM);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it("sets an exact zoom without moving the offset", () => {
    expect(setZoom({ x: 12, y: 34, zoom: 1 }, 2)).toEqual({ x: 12, y: 34, zoom: 2 });
    expect(setZoom(DEFAULT_CAMERA, 0.01).zoom).toBe(MIN_ZOOM);
  });

  it.each([2, 0.5, 100, 0.001])("keeps the cursor's document point fixed at zoom %s", (level) => {
    const camera = { x: 100, y: 50, zoom: 1 };
    const cursor = { x: 200, y: 150 };
    const next = zoomAt(camera, cursor, level);
    expect(next.zoom).toBe(clampZoom(level));
    expect(screenToDocument(next, cursor).x).toBeCloseTo(100);
    expect(screenToDocument(next, cursor).y).toBeCloseTo(100);
  });

  it("zooms in on wheel up and out on wheel down", () => {
    const cursor = { x: 300, y: 200 };
    const zoomedIn = wheelZoom(DEFAULT_CAMERA, cursor, -100);
    const zoomedOut = wheelZoom(DEFAULT_CAMERA, cursor, 100);
    expect(zoomedIn.zoom).toBeGreaterThan(1);
    expect(zoomedOut.zoom).toBeLessThan(1);
    expect(screenToDocument(zoomedIn, cursor).x).toBeCloseTo(cursor.x);
    expect(wheelZoom(DEFAULT_CAMERA, cursor, -1e6).zoom).toBe(MAX_ZOOM);
    expect(wheelZoom(DEFAULT_CAMERA, cursor, 1e6).zoom).toBe(MIN_ZOOM);
  });
});
