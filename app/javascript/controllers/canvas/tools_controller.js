import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["button"]
  static values = { current: { type: String, default: "select" } }

  connect() {
    this.syncButtons()
  }

  select(event) {
    const tool = event.currentTarget.dataset.tool
    if (!tool) return
    this.setTool(tool)
  }

  setTool(tool) {
    this.currentValue = tool
    this.syncButtons()
  }

  get tool() {
    return this.currentValue
  }

  syncButtons() {
    if (!this.hasButtonTarget) return
    for (const button of this.buttonTargets) {
      button.classList.toggle("is-active", button.dataset.tool === this.currentValue)
    }
  }
}
