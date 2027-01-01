import { Controller } from "@hotwired/stimulus"
import {
  align,
  distribute,
  getState,
  setProperty,
  subscribe,
} from "shared/properties/store"
import {
  APPEARANCE_STORE_KEYS,
  CONSTRAINT_STORE_KEYS,
  TEXT_STORE_KEYS,
  actionsDisplay,
  panelDisplay,
  shouldCommitField,
} from "controllers/properties_actions/display"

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

/**
 * @param {EventTarget | null} target
 * @returns {target is HTMLInputElement | HTMLSelectElement}
 */
function isTextControl(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement
}

export default class extends Controller {
  static targets = [
    "field",
    "constraint",
    "alignButton",
    "distributeButton",
    "textAlignButton",
    "textSection",
  ]

  connect() {
    this.draftKey = null
    this.draftBaseline = null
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
  }

  canvasHost() {
    const root = this.element.closest("[data-testid='properties-root']")
    const canvas = root?.querySelector("[data-testid='properties-canvas']")
    return canvas instanceof HTMLElement ? canvas : null
  }

  onCanvasPointerDown = () => {
    if (!this.draftKey) return
    const input = this.fieldTargets.find((el) => el.dataset.prop === this.draftKey)
    if (!isTextControl(input)) return
    input.blur()
  }

  focusField(event) {
    const input = event.currentTarget
    if (!isTextControl(input)) return
    this.draftKey = input.dataset.prop ?? null
    this.draftBaseline = input.value
  }

  blurField(event) {
    const input = event.currentTarget
    if (!isTextControl(input)) return
    if (this.draftKey !== input.dataset.prop) return
    this.commit(input)
  }

  changeSelect(event) {
    const input = event.currentTarget
    if (!(input instanceof HTMLSelectElement)) return
    if (this.draftKey !== input.dataset.prop) {
      this.draftKey = input.dataset.prop ?? null
      this.draftBaseline = null
    }
    this.commit(input)
  }

  commitOnEnter(event) {
    const input = event.currentTarget
    if (!isTextControl(input)) return
    this.commit(input)
    this.focusCanvas()
  }

  cancelOnEscape(event) {
    const input = event.currentTarget
    if (!isTextControl(input)) return
    this.draftKey = null
    this.draftBaseline = null
    this.sync()
    this.focusCanvas()
  }

  toggleConstraint(event) {
    const input = event.currentTarget
    if (!(input instanceof HTMLInputElement)) return
    const name = input.dataset.prop
    if (!name) return
    const key = CONSTRAINT_STORE_KEYS[name]
    if (!key) return
    setProperty(key, input.checked)
    this.sync()
  }

  alignSelection({ params }) {
    const edge = params.edge
    if (!edge) return
    align(/** @type {import("shared/properties/store").AlignEdge} */ (edge))
    this.sync()
  }

  distributeSelection({ params }) {
    const axis = params.axis
    if (!axis) return
    distribute(/** @type {import("shared/properties/store").DistributeAxis} */ (axis))
    this.sync()
  }

  setTextAlign({ params }) {
    const value = params.align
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

    for (const input of this.fieldTargets) {
      const name = input.dataset.prop
      if (!name) continue
      const field = display[name]
      if (!field) continue

      input.disabled = field.disabled
      input.hidden = Boolean(field.hidden)

      const wrap = input.closest("[data-field]")
      if (wrap instanceof HTMLElement) wrap.hidden = Boolean(field.hidden)

      if (this.draftKey === name) continue
      if (input.value !== field.value) input.value = field.value
    }

    for (const input of this.constraintTargets) {
      const name = input.dataset.prop
      if (!name) continue
      const field = actions.constraints[name]
      if (!field) continue
      input.disabled = field.disabled
      input.indeterminate = field.indeterminate
      input.checked = field.checked
      if (field.mixed) input.dataset.mixed = "true"
      else delete input.dataset.mixed
    }

    for (const button of this.alignButtonTargets) {
      button.disabled = !actions.multiSelect
    }
    for (const button of this.distributeButtonTargets) {
      button.disabled = !actions.multiSelect
    }

    if (this.hasTextSectionTarget) {
      this.textSectionTarget.hidden = actions.textSectionHidden
    }

    for (const button of this.textAlignButtonTargets) {
      button.disabled = actions.textSectionHidden
      const pressed = actions.textAlign === button.dataset.textAlign
      button.setAttribute("aria-pressed", pressed ? "true" : "false")
    }
  }
}
