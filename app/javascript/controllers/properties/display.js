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

/** @type {Record<string, string>} */
export const CONSTRAINT_STORE_KEYS = {
  "constraint-left": "constraintLeft",
  "constraint-right": "constraintRight",
  "constraint-top": "constraintTop",
  "constraint-bottom": "constraintBottom",
  "constraint-center-h": "constraintCenterH",
  "constraint-center-v": "constraintCenterV",
}

/** @type {Record<string, string>} */
export const TEXT_STORE_KEYS = {
  text: "text",
  "font-size": "fontSize",
  "font-weight": "fontWeight",
}

export const ALIGN_EDGES = ["left", "center", "right", "top", "middle", "bottom"]

export const DISTRIBUTE_AXES = [
  { testid: "btn-distribute-h", axis: "horizontal" },
  { testid: "btn-distribute-v", axis: "vertical" },
]

export const TEXT_ALIGNS = ["left", "center", "right"]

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
 * @param {readonly boolean[]} values
 * @returns {{ checked: boolean, indeterminate: boolean, mixed: boolean }}
 */
export function booleanFieldState(values) {
  if (values.length === 0) {
    return { checked: false, indeterminate: false, mixed: false }
  }
  const first = values[0]
  if (values.every((value) => value === first)) {
    return { checked: Boolean(first), indeterminate: false, mixed: false }
  }
  return { checked: false, indeterminate: true, mixed: true }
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
 * @returns {Record<string, { value: string, disabled: boolean }>}
 */
export function textDisplay(state) {
  const selected = selectedShapes(state)
  const allText =
    selected.length > 0 && selected.every((shape) => shape.type === "text")
  /** @type {Record<string, { value: string, disabled: boolean }>} */
  const display = {}

  for (const [name, key] of Object.entries(TEXT_STORE_KEYS)) {
    display[name] = {
      value: allText
        ? displayString(mixedValue(selected.map((shape) => shape[key])))
        : "",
      disabled: !allText,
    }
  }

  return display
}

/**
 * @param {import("shared/properties/store").PropertiesState} state
 */
export function actionsDisplay(state) {
  const selected = selectedShapes(state)
  const empty = selected.length === 0
  const multi = selected.length >= 2
  const sameType = !empty && selected.every((shape) => shape.type === selected[0].type)
  const allText = !empty && selected.every((shape) => shape.type === "text")

  /** @type {Record<string, { checked: boolean, indeterminate: boolean, mixed: boolean, disabled: boolean }>} */
  const constraints = {}
  for (const [name, key] of Object.entries(CONSTRAINT_STORE_KEYS)) {
    const values = selected.map((shape) => shape[key])
    const bool = booleanFieldState(values)
    constraints[name] = {
      ...bool,
      disabled: empty || !sameType,
    }
  }

  return {
    multiSelect: multi,
    textSectionHidden: !allText,
    textAlign: allText
      ? displayString(mixedValue(selected.map((shape) => shape.textAlign)))
      : "",
    constraints,
  }
}

/**
 * @param {import("shared/properties/store").PropertiesState} state
 */
export function panelDisplay(state) {
  return {
    ...geometryDisplay(state),
    ...appearanceDisplay(state),
    ...textDisplay(state),
  }
}
