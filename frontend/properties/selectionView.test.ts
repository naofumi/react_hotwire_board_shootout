import { beforeEach, describe, expect, it } from "vitest";
import { __resetStoreForTests, type Shape } from "shared/properties/store";
import {
  deriveAlignDistributeView,
  deriveAppearanceView,
  deriveConstraintsView,
  deriveGeometryView,
  deriveTextView,
} from "./selectionView";

function shape(overrides: Partial<Shape> & Pick<Shape, "id" | "type">): Shape {
  return {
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

describe("deriveGeometryView", () => {
  beforeEach(() => {
    __resetStoreForTests();
  });

  it("disables and clears fields when selection is empty", () => {
    const view = deriveGeometryView({
      shapes: [
        shape({ id: "1", type: "rectangle", x: 10, cornerRadius: 4 }),
      ],
      selectedIds: [],
    });
    expect(view.empty).toBe(true);
    expect(view.x).toEqual({ value: "", disabled: true, visible: true });
    expect(view.cornerRadius.visible).toBe(false);
  });

  it("shows single-shape geometry and corner radius for a rectangle", () => {
    const rect = shape({
      id: "1",
      type: "rectangle",
      x: 40,
      y: 40,
      width: 120,
      height: 80,
      rotation: 0,
      cornerRadius: 8,
    });
    const view = deriveGeometryView({ shapes: [rect], selectedIds: ["1"] });
    expect(view.x.value).toBe("40");
    expect(view.width.disabled).toBe(false);
    expect(view.cornerRadius).toEqual({
      value: "8",
      disabled: false,
      visible: true,
    });
  });

  it("uses selectionBounds for multi-select and hides corner radius when types mix", () => {
    const rect = shape({
      id: "1",
      type: "rectangle",
      x: 40,
      y: 40,
      width: 120,
      height: 80,
      cornerRadius: 8,
    });
    const ellipse = shape({
      id: "2",
      type: "ellipse",
      x: 200,
      y: 40,
      width: 100,
      height: 100,
      rotation: 15,
    });
    const view = deriveGeometryView({
      shapes: [rect, ellipse],
      selectedIds: ["1", "2"],
    });
    expect(view.multi).toBe(true);
    expect(view.x.value).toBe("40");
    expect(view.y.value).toBe("40");
    expect(view.width.value).toBe("260");
    expect(view.height.value).toBe("100");
    expect(view.width.disabled).toBe(true);
    expect(view.height.disabled).toBe(true);
    expect(view.rotation.value).toBe("Mixed");
    expect(view.cornerRadius.visible).toBe(false);
  });

  it("shows Mixed corner radius for rectangles that disagree", () => {
    const a = shape({ id: "1", type: "rectangle", cornerRadius: 8 });
    const b = shape({
      id: "2",
      type: "rectangle",
      x: 50,
      cornerRadius: 0,
    });
    const view = deriveGeometryView({
      shapes: [a, b],
      selectedIds: ["1", "2"],
    });
    expect(view.cornerRadius.visible).toBe(true);
    expect(view.cornerRadius.value).toBe("Mixed");
  });
});

describe("deriveAppearanceView", () => {
  beforeEach(() => {
    __resetStoreForTests();
  });

  it("clears and disables appearance fields when selection is empty", () => {
    const view = deriveAppearanceView({
      shapes: [shape({ id: "1", type: "rectangle", fill: "#e11d48" })],
      selectedIds: [],
    });
    expect(view.fill).toEqual({ value: "", disabled: true, visible: true });
    expect(view.opacity).toEqual({ value: "", disabled: true, visible: true });
  });

  it("shows concrete fill and opacity for one shape", () => {
    const rect = shape({
      id: "1",
      type: "rectangle",
      fill: "#e11d48",
      opacity: 0.5,
      fillOpacity: 1,
      stroke: "#881337",
      strokeWidth: 2,
      strokeOpacity: 1,
    });
    const view = deriveAppearanceView({ shapes: [rect], selectedIds: ["1"] });
    expect(view.fill.value).toBe("#e11d48");
    expect(view.opacity.value).toBe("0.5");
    expect(view.strokeWidth.value).toBe("2");
    expect(view.fill.disabled).toBe(false);
  });

  it("shows Mixed fill when selected fills disagree", () => {
    const a = shape({ id: "1", type: "rectangle", fill: "#e11d48", opacity: 1 });
    const b = shape({
      id: "2",
      type: "ellipse",
      fill: "#2563eb",
      opacity: 1,
    });
    const view = deriveAppearanceView({
      shapes: [a, b],
      selectedIds: ["1", "2"],
    });
    expect(view.fill.value).toBe("Mixed");
    expect(view.opacity.value).toBe("1");
  });
});

describe("deriveAlignDistributeView", () => {
  it("enables only for multi-selection", () => {
    expect(
      deriveAlignDistributeView({
        shapes: [shape({ id: "1", type: "rectangle" })],
        selectedIds: ["1"],
      }).enabled,
    ).toBe(false);
    expect(
      deriveAlignDistributeView({
        shapes: [
          shape({ id: "1", type: "rectangle" }),
          shape({ id: "2", type: "rectangle", x: 50 }),
        ],
        selectedIds: ["1", "2"],
      }).enabled,
    ).toBe(true);
  });
});

describe("deriveConstraintsView", () => {
  it("disables when selection is empty or types mix", () => {
    expect(
      deriveConstraintsView({
        shapes: [shape({ id: "1", type: "rectangle" })],
        selectedIds: [],
      }).left.disabled,
    ).toBe(true);

    const mixed = deriveConstraintsView({
      shapes: [
        shape({ id: "1", type: "rectangle", constraintLeft: true }),
        shape({ id: "2", type: "ellipse", constraintLeft: false }),
      ],
      selectedIds: ["1", "2"],
    });
    expect(mixed.enabled).toBe(false);
    expect(mixed.left.disabled).toBe(true);
  });

  it("marks disagreeing same-type constraints as mixed", () => {
    const view = deriveConstraintsView({
      shapes: [
        shape({ id: "1", type: "rectangle", constraintLeft: true }),
        shape({ id: "2", type: "rectangle", constraintLeft: false }),
      ],
      selectedIds: ["1", "2"],
    });
    expect(view.enabled).toBe(true);
    expect(view.left).toEqual({
      checked: false,
      mixed: true,
      disabled: false,
    });
  });
});

describe("deriveTextView", () => {
  it("shows text controls only for text-only selection", () => {
    const textShape = shape({
      id: "1",
      type: "text",
      text: "Hello",
      fontSize: 18,
      fontWeight: 700,
      textAlign: "left",
    });
    const visible = deriveTextView({
      shapes: [textShape],
      selectedIds: ["1"],
    });
    expect(visible.visible).toBe(true);
    expect(visible.text.value).toBe("Hello");
    expect(visible.fontWeight.value).toBe("700");

    expect(
      deriveTextView({
        shapes: [textShape, shape({ id: "2", type: "rectangle" })],
        selectedIds: ["1", "2"],
      }).visible,
    ).toBe(false);
  });
});
