import { Controller } from "@hotwired/stimulus"
import { bootPropertiesPage, readEmbeddedDocument } from "shared/properties/boot"

export default class extends Controller {
  connect() {
    this.canvasSession = bootPropertiesPage(this.element, readEmbeddedDocument())
  }

  disconnect() {
    this.canvasSession?.destroy?.()
    this.canvasSession = null
  }
}
