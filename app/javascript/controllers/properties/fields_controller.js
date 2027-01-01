import { Controller } from "@hotwired/stimulus"
import {
  align,
  distribute,
  getState,
  setProperty,
  subscribe,
} from "shared/properties/store"
import {
  ALIGN_EDGES,
  APPEARANCE_STORE_KEYS,
  CONSTRAINT_STORE_KEYS,
  DISTRIBUTE_AXES,
  TEXT_ALIGNS,
  TEXT_STORE_KEYS,
  actionsDisplay,
  panelDisplay,
  shouldCommitField,
} from "controllers/properties/display"

const STORE_KEYS = {
  x: "x",
  y: "y",
  width: "width",
  height: "height",
  rotation: "rotation",
  "corner-radius": "cornerRadius",
  ...APPEARANCE_STORE_KEYS,
  ...TEXT_STORE_KEYS,
}

const FIELD_NAMES = Object.keys(STORE_KEYS)

/**
 * @param {EventTarget | null} target
 * @returns {target is HTMLInputElement | HTMLSelectElement}
 */
function isTextControl(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement
}

export default class extends Controller {
  connect() {
    this.draftKey = null
    this.draftBaseline = null
    /** @type {Map<string, HTMLInputElement | HTMLSelectElement>} */
    this.inputs = new Map()
    /** @type {Map<string, HTMLInputElement>} */
    this.constraints = new Map()
    /** @type {Map<string, HTMLButtonElement>} */
    this.alignButtons = new Map()
    /** @type {Map<string, HTMLButtonElement>} */
    this.distributeButtons = new Map()
    /** @type {Map<string, HTMLButtonElement>} */
    this.textAlignButtons = new Map()

    for (const name of FIELD_NAMES) {
      const input = this.element.querySelector(`[data-testid="prop-${name}"]`)
      if (!isTextControl(input)) continue
      if (input instanceof HTMLInputElement && input.type === "checkbox") continue
      this.inputs.set(name, input)
      input.addEventListener("focus", this.onFocus)
      input.addEventListener("blur", this.onBlur)
      input.addEventListener("keydown", this.onKeyDown)
      if (input instanceof HTMLSelectElement) {
        input.addEventListener("change", this.onSelectChange)
      }
    }

    for (const name of Object.keys(CONSTRAINT_STORE_KEYS)) {
      const input = this.element.querySelector(`[data-testid="prop-${name}"]`)
      if (!(input instanceof HTMLInputElement) || input.type !== "checkbox") continue
      this.constraints.set(name, input)
      input.addEventListener("change", this.onConstraintChange)
    }

    for (const edge of ALIGN_EDGES) {
      const button = this.element.querySelector(`[data-testid="btn-align-${edge}"]`)
      if (!(button instanceof HTMLButtonElement)) continue
      this.alignButtons.set(edge, button)
      button.addEventListener("click", this.onAlignClick)
    }

    for (const { testid, axis } of DISTRIBUTE_AXES) {
      const button = this.element.querySelector(`[data-testid="${testid}"]`)
      if (!(button instanceof HTMLButtonElement)) continue
      this.distributeButtons.set(axis, button)
      button.addEventListener("click", this.onDistributeClick)
    }

    for (const alignValue of TEXT_ALIGNS) {
      const button = this.element.querySelector(`[data-testid="btn-text-align-${alignValue}"]`)
      if (!(button instanceof HTMLButtonElement)) continue
      this.textAlignButtons.set(alignValue, button)
      button.addEventListener("click", this.onTextAlignClick)
    }

    this.textSection = this.element.querySelector('[data-testid="section-text"]')

    this.canvas = this.canvasHost()
    this.canvas?.addEventListener("pointerdown", this.onCanvasPointerDown, true)

    this.unsubscribe = subscribe(() => this.sync())
    this.sync()
  }

  disconnect() {
    this.unsubscribe?.()
    this.unsubscribe = null

    this.canvas?.removeEventListener("pointerdown", this.onCanvasPointerDown, true)
    this.canvas = null

    for (const input of this.inputs.values()) {
      input.removeEventListener("focus", this.onFocus)
      input.removeEventListener("blur", this.onBlur)
      input.removeEventListener("keydown", this.onKeyDown)
      if (input instanceof HTMLSelectElement) {
        input.removeEventListener("change", this.onSelectChange)
      }
    }
    this.inputs.clear()

    for (const input of this.constraints.values()) {
      input.removeEventListener("change", this.onConstraintChange)
    }
    this.constraints.clear()

    for (const button of this.alignButtons.values()) {
      button.removeEventListener("click", this.onAlignClick)
    }
    this.alignButtons.clear()

    for (const button of this.distributeButtons.values()) {
      button.removeEventListener("click", this.onDistributeClick)
    }
    this.distributeButtons.clear()

    for (const button of this.textAlignButtons.values()) {
      button.removeEventListener("click", this.onTextAlignClick)
    }
    this.textAlignButtons.clear()

    this.textSection = null
  }

