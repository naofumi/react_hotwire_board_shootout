import { describe, expect, it } from "vitest";
import {
  applyProperty,
  bringForward,
  commonPropertyValue,
  createBoxShape,
  createTextShape,
  DEFAULT_TEXT,
  deleteShapes,
  duplicateShapes,
  DUPLICATE_OFFSET,
  layersTopFirst,
  nextShapeIds,
  sendBackward,
} from "./documentOps";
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

const top: Shape = {
  id: "4",
  type: "rectangle",
  x: 10,
  y: 10,
  width: 20,
  height: 20,
  zIndex: 3,
};

describe("layersTopFirst", () => {
  it("lists topmost z-index first", () => {
    expect(layersTopFirst([rectangle, ellipse, text, top]).map((s) => s.id)).toEqual([
      "4",
      "3",
      "2",
      "1",
    ]);
  });
});

describe("z-order", () => {
  it("bring forward swaps with the next higher neighbour", () => {
    const next = bringForward([rectangle, ellipse, text, top], new Set(["1"]));
    expect(next.map((s) => s.id)).toEqual(["2", "1", "3", "4"]);
    expect(next.map((s) => s.zIndex)).toEqual([0, 1, 2, 3]);
  });

  it("send backward mirrors bring forward", () => {
    const forward = bringForward([rectangle, ellipse, text, top], new Set(["1"]));
    const back = sendBackward(forward, new Set(["1"]));
    expect(back.map((s) => s.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("moves a multi-selection as a block without reordering inside it", () => {
    const next = bringForward([rectangle, ellipse, text, top], new Set(["1", "2"]));
    expect(next.map((s) => s.id)).toEqual(["3", "1", "2", "4"]);
  });

  it("no-ops on an empty selection", () => {
    const shapes = [rectangle, ellipse];
    expect(bringForward(shapes, new Set())).toBe(shapes);
    expect(sendBackward(shapes, new Set())).toBe(shapes);
  });
});

describe("duplicate and delete", () => {
  it("duplicates with a 10,10 offset above the originals and selects copies", () => {
    const result = duplicateShapes([rectangle, ellipse], new Set(["1"]));
    expect(result.shapes).toHaveLength(3);
    const copy = result.shapes.find((shape) => shape.id === "3");
    expect(copy).toMatchObject({
      type: "rectangle",
      x: rectangle.x + DUPLICATE_OFFSET.x,
      y: rectangle.y + DUPLICATE_OFFSET.y,
      width: 120,
      height: 80,
      zIndex: 2,
    });
    expect([...result.selectedIds]).toEqual(["3"]);
  });

  it("delete removes the selection", () => {
    expect(deleteShapes([rectangle, ellipse, text], new Set(["2"])).map((s) => s.id)).toEqual([
      "1",
      "3",
    ]);
  });

  it("no-ops on an empty selection", () => {
    const shapes = [rectangle];
    expect(duplicateShapes(shapes, new Set()).shapes).toBe(shapes);
    expect(deleteShapes(shapes, new Set())).toBe(shapes);
  });
});

describe("creation", () => {
  it("allocates integer ids after the current max", () => {
    expect(nextShapeIds([rectangle, ellipse, text], 2)).toEqual(["4", "5"]);
  });

  it("creates a rectangle from two points", () => {
    const { shape } = createBoxShape([rectangle], "rectangle", { x: 420, y: 60 }, { x: 520, y: 140 });
    expect(shape).toMatchObject({
      id: "2",
      type: "rectangle",
      x: 420,
      y: 60,
      width: 100,
      height: 80,
      zIndex: 1,
    });
  });

  it("rounds created geometry to integers for later upsert", () => {
    const { shape } = createBoxShape(
      [rectangle],
      "rectangle",
      { x: 210.4, y: 30.6 },
      { x: 259.9, y: 70.1 },
    );
    expect(shape).toMatchObject({ x: 210, y: 31, width: 50, height: 39 }); // corners rounded independently
    const text = createTextShape([rectangle], { x: 210.5, y: 100.5 }).shape;
    expect(text).toMatchObject({ x: 211, y: 101 });
  });

  it("creates text with the seed string", () => {
    const { shape } = createTextShape([rectangle], { x: 50, y: 50 });
    expect(shape).toMatchObject({
      id: "2",
      type: "text",
      x: 50,
      y: 50,
      text: DEFAULT_TEXT,
      zIndex: 1,
    });
  });
});

describe("applyProperty empty values", () => {
  it("no-ops on blank numeric input instead of writing 0", () => {
    expect(applyProperty([rectangle], new Set(["1"]), "x", "")).toEqual([rectangle]);
    expect(applyProperty([rectangle], new Set(["1"]), "x", "   ")).toEqual([rectangle]);
  });

  it("no-ops on blank text so the shape stays hittable and upsertable", () => {
    expect(applyProperty([text], new Set(["3"]), "text", "")).toEqual([text]);
    expect(applyProperty([text], new Set(["3"]), "text", "   ")).toEqual([text]);
  });
});

describe("properties", () => {
  it("shows a shared value and blanks differing values", () => {
    expect(commonPropertyValue([rectangle, ellipse], new Set(["1", "2"]), "y")).toBe("100");
    expect(commonPropertyValue([rectangle, ellipse], new Set(["1", "2"]), "x")).toBe("");
  });

  it("applies an edit to every selected shape that has the property", () => {
    const next = applyProperty([rectangle, ellipse, text], new Set(["1", "3"]), "x", "150");
    expect(next[0]).toMatchObject({ id: "1", x: 150 });
    expect(next[1]).toEqual(ellipse);
    expect(next[2]).toMatchObject({ id: "3", x: 150 });

    const sized = applyProperty([rectangle, text], new Set(["1", "3"]), "width", "200");
    expect(sized[0]).toMatchObject({ id: "1", width: 200 });
    expect(sized[1]).toEqual(text);
  });
});
