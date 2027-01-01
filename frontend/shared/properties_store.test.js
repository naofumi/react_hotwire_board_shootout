import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  __resetStoreForTests,
  align,
  clearSelection,
  distribute,
  getState,
  hydrate,
  moveBy,
  resizeTo,
  select,
  selectionBounds,
  setProperty,
  shapeOwnsKey,
  subscribe,
  toggleSelect,
} from "shared/properties/store";

function shape(overrides = {}) {
  return {
    id: "1",
    type: "rectangle",
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    rotation: 0,
    cornerRadius: 0,
    fill: "#ff0000",
    fillOpacity: 1,
    stroke: "#000000",
    strokeWidth: 1,
    strokeOpacity: 1,
    opacity: 1,
    constraintLeft: false,
    constraintRight: false,
    constraintTop: false,
    constraintBottom: false,
    constraintCenterH: false,
    constraintCenterV: false,
    text: "",
    fontSize: 16,
    fontWeight: 400,
    textAlign: "left",
    zIndex: 0,
    ...overrides,
  };
}

describe("properties store", () => {
  beforeEach(() => {
    __resetStoreForTests();
  });

  it("hydrates shapes and clears selection", () => {
    hydrate([shape({ id: "1" }), shape({ id: "2", type: "ellipse", fill: "#00ff00" })]);
    select(["1"]);
    hydrate([shape({ id: "3", type: "text", text: "Hi", width: 80, height: 24 })]);
    expect(getState().shapes).toHaveLength(1);
    expect(getState().selectedIds).toEqual([]);
  });

  it("selects, toggles, and clears selection in order", () => {
    hydrate([shape({ id: "a" }), shape({ id: "b" }), shape({ id: "c" })]);
    select(["b", "a"]);
    expect(getState().selectedIds).toEqual(["b", "a"]);
    toggleSelect("c");
    expect(getState().selectedIds).toEqual(["b", "a", "c"]);
    toggleSelect("a");
    expect(getState().selectedIds).toEqual(["b", "c"]);
    clearSelection();
    expect(getState().selectedIds).toEqual([]);
  });

  it("computes selectionBounds across selected shapes", () => {
    hydrate([
      shape({ id: "1", x: 10, y: 20, width: 40, height: 10 }),
      shape({ id: "2", x: 30, y: 5, width: 50, height: 40 }),
      shape({ id: "3", x: 0, y: 0, width: 5, height: 5 }),
    ]);
    expect(selectionBounds(getState())).toBeNull();
    select(["1", "2"]);
    expect(selectionBounds(getState())).toEqual({ x: 10, y: 5, width: 70, height: 40 });
  });

  it("moveBy shifts every selected shape", () => {
    hydrate([shape({ id: "1", x: 10, y: 10 }), shape({ id: "2", x: 40, y: 40 })]);
    select(["1", "2"]);
    moveBy(5, -3);
    expect(getState().shapes.map((item) => [item.id, item.x, item.y])).toEqual([
      ["1", 15, 7],
      ["2", 45, 37],
    ]);
  });

  it("resizeTo updates one shape bounds with clamps", () => {
    hydrate([shape({ id: "1" }), shape({ id: "2", x: 200 })]);
    resizeTo("1", { x: 8.4, y: 9.6, width: 0.2, height: -4 });
    const first = getState().shapes[0];
    expect(first).toMatchObject({ x: 8, y: 10, width: 1, height: 1 });
    expect(getState().shapes[1].x).toBe(200);
  });

  it("enforces ownership rules for setProperty", () => {
    hydrate([
      shape({ id: "r", type: "rectangle", cornerRadius: 2 }),
      shape({ id: "e", type: "ellipse", fill: "#112233" }),
      shape({ id: "t", type: "text", text: "A", width: 40, height: 20 }),
    ]);
    expect(shapeOwnsKey(getState().shapes[0], "cornerRadius")).toBe(true);
    expect(shapeOwnsKey(getState().shapes[1], "cornerRadius")).toBe(false);
    expect(shapeOwnsKey(getState().shapes[2], "text")).toBe(true);
    expect(shapeOwnsKey(getState().shapes[0], "text")).toBe(false);

    select(["r", "e"]);
    setProperty("cornerRadius", 12);
    expect(getState().shapes.find((item) => item.id === "r")?.cornerRadius).toBe(12);
    expect(getState().shapes.find((item) => item.id === "e")?.cornerRadius).toBe(0);

    select(["t"]);
    setProperty("text", "Hello");
    setProperty("fontWeight", 700);
    expect(getState().shapes.find((item) => item.id === "t")).toMatchObject({
      text: "Hello",
      fontWeight: 700,
    });
  });

  it("setProperty moves multi-selection by bounds delta for x/y", () => {
    hydrate([
      shape({ id: "1", x: 10, y: 20, width: 20, height: 10 }),
      shape({ id: "2", x: 40, y: 30, width: 20, height: 10 }),
    ]);
    select(["1", "2"]);
    setProperty("x", 100);
    expect(selectionBounds(getState())?.x).toBe(100);
    expect(getState().shapes.map((item) => item.x)).toEqual([100, 130]);
  });

  it("setProperty no-ops multi-select width/height and invalid parses", () => {
    hydrate([shape({ id: "1", width: 40 }), shape({ id: "2", width: 50, x: 60 })]);
    select(["1", "2"]);
    setProperty("width", 90);
    expect(getState().shapes.map((item) => item.width)).toEqual([40, 50]);
    select(["1"]);
    setProperty("opacity", "nope");
    expect(getState().shapes[0].opacity).toBe(1);
    setProperty("opacity", "0.5");
    expect(getState().shapes[0].opacity).toBe(0.5);
  });

  it("align and distribute require 2+ shapes", () => {
    hydrate([
      shape({ id: "1", x: 10, y: 10, width: 20, height: 10 }),
      shape({ id: "2", x: 50, y: 40, width: 20, height: 10 }),
      shape({ id: "3", x: 90, y: 70, width: 20, height: 10 }),
    ]);
    select(["1"]);
    align("left");
    expect(getState().shapes[0].x).toBe(10);

    select(["1", "2", "3"]);
    align("left");
    expect(getState().shapes.every((item) => item.x === 10)).toBe(true);

    hydrate([
      shape({ id: "1", x: 0, y: 0, width: 10, height: 10 }),
      shape({ id: "2", x: 20, y: 0, width: 10, height: 10 }),
      shape({ id: "3", x: 90, y: 0, width: 10, height: 10 }),
    ]);
    select(["1", "2", "3"]);
    distribute("horizontal");
    expect(getState().shapes.map((item) => item.x)).toEqual([0, 45, 90]);
  });

  it("subscribe notifies listeners", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    hydrate([shape()]);
    expect(listener).toHaveBeenCalledTimes(1);
    select(["1"]);
    expect(listener).toHaveBeenCalledTimes(2);
    moveBy(1, 0);
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
    clearSelection();
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
