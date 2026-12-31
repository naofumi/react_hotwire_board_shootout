import { Controller } from "@hotwired/stimulus"

const MIN_ZOOM = 0.1
const MAX_ZOOM = 4

export default class extends Controller {
  static targets = ["viewport", "scene"]

  connect() {
    this.x = 0
    this.y = 0
    this.zoom = 1
    this.spaceDown = false
    this.pan = null

    this.onKeyDown = (event) => this.keyDown(event)
    this.onKeyUp = (event) => this.keyUp(event)
    window.addEventListener("keydown", this.onKeyDown)
    window.addEventListener("keyup", this.onKeyUp)

    window.setCanvasZoomForTest = (level) => {
      this.zoom = clampZoom(level)
      this.applyCamera()
    }

    this.applyCamera()
  }

  disconnect() {
    window.removeEventListener("keydown", this.onKeyDown)
    window.removeEventListener("keyup", this.onKeyUp)
    if (window.setCanvasZoomForTest) delete window.setCanvasZoomForTest
    this.endPan()
  }

  wheel(event) {
    event.preventDefault()
    const rect = this.viewportTarget.getBoundingClientRect()
    const screenX = event.clientX - rect.left
    const screenY = event.clientY - rect.top
    const worldX = (screenX - this.x) / this.zoom
    const worldY = (screenY - this.y) / this.zoom
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1
    this.zoom = clampZoom(this.zoom * factor)
    this.x = screenX - worldX * this.zoom
    this.y = screenY - worldY * this.zoom
    this.applyCamera()
  }

  pointerDown(event) {
    const middle = event.button === 1
    const spacePan = event.button === 0 && this.spaceDown
    if (!middle && !spacePan) return

    event.preventDefault()
    this.pan = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY
    }
    this.viewportTarget.setPointerCapture(event.pointerId)
  }

  pointerMove(event) {
    if (!this.pan || this.pan.pointerId !== event.pointerId) return

    const dx = event.clientX - this.pan.lastX
    const dy = event.clientY - this.pan.lastY
    this.pan.lastX = event.clientX
    this.pan.lastY = event.clientY
    this.x += dx
    this.y += dy
    this.applyCamera()
  }

  pointerUp(event) {
    if (!this.pan || this.pan.pointerId !== event.pointerId) return
    this.endPan()
  }

  contextMenu(event) {
    if (this.spaceDown) event.preventDefault()
  }

  keyDown(event) {
    if (event.code !== "Space") return
    if (event.target !== this.viewportTarget && !this.viewportTarget.contains(event.target)) return
    event.preventDefault()
    if (event.repeat) return
    this.spaceDown = true
    this.viewportTarget.classList.add("is-panning")
  }

  keyUp(event) {
    if (event.code === "Space") {
      this.spaceDown = false
      this.viewportTarget.classList.remove("is-panning")
    }
  }

  applyCamera() {
    this.sceneTarget.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.zoom})`
    this.element.dispatchEvent(new CustomEvent("canvas:camera", { bubbles: false }))
  }

  endPan() {
    this.pan = null
  }
}

function clampZoom(level) {
  const zoom = Number(level)
  if (!Number.isFinite(zoom)) return MIN_ZOOM
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}
