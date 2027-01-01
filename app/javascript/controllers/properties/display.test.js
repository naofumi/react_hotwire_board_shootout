import { describe, expect, it } from "vitest"
import {
  actionsDisplay,
  appearanceDisplay,
  booleanFieldState,
  geometryDisplay,
  panelDisplay,
  shouldCommitField,
  textDisplay,
} from "./display.js"

const rect = {
  id: "r1",
  type: "rectangle",
  x: 10,
  y: 20,
  width: 30,
  height: 40,
  rotation: 0,
  cornerRadius: 4,
  fill: "#e11d48",
  fillOpacity: 1,
  stroke: "#111827",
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
  fontSize: 14,
  fontWeight: 400,
  textAlign: "left",
  zIndex: 0,
}

const textShape = {
  ...rect,
  id: "t1",
  type: "text",
  text: "Hello",
  fontSize: 18,
  fontWeight: 700,
  textAlign: "center",
  constraintLeft: true,
}

describe("shouldCommitField", () => {
  it("skips unchanged values including Mixed shown at focus", () => {
    expect(shouldCommitField("Mixed", "Mixed")).toBe(false)
    expect(shouldCommitField("40", "40")).toBe(false)
    expect(shouldCommitField("", "")).toBe(false)
  })

  it("never writes Mixed or empty even when they differ from baseline", () => {
    expect(shouldCommitField("Mixed", "15")).toBe(false)
    expect(shouldCommitField("", "15")).toBe(false)
  })

  it("writes when the draft changes to a concrete value", () => {
    expect(shouldCommitField("15", "Mixed")).toBe(true)
    expect(shouldCommitField("90", "40")).toBe(true)
  })
})

describe("booleanFieldState", () => {
  it("is unchecked when empty", () => {
    expect(booleanFieldState([])).toEqual({
      checked: false,
      indeterminate: false,
      mixed: false,
    })
  })

  it("is checked when every value is true", () => {
    expect(booleanFieldState([true, true])).toEqual({
      checked: true,
      indeterminate: false,
      mixed: false,
    })
  })

  it("is mixed when values disagree", () => {
    expect(booleanFieldState([true, false])).toEqual({
      checked: false,
      indeterminate: true,
      mixed: true,
    })
  })
})

describe("appearanceDisplay", () => {
  const ellipse = {
    ...rect,
    id: "e1",
    type: "ellipse",
    fill: "#2563eb",
    opacity: 0.5,
  }

  it("disables empty appearance fields", () => {
    const display = appearanceDisplay({ shapes: [rect], selectedIds: [] })
    expect(display.fill).toEqual({ value: "", disabled: true })
    expect(display.opacity).toEqual({ value: "", disabled: true })
  })

  it("shows concrete values for one shape", () => {
    const display = appearanceDisplay({ shapes: [rect], selectedIds: ["r1"] })
    expect(display.fill).toEqual({ value: "#e11d48", disabled: false })
    expect(display.opacity).toEqual({ value: "1", disabled: false })
  })

  it("shows Mixed when selected fills disagree", () => {
    const display = appearanceDisplay({
      shapes: [rect, ellipse],
      selectedIds: ["r1", "e1"],
    })
    expect(display.fill).toEqual({ value: "Mixed", disabled: false })
    expect(display.opacity).toEqual({ value: "Mixed", disabled: false })
    expect(display.stroke).toEqual({ value: "#111827", disabled: false })
  })
})

describe("textDisplay", () => {
  it("disables text fields unless every selected shape is text", () => {
    expect(textDisplay({ shapes: [rect], selectedIds: ["r1"] }).text).toEqual({
      value: "",
      disabled: true,
    })
    expect(
      textDisplay({ shapes: [textShape, rect], selectedIds: ["t1", "r1"] }).text,
    ).toEqual({ value: "", disabled: true })
  })

  it("shows text values for text-only selection", () => {
    const display = textDisplay({ shapes: [textShape], selectedIds: ["t1"] })
    expect(display.text).toEqual({ value: "Hello", disabled: false })
    expect(display["font-size"]).toEqual({ value: "18", disabled: false })
    expect(display["font-weight"]).toEqual({ value: "700", disabled: false })
  })

  it("shows Mixed for disagreeing text fields", () => {
    const other = { ...textShape, id: "t2", text: "Other", fontWeight: 400 }
    const display = textDisplay({
      shapes: [textShape, other],
      selectedIds: ["t1", "t2"],
    })
    expect(display.text).toEqual({ value: "Mixed", disabled: false })
    expect(display["font-weight"]).toEqual({ value: "Mixed", disabled: false })
    expect(display["font-size"]).toEqual({ value: "18", disabled: false })
  })
})

describe("actionsDisplay", () => {
  const rectB = {
    ...rect,
    id: "r2",
    x: 80,
    constraintLeft: true,
  }
  const ellipse = {
    ...rect,
    id: "e1",
    type: "ellipse",
  }

  it("enables align only for multi-select", () => {
    expect(actionsDisplay({ shapes: [rect], selectedIds: ["r1"] }).multiSelect).toBe(
      false,
    )
    expect(
      actionsDisplay({ shapes: [rect, rectB], selectedIds: ["r1", "r2"] }).multiSelect,
    ).toBe(true)
  })

  it("hides text section unless selection is text-only", () => {
    expect(
      actionsDisplay({ shapes: [textShape], selectedIds: ["t1"] }).textSectionHidden,
    ).toBe(false)
    expect(
      actionsDisplay({ shapes: [rect], selectedIds: ["r1"] }).textSectionHidden,
    ).toBe(true)
  })

  it("disables constraints for mixed types and empties", () => {
    expect(
      actionsDisplay({ shapes: [rect], selectedIds: [] }).constraints[
        "constraint-left"
      ].disabled,
    ).toBe(true)
    expect(
      actionsDisplay({
        shapes: [rect, ellipse],
        selectedIds: ["r1", "e1"],
      }).constraints["constraint-left"].disabled,
    ).toBe(true)
  })

  it("shows indeterminate mixed constraints for same-type disagreement", () => {
    const field = actionsDisplay({
      shapes: [rect, rectB],
      selectedIds: ["r1", "r2"],
    }).constraints["constraint-left"]
    expect(field).toEqual({
      checked: false,
      indeterminate: true,
      mixed: true,
      disabled: false,
    })
  })

  it("exposes concrete textAlign for text-only selection", () => {
    expect(
      actionsDisplay({ shapes: [textShape], selectedIds: ["t1"] }).textAlign,
    ).toBe("center")
  })
})

describe("panelDisplay", () => {
  it("merges geometry, appearance, and text", () => {
    const shape = {
      ...textShape,
      x: 1,
      y: 2,
      width: 3,
      height: 4,
      rotation: 5,
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 2,
      opacity: 0.8,
    }
    const state = { shapes: [shape], selectedIds: ["t1"] }
    const display = panelDisplay(state)
    expect(display.x.value).toBe("1")
    expect(display.fill.value).toBe("#ffffff")
    expect(display.opacity.value).toBe("0.8")
    expect(display.text.value).toBe("Hello")
    expect(geometryDisplay(state).x).toEqual(display.x)
  })
})
