import { selectionBounds } from "shared/properties/store"

/** @type {Record<string, string>} */
export const APPEARANCE_STORE_KEYS = {
  fill: "fill",
  "fill-opacity": "fillOpacity",
  stroke: "stroke",
  "stroke-width": "strokeWidth",
  "stroke-opacity": "strokeOpacity",
  opacity: "opacity",
}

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
 * Whether a focused field's draft should call setProperty on commit.
 * Skips unchanged values and display-only sentinels (`Mixed`, empty).
 *
 * @param {string} value
 * @param {string | null | undefined} baseline value shown when the field was focused
 */
export function shouldCommitField(value, baseline) {
  if (value === "" || value === "Mixed") return false
  if (value === baseline) return false
  return true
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

/**
 * @param {import("shared/properties/store").PropertiesState} state
 * @returns {Record<string, { value: string, disabled: boolean }>}
 */
export function appearanceDisplay(state) {
  const selected = selectedShapes(state)
  const empty = selected.length === 0
  /** @type {Record<string, { value: string, disabled: boolean }>} */
  const display = {}

  for (const [name, key] of Object.entries(APPEARANCE_STORE_KEYS)) {
    display[name] = {
      value: empty
        ? ""
        : displayString(mixedValue(selected.map((shape) => shape[key]))),
      disabled: empty,
    }
  }

  return display
}

/**
 * @param {import("shared/properties/store").PropertiesState} state
 */
export function panelDisplay(state) {
  return {
    ...geometryDisplay(state),
    ...appearanceDisplay(state),
  }
}
