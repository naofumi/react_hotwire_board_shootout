import { describe, expect, it } from "vitest";
import {
  applyBoundsToShape,
  nudgeDelta,
  nudgeShapes,
  replaceShape,
  resizeBounds,
  shapesWithGesture,
  translateShapes,
  type MoveGesture,
  type ResizeGesture,
} from "./geometry";
import type { Shape } from "./types";

const rectangle: Shape = {
  id: "1",
  type: "rectangle",
  x: 100,
  y: 100,
  width: 120,
  height: 80,
  zIndex: 0,
};

const ellipse: Shape = {
  id: "2",
  type: "ellipse",
  x: 280,
  y: 100,
  width: 100,
  height: 100,
  zIndex: 1,
};

const text: Shape = {
  id: "3",
  type: "text",
  x: 100,
  y: 240,
  text: "Label Alpha",
  zIndex: 2,
};

describe("translateShapes", () => {
  it("moves every selected shape by the same delta and leaves others alone", () => {
    const next = translateShapes([rectangle, ellipse, text], new Set(["1", "2"]), {
      x: 40,
      y: 20,
    });
    expect(next[0]).toMatchObject({ id: "1", x: 140, y: 120, width: 120, height: 80 });
    expect(next[1]).toMatchObject({ id: "2", x: 320, y: 120 });
    expect(next[2]).toEqual(text);
  });

  it("no-ops on an empty selection or a zero delta", () => {
    const shapes = [rectangle, ellipse];
    expect(translateShapes(shapes, new Set(), { x: 10, y: 0 })).toBe(shapes);
    expect(translateShapes(shapes, new Set(["1"]), { x: 0, y: 0 })).toBe(shapes);
  });
});

describe("nudgeShapes", () => {
  it("nudges by 1 and by 10 with shift", () => {
    expect(nudgeDelta("ArrowRight", false)).toEqual({ x: 1, y: 0 });
    expect(nudgeDelta("ArrowDown", true)).toEqual({ x: 0, y: 10 });
    expect(nudgeShapes([rectangle], new Set(["1"]), "ArrowRight", false)[0]).toMatchObject({
      x: 101,
      y: 100,
    });
    expect(nudgeShapes([rectangle], new Set(["1"]), "ArrowDown", true)[0]).toMatchObject({
      x: 100,
      y: 110,
    });
  });

  it("no-ops on an empty selection", () => {
    const shapes = [rectangle];
    expect(nudgeShapes(shapes, new Set(), "ArrowRight", false)).toBe(shapes);
  });
});

describe("resizeBounds", () => {
  const origin = { x: 100, y: 100, width: 120, height: 80 };

  it("grows from the se handle", () => {
    expect(resizeBounds(origin, "se", { x: 250, y: 200 })).toEqual({
      x: 100,
      y: 100,
      width: 150,
      height: 100,
    });
  });

  it("moves the origin from the nw handle and keeps a minimum size", () => {
    expect(resizeBounds(origin, "nw", { x: 90, y: 90 })).toEqual({
      x: 90,
      y: 90,
      width: 130,
      height: 90,
    });
    expect(resizeBounds(origin, "nw", { x: 400, y: 400 })).toEqual({
      x: 219,
      y: 179,
      width: 1,
      height: 1,
    });
  });

  it("applies width and height to boxes and only x/y to text", () => {
    const box = applyBoundsToShape(rectangle, { x: 10, y: 20, width: 30, height: 40 });
    expect(box).toMatchObject({ x: 10, y: 20, width: 30, height: 40 });
    const moved = applyBoundsToShape(text, { x: 15, y: 25, width: 999, height: 999 });
    expect(moved).toEqual({ ...text, x: 15, y: 25 });
  });
});

describe("shapesWithGesture", () => {
  it("overlays move and resize without mutating the base list until commit", () => {
    const move: MoveGesture = {
      kind: "move",
      pointerId: 1,
      startDoc: { x: 0, y: 0 },
      startScreen: { x: 0, y: 0 },
      ids: new Set(["1", "2"]),
      anchorId: "1",
      delta: { x: 10, y: -5 },
    };
    const moved = shapesWithGesture([rectangle, ellipse], move);
    expect(moved[0]).toMatchObject({ x: 110, y: 95 });
    expect(moved[1]).toMatchObject({ x: 290, y: 95 });
    expect(rectangle.x).toBe(100);

    const resize: ResizeGesture = {
      kind: "resize",
      pointerId: 1,
      handle: "se",
      shapeId: "1",
      originBounds: { x: 100, y: 100, width: 120, height: 80 },
      bounds: { x: 100, y: 100, width: 150, height: 100 },
    };
    expect(shapesWithGesture([rectangle], resize)[0]).toMatchObject({
      width: 150,
      height: 100,
    });
  });

  it("commits from the canonical list so a gesture delta is applied once", () => {
    const shapes = [rectangle, ellipse];
    const ids = new Set(["1"]);
    const delta = { x: 40, y: 20 };
    const move: MoveGesture = {
      kind: "move",
      pointerId: 1,
      startDoc: { x: 0, y: 0 },
      startScreen: { x: 0, y: 0 },
      ids,
      anchorId: "1",
      delta,
    };
    const overlay = shapesWithGesture(shapes, move);
    expect(overlay[0]).toMatchObject({ x: 140, y: 120 });
    expect(shapes[0]).toMatchObject({ x: 100, y: 100 });

    const committed = translateShapes(shapes, ids, delta);
    expect(committed[0]).toMatchObject({ x: 140, y: 120 });

    // Wrong path: committing the overlay list would double-apply.
    const doubled = translateShapes(overlay, ids, delta);
    expect(doubled[0]).toMatchObject({ x: 180, y: 140 });

    const bounds = { x: 100, y: 100, width: 150, height: 100 };
    const resized = replaceShape(shapes, applyBoundsToShape(shapes[0]!, bounds));
    expect(resized[0]).toMatchObject({ width: 150, height: 100 });
    expect(shapes[0]).toMatchObject({ width: 120, height: 80 });
  });
});
