import { Controller } from "@hotwired/stimulus"
import { bootPropertiesPage, readEmbeddedDocument } from "shared/properties/boot"

// Trivial host mount for the shared canvas. Panel controllers land in later PRs.
export default class extends Controller {
  connect() {
    this.canvasSession = bootPropertiesPage(this.element, readEmbeddedDocument())
  }

  disconnect() {
    this.canvasSession?.destroy?.()
    this.canvasSession = null
  }
}
