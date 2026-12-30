import { describe, expect, it } from "vitest";
import {
  clampZoom,
  panCamera,
  screenToDocument,
  setZoom,
  zoomAt,
  zoomFromWheelDelta,
} from "./camera";
import { DEFAULT_CAMERA, MAX_ZOOM, MIN_ZOOM } from "./types";

describe("clampZoom", () => {
  it("keeps zoom inside the contract range", () => {
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(0.05)).toBe(MIN_ZOOM);
    expect(clampZoom(10)).toBe(MAX_ZOOM);
    expect(clampZoom(Number.NaN)).toBe(DEFAULT_CAMERA.zoom);
  });
});

describe("panCamera", () => {
  it("moves the camera by screen delta without changing zoom", () => {
    expect(panCamera({ x: 10, y: 20, zoom: 1.5 }, { x: 5, y: -8 })).toEqual({
      x: 15,
      y: 12,
      zoom: 1.5,
    });
  });
});

describe("zoomAt", () => {
  it("keeps the document point under the cursor fixed", () => {
    const camera = { x: 100, y: 50, zoom: 1 };
    const screen = { x: 200, y: 150 };
    const before = screenToDocument(camera, screen);
    const next = zoomAt(camera, screen, 2);
    expect(next.zoom).toBe(2);
    expect(screenToDocument(next, screen).x).toBeCloseTo(before.x);
    expect(screenToDocument(next, screen).y).toBeCloseTo(before.y);
  });

  it("clamps zoom while still anchoring the cursor", () => {
    const camera = { x: 0, y: 0, zoom: 1 };
    const screen = { x: 40, y: 60 };
    const next = zoomAt(camera, screen, 100);
    expect(next.zoom).toBe(MAX_ZOOM);
    expect(screenToDocument(next, screen)).toEqual(screenToDocument(camera, screen));
  });
});

describe("setZoom", () => {
  it("sets zoom without changing the camera offset", () => {
    expect(setZoom({ x: 12, y: 34, zoom: 1 }, 2)).toEqual({ x: 12, y: 34, zoom: 2 });
    expect(setZoom({ x: 0, y: 0, zoom: 1 }, 0.01).zoom).toBe(MIN_ZOOM);
  });
});

describe("screenToDocument", () => {
  it("matches the contract formula", () => {
    expect(screenToDocument({ x: 10, y: 20, zoom: 2 }, { x: 30, y: 60 })).toEqual({
      x: 10,
      y: 20,
    });
  });
});

describe("zoomFromWheelDelta", () => {
  it("zooms in on negative deltaY and out on positive", () => {
    const camera = DEFAULT_CAMERA;
    expect(zoomFromWheelDelta(camera, -100)).toBeGreaterThan(camera.zoom);
    expect(zoomFromWheelDelta(camera, 100)).toBeLessThan(camera.zoom);
  });
});
