import { Controller } from "@hotwired/stimulus"
import { bootPropertiesPage, readEmbeddedDocument } from "shared/properties/boot"

export default class extends Controller {
  connect() {
    const root = this.element.closest("[data-testid='properties-root']")
    if (!(root instanceof HTMLElement)) {
      throw new Error("Missing properties-root")
    }
    this.canvasSession = bootPropertiesPage(root, readEmbeddedDocument())
  }

  disconnect() {
    this.canvasSession?.destroy?.()
    this.canvasSession = null
  }
}
