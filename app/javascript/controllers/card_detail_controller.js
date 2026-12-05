import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static values = { returnPath: String, cardId: String }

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
    if (this.element.open) this.element.close()
    document.dispatchEvent(new CustomEvent("board:detail-closed", {
      detail: { cardId: this.cardIdValue }
    }))
    history.pushState({}, "", this.returnPathValue)

    const frame = document.getElementById("card_detail")
    if (!frame) return
    frame.loaded.then(() => frame.removeAttribute("src"))
  }
}
