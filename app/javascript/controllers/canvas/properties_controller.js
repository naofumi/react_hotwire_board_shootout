import { Controller } from "@hotwired/stimulus"
import { commonValue, readShapeGeometry } from "controllers/canvas/geometry"

export default class extends Controller {
  static targets = ["x", "y", "width", "height", "text"]
  static outlets = ["canvas--selection"]

  draft = null

  connect() {
    if (this.hasCanvasSelectionOutlet) {
      this.sync(this.canvasSelectionOutlet.selectedElements())
    }
  }

  focus(event) {
    const input = event.currentTarget
    this.draft = { name: input.dataset.prop, value: input.value }
  }

  keyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault()
      this.commit(event.currentTarget)
      return
    }
    if (event.key === "Escape") {
      event.preventDefault()
      this.cancel(event.currentTarget)
    }
  }

  sync(selectedElements) {
    if (!this.hasXTarget) return

    if (!selectedElements || selectedElements.length === 0) {
      this.xTarget.value = ""
      this.yTarget.value = ""
      this.widthTarget.value = ""
      this.heightTarget.value = ""
      this.textTarget.value = ""
      return
    }

    const geometries = selectedElements.map((el) => readShapeGeometry(el))
    this.xTarget.value = commonValue(geometries.map((g) => g.x))
    this.yTarget.value = commonValue(geometries.map((g) => g.y))
    this.widthTarget.value = commonValue(geometries.map((g) => g.width))
    this.heightTarget.value = commonValue(geometries.map((g) => g.height))

    const texts = selectedElements
      .filter((el) => el.dataset.shapeType === "text")
      .map((el) => el.dataset.text || el.textContent || "")
    this.textTarget.value =
      texts.length === selectedElements.length ? commonValue(texts) : ""
  }

  focusText() {
    if (!this.hasTextTarget) return
    this.textTarget.focus()
    this.textTarget.select()
    this.draft = { name: "text", value: this.textTarget.value }
  }

  commit(input) {
    if (!this.hasCanvasSelectionOutlet) return
    const name = input.dataset.prop
    const raw = input.value
    const before = this.draft?.name === name ? this.draft.value : null
    this.draft = null
    this.canvasSelectionOutlet.applyProperty(name, raw, before)
  }

  cancel(input) {
    if (this.draft && this.draft.name === input.dataset.prop) {
      input.value = this.draft.value
    } else if (this.hasCanvasSelectionOutlet) {
      this.sync(this.canvasSelectionOutlet.selectedElements())
    }
    this.draft = null
    if (this.hasCanvasSelectionOutlet) this.canvasSelectionOutlet.focusViewport()
  }
}
