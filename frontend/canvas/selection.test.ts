import { describe, expect, it } from "vitest";
import {
  applyMarqueeSelection,
  clearSelectionIds,
  marqueeRect,
  normalizeRect,
  pointerMoved,
  rectsIntersect,
  selectOnly,
  shapeBounds,
  shapesIntersectingMarquee,
  toggleSelection,
} from "./selection";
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

const near: Shape = {
  id: "4",
  type: "rectangle",
  x: 140,
  y: 140,
  width: 60,
  height: 50,
  zIndex: 1,
};

const ellipse: Shape = {
  id: "2",
  type: "ellipse",
  x: 280,
  y: 100,
  width: 100,
  height: 100,
  zIndex: 2,
};

const text: Shape = {
  id: "3",
  type: "text",
  x: 100,
  y: 240,
  text: "Label Alpha",
  zIndex: 3,
};

describe("selection geometry", () => {
  it("normalizes a marquee regardless of drag direction", () => {
    expect(normalizeRect({ x: 220, y: 200 }, { x: 90, y: 90 })).toEqual({
      x: 90,
      y: 90,
      width: 130,
      height: 110,
    });
    expect(marqueeRect({ start: { x: 90, y: 90 }, end: { x: 220, y: 200 } })).toEqual({
      x: 90,
      y: 90,
      width: 130,
      height: 110,
    });
  });

  it("detects intersection inclusively on overlapping edges", () => {
    expect(rectsIntersect({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 5, height: 5 })).toBe(
      false,
    );
    expect(rectsIntersect({ x: 0, y: 0, width: 10, height: 10 }, { x: 9, y: 0, width: 5, height: 5 })).toBe(
      true,
    );
  });

  it("uses stored box geometry and approximate text metrics", () => {
    expect(shapeBounds(rectangle)).toEqual({ x: 100, y: 100, width: 120, height: 80 });
    expect(shapeBounds(ellipse)).toEqual({ x: 280, y: 100, width: 100, height: 100 });
    const bounds = shapeBounds(text);
    expect(bounds.x).toBe(100);
    expect(bounds.y).toBe(240);
    expect(bounds.height).toBe(16);
    expect(bounds.width).toBeGreaterThan(50);
  });

  it("finds shapes that intersect a marquee in document space", () => {
    const hits = shapesIntersectingMarquee([rectangle, near, ellipse, text], {
      start: { x: 90, y: 90 },
      end: { x: 220, y: 200 },
    });
    expect(hits).toEqual(["1", "4"]);
  });

  it("returns no hits for an empty corner marquee", () => {
    expect(
      shapesIntersectingMarquee([rectangle, near, ellipse, text], {
        start: { x: 8, y: 8 },
        end: { x: 24, y: 24 },
      }),
    ).toEqual([]);
  });

  it("uses a supplied bounds resolver for intersection", () => {
    const hits = shapesIntersectingMarquee(
      [text],
      { start: { x: 90, y: 236 }, end: { x: 200, y: 239 } },
      () => ({ x: 100, y: 236.5, width: 90, height: 22 }),
    );
    expect(hits).toEqual(["3"]);
    expect(
      shapesIntersectingMarquee([text], { start: { x: 90, y: 236 }, end: { x: 200, y: 239 } }),
    ).toEqual([]);
  });
});

describe("selection rules", () => {
  it("replaces, toggles, and clears", () => {
    expect([...selectOnly("1")]).toEqual(["1"]);
    expect([...toggleSelection(selectOnly("1"), "2")]).toEqual(["1", "2"]);
    expect([...toggleSelection(new Set(["1", "2"]), "1")]).toEqual(["2"]);
    expect([...clearSelectionIds()]).toEqual([]);
  });

  it("replaces on a hitting plain marquee and leaves selection alone when empty", () => {
    const selected = new Set(["2"]);
    expect([...applyMarqueeSelection(selected, ["1", "4"], false)].sort()).toEqual(["1", "4"]);
    expect([...applyMarqueeSelection(selected, [], false)]).toEqual(["2"]);
  });

  it("unions on shift+marquee and no-ops when the marquee hits nothing", () => {
    const selected = new Set(["3"]);
    expect([...applyMarqueeSelection(selected, ["1", "4"], true)].sort()).toEqual(["1", "3", "4"]);
    expect([...applyMarqueeSelection(selected, [], true)]).toEqual(["3"]);
  });

  it("treats small pointer travel as a click", () => {
    expect(pointerMoved({ x: 0, y: 0 }, { x: 2, y: 2 })).toBe(false);
    expect(pointerMoved({ x: 0, y: 0 }, { x: 3, y: 0 })).toBe(true);
  });
});
