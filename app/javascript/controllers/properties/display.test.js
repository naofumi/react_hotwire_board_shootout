import { describe, expect, it } from "vitest"
import {
  appearanceDisplay,
  geometryDisplay,
  panelDisplay,
  shouldCommitField,
} from "./display.js"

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

describe("appearanceDisplay", () => {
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

describe("panelDisplay", () => {
  it("merges geometry and appearance", () => {
    const state = {
      shapes: [
        {
          id: "r1",
          type: "rectangle",
          x: 1,
          y: 2,
          width: 3,
          height: 4,
          rotation: 5,
          cornerRadius: 6,
          fill: "#ffffff",
          fillOpacity: 1,
          stroke: "#000000",
          strokeWidth: 2,
          strokeOpacity: 1,
          opacity: 0.8,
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
        },
      ],
      selectedIds: ["r1"],
    }
    const display = panelDisplay(state)
    expect(display.x.value).toBe("1")
    expect(display.fill.value).toBe("#ffffff")
    expect(display.opacity.value).toBe("0.8")
    expect(geometryDisplay(state).x).toEqual(display.x)
  })
})