  canvasHost() {
    const root = this.element.closest("[data-testid='properties-root']")
    const canvas = root?.querySelector("[data-testid='properties-canvas']")
    return canvas instanceof HTMLElement ? canvas : null
  }

  onCanvasPointerDown = () => {
    if (!this.draftKey) return
    const input = this.inputs.get(this.draftKey)
    if (!isTextControl(input)) return
    input.blur()
  }

  onFocus = (event) => {
    const input = event.currentTarget
    if (!isTextControl(input)) return
    this.draftKey = input.dataset.prop ?? null
    this.draftBaseline = input.value
  }

  onBlur = (event) => {
    const input = event.currentTarget
    if (!isTextControl(input)) return
    if (this.draftKey !== input.dataset.prop) return
    this.commit(input)
  }

  onSelectChange = (event) => {
    const input = event.currentTarget
    if (!(input instanceof HTMLSelectElement)) return
    if (this.draftKey !== input.dataset.prop) {
      this.draftKey = input.dataset.prop ?? null
      this.draftBaseline = null
    }
    this.commit(input)
  }

  onKeyDown = (event) => {
    const input = event.currentTarget
    if (!isTextControl(input)) return

    if (event.key === "Enter") {
      event.preventDefault()
      this.commit(input)
      this.focusCanvas()
      return
    }

    if (event.key === "Escape") {
      event.preventDefault()
      this.draftKey = null
      this.draftBaseline = null
      this.sync()
      this.focusCanvas()
    }
  }

  onConstraintChange = (event) => {
    const input = event.currentTarget
    if (!(input instanceof HTMLInputElement)) return
    const name = input.dataset.prop
    if (!name) return
    const key = CONSTRAINT_STORE_KEYS[name]
    if (!key) return
    setProperty(key, input.checked)
    this.sync()
  }

  onAlignClick = (event) => {
    const button = event.currentTarget
    if (!(button instanceof HTMLButtonElement)) return
    const edge = button.dataset.align
    if (!edge) return
    align(/** @type {import("shared/properties/store").AlignEdge} */ (edge))
    this.sync()
  }

  onDistributeClick = (event) => {
    const button = event.currentTarget
    if (!(button instanceof HTMLButtonElement)) return
    const axis = button.dataset.distribute
    if (!axis) return
    distribute(/** @type {import("shared/properties/store").DistributeAxis} */ (axis))
    this.sync()
  }

  onTextAlignClick = (event) => {
    const button = event.currentTarget
    if (!(button instanceof HTMLButtonElement)) return
    const value = button.dataset.textAlign
    if (!value) return
    setProperty("textAlign", value)
    this.sync()
  }

  /**
   * @param {HTMLInputElement | HTMLSelectElement} input
   */
  commit(input) {
    const name = input.dataset.prop
    const baseline = this.draftBaseline
    const value = input.value
    this.draftKey = null
    this.draftBaseline = null
    if (!name) return
    const key = STORE_KEYS[name]
    if (!key) return
    if (!shouldCommitField(value, baseline)) {
      this.sync()
      return
    }
    setProperty(key, value)
    this.sync()
  }

  focusCanvas() {
    this.canvasHost()?.focus()
  }

  sync() {
    const state = getState()
    const display = panelDisplay(state)
    const actions = actionsDisplay(state)

    for (const [name, input] of this.inputs) {
      const field = display[name]
      if (!field) continue

      input.disabled = field.disabled
      input.hidden = Boolean(field.hidden)

      const wrap = input.closest("[data-field]")
      if (wrap instanceof HTMLElement) wrap.hidden = Boolean(field.hidden)

      if (this.draftKey === name) continue
      if (input.value !== field.value) input.value = field.value
    }

    for (const [name, input] of this.constraints) {
      const field = actions.constraints[name]
      if (!field) continue
      input.disabled = field.disabled
      input.indeterminate = field.indeterminate
      input.checked = field.checked
      if (field.mixed) input.dataset.mixed = "true"
      else delete input.dataset.mixed
    }

    for (const button of this.alignButtons.values()) {
      button.disabled = !actions.multiSelect
    }
    for (const button of this.distributeButtons.values()) {
      button.disabled = !actions.multiSelect
    }

    if (this.textSection instanceof HTMLElement) {
      this.textSection.hidden = actions.textSectionHidden
    }

    for (const [alignValue, button] of this.textAlignButtons) {
      button.disabled = actions.textSectionHidden
      const pressed = actions.textAlign === alignValue
      button.setAttribute("aria-pressed", pressed ? "true" : "false")
    }
  }
}
