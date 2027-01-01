import { selectionBounds } from "shared/properties/store"

/**
 * @param {readonly unknown[]} values
 * @returns {unknown | "Mixed" | ""}
 */
export function mixedValue(values) {
  if (values.length === 0) return ""
  const first = values[0]
  return values.every((value) => value === first) ? first : "Mixed"
}

/**
 * @param {import("shared/properties/store").PropertiesState} state
 */
export function selectedShapes(state) {
  if (state.selectedIds.length === 0) return []
  const selected = new Set(state.selectedIds)
  return state.shapes.filter((shape) => selected.has(shape.id))
}

/**
 * @param {unknown} value
 */
function displayString(value) {
  if (value === "" || value === "Mixed") return value
  return String(value)
}

/**
 * @param {import("shared/properties/store").PropertiesState} state
 * @returns {Record<string, { value: string, disabled: boolean, hidden?: boolean }>}
 */
export function geometryDisplay(state) {
  const selected = selectedShapes(state)
  const empty = selected.length === 0
  const multi = selected.length >= 2

  if (empty) {
    return {
      x: { value: "", disabled: true },
      y: { value: "", disabled: true },
      width: { value: "", disabled: true },
      height: { value: "", disabled: true },
      rotation: { value: "", disabled: true },
      "corner-radius": { value: "", disabled: true, hidden: true },
    }
  }

  const bounds = selectionBounds(state)
  const source = multi && bounds ? bounds : selected[0]
  const allRectangles = selected.every((shape) => shape.type === "rectangle")

  return {
    x: { value: displayString(source.x), disabled: false },
    y: { value: displayString(source.y), disabled: false },
    width: { value: displayString(source.width), disabled: multi },
    height: { value: displayString(source.height), disabled: multi },
    rotation: {
      value: displayString(mixedValue(selected.map((shape) => shape.rotation))),
      disabled: false,
    },
    "corner-radius": {
      value: allRectangles
        ? displayString(mixedValue(selected.map((shape) => shape.cornerRadius)))
        : "",
      disabled: !allRectangles,
      hidden: !allRectangles,
    },
  }
}
