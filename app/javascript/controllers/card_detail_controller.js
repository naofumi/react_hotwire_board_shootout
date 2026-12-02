import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static values = { returnPath: String }

  connect() {
    this.onCancel = (event) => {
      event.preventDefault()
      this.close()
    }
    this.element.addEventListener("cancel", this.onCancel)
    if (!this.element.open) this.element.showModal()
  }

  disconnect() {
    this.element.removeEventListener("cancel", this.onCancel)
  }

  close() {
    if (this.left) return

    this.left = true
    Turbo.visit(this.returnPathValue)
  }
}
