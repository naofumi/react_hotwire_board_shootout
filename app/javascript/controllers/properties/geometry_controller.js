import { Controller } from "@hotwired/stimulus"
import { getState, setProperty, subscribe } from "shared/properties/store"
import { panelDisplay, shouldCommitField } from "controllers/properties/display"

const FIELD_NAMES = [
  "x",
  "y",
  "width",
  "height",
  "rotation",
  "corner-radius",
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "opacity",
]

const STORE_KEYS = {
  x: "x",
  y: "y",
  width: "width",
  height: "height",
  rotation: "rotation",
  "corner-radius": "cornerRadius",
  fill: "fill",
  "fill-opacity": "fillOpacity",
  stroke: "stroke",
  "stroke-width": "strokeWidth",
  "stroke-opacity": "strokeOpacity",
  opacity: "opacity",
}

export default class extends Controller {
  connect() {
    this.draftKey = null
    this.draftBaseline = null
    /** @type {Map<string, HTMLInputElement>} */
    this.inputs = new Map()

    for (const name of FIELD_NAMES) {
      const input = this.element.querySelector(`[data-testid="prop-${name}"]`)
      if (!(input instanceof HTMLInputElement)) continue
      this.inputs.set(name, input)
      input.addEventListener("focus", this.onFocus)
      input.addEventListener("blur", this.onBlur)
      input.addEventListener("keydown", this.onKeyDown)
    }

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
    }
    this.inputs.clear()
  }

  canvasHost() {
    const root = this.element.closest("[data-testid='properties-root']")
    const canvas = root?.querySelector("[data-testid='properties-canvas']")
    return canvas instanceof HTMLElement ? canvas : null
  }

  onCanvasPointerDown = () => {
    if (!this.draftKey) return
    const input = this.inputs.get(this.draftKey)
    if (!(input instanceof HTMLInputElement)) return
    input.blur()
  }

  onFocus = (event) => {
    const input = event.currentTarget
    if (!(input instanceof HTMLInputElement)) return
    this.draftKey = input.dataset.prop ?? null
    this.draftBaseline = input.value
  }

  onBlur = (event) => {
    const input = event.currentTarget
    if (!(input instanceof HTMLInputElement)) return
    if (this.draftKey !== input.dataset.prop) return
    this.commit(input)
  }

  onKeyDown = (event) => {
    const input = event.currentTarget
    if (!(input instanceof HTMLInputElement)) return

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

  /**
   * @param {HTMLInputElement} input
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
    const display = panelDisplay(getState())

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
  }
}
