import { Controller } from "@hotwired/stimulus"

const CLICK_THRESHOLD_PX = 4

export default class extends Controller {
  static targets = ["viewport", "scene", "selectionBox"]

  connect() {
    this.selectedIds = new Set()
    this.gesture = null

    this.onKeyDown = (event) => this.keyDown(event)
    window.addEventListener("keydown", this.onKeyDown)
    this.hideSelectionBox()
    this.paint()
  }

  disconnect() {
    window.removeEventListener("keydown", this.onKeyDown)
    this.endGesture()
  }

  pointerDown(event) {
    if (event.button !== 0) return
    if (this.cameraPanning()) return

    const shape = this.shapeFromEvent(event)
    const point = { x: event.clientX, y: event.clientY }

    if (shape) {
      this.gesture = {
        kind: "shape",
        pointerId: event.pointerId,
        shapeId: shape.dataset.shapeId,
        startX: point.x,
        startY: point.y,
        currentX: point.x,
        currentY: point.y,
        shift: event.shiftKey
      }
    } else {
      this.gesture = {
        kind: "marquee",
        pointerId: event.pointerId,
        startX: point.x,
        startY: point.y,
        currentX: point.x,
        currentY: point.y,
        shift: event.shiftKey,
        baseIds: new Set(this.selectedIds)
      }
      this.showSelectionBox(point.x, point.y, point.x, point.y)
    }

    this.viewportTarget.setPointerCapture(event.pointerId)
  }

  pointerMove(event) {
    if (!this.gesture || this.gesture.pointerId !== event.pointerId) return

    this.gesture.currentX = event.clientX
    this.gesture.currentY = event.clientY

    if (this.gesture.kind === "marquee") {
      this.showSelectionBox(
        this.gesture.startX,
        this.gesture.startY,
        this.gesture.currentX,
        this.gesture.currentY
      )
    }
  }

  pointerUp(event) {
    if (!this.gesture || this.gesture.pointerId !== event.pointerId) return

    this.gesture.currentX = event.clientX
    this.gesture.currentY = event.clientY
    const gesture = this.gesture
    this.endGesture()

    if (gesture.kind === "shape") {
      this.commitShapeClick(gesture)
      return
    }

    this.commitMarquee(gesture)
  }

  keyDown(event) {
    if (event.key !== "Escape") return
    if (!this.focusOnCanvas(event)) return

    if (this.gesture?.kind === "marquee") {
      event.preventDefault()
      this.selectedIds = new Set(this.gesture.baseIds)
      this.endGesture()
      this.paint()
      return
    }

    if (this.selectedIds.size === 0) return
    event.preventDefault()
    this.selectedIds = new Set()
    this.paint()
  }

  commitShapeClick(gesture) {
    const drag = Math.hypot(
      gesture.currentX - gesture.startX,
      gesture.currentY - gesture.startY
    )
    if (drag > CLICK_THRESHOLD_PX * 4) return

    if (gesture.shift) {
      if (this.selectedIds.has(gesture.shapeId)) {
        this.selectedIds.delete(gesture.shapeId)
      } else {
        this.selectedIds.add(gesture.shapeId)
      }
    } else {
      this.selectedIds = new Set([gesture.shapeId])
    }
    this.paint()
  }

  commitMarquee(gesture) {
    const drag = Math.hypot(
      gesture.currentX - gesture.startX,
      gesture.currentY - gesture.startY
    )

    if (drag < CLICK_THRESHOLD_PX) {
      if (!gesture.shift) this.selectedIds = new Set()
      this.paint()
      return
    }

    const hits = this.shapesIntersectingMarquee(gesture)
    if (hits.length === 0) {
      this.paint()
      return
    }

    if (gesture.shift) {
      for (const id of hits) this.selectedIds.add(id)
    } else {
      this.selectedIds = new Set(hits)
    }
    this.paint()
  }

  shapesIntersectingMarquee(gesture) {
    const docStart = this.screenToDoc(gesture.startX, gesture.startY)
    const docEnd = this.screenToDoc(gesture.currentX, gesture.currentY)
    const marquee = normalizeRect(docStart.x, docStart.y, docEnd.x, docEnd.y)
    const hits = []

    for (const el of this.sceneTarget.querySelectorAll('[data-testid="shape"]')) {
      const bounds = shapeBounds(el)
      if (!bounds) continue
      if (rectsIntersect(marquee, bounds)) hits.push(el.dataset.shapeId)
    }
    return hits
  }

  paint() {
    for (const el of this.sceneTarget.querySelectorAll('[data-testid="shape"]')) {
      const selected = this.selectedIds.has(el.dataset.shapeId)
      el.setAttribute("data-selected", selected ? "true" : "false")
    }
  }

  showSelectionBox(x1, y1, x2, y2) {
    const a = this.screenToDoc(x1, y1)
    const b = this.screenToDoc(x2, y2)
    const rect = normalizeRect(a.x, a.y, b.x, b.y)
    const min = 1 / this.camera().zoom
    const width = Math.max(rect.width, min)
    const height = Math.max(rect.height, min)

    this.selectionBoxTarget.setAttribute("x", rect.x)
    this.selectionBoxTarget.setAttribute("y", rect.y)
    this.selectionBoxTarget.setAttribute("width", width)
    this.selectionBoxTarget.setAttribute("height", height)
    this.selectionBoxTarget.removeAttribute("hidden")
    this.selectionBoxTarget.style.display = ""
  }

  hideSelectionBox() {
    if (!this.hasSelectionBoxTarget) return
    this.selectionBoxTarget.setAttribute("hidden", "")
    this.selectionBoxTarget.style.display = "none"
    this.selectionBoxTarget.setAttribute("width", "0")
    this.selectionBoxTarget.setAttribute("height", "0")
  }

  endGesture() {
    if (this.gesture && this.viewportTarget.hasPointerCapture?.(this.gesture.pointerId)) {
      try {
        this.viewportTarget.releasePointerCapture(this.gesture.pointerId)
      } catch (_) {
        // already released
      }
    }
    this.gesture = null
    this.hideSelectionBox()
  }

  shapeFromEvent(event) {
    const path = typeof event.composedPath === "function" ? event.composedPath() : []
    for (const node of path) {
      if (node instanceof Element && node.matches?.('[data-testid="shape"]')) return node
    }
    const target = event.target
    if (!(target instanceof Element)) return null
    return target.closest('[data-testid="shape"]')
  }

  screenToDoc(clientX, clientY) {
    const rect = this.viewportTarget.getBoundingClientRect()
    const camera = this.camera()
    return {
      x: (clientX - rect.left - camera.x) / camera.zoom,
      y: (clientY - rect.top - camera.y) / camera.zoom
    }
  }

  camera() {
    const controller = this.application.getControllerForElementAndIdentifier(
      this.element,
      "canvas--camera"
    )
    if (!controller) return { x: 0, y: 0, zoom: 1 }
    return {
      x: Number(controller.x) || 0,
      y: Number(controller.y) || 0,
      zoom: Number(controller.zoom) || 1
    }
  }

  cameraPanning() {
    const controller = this.application.getControllerForElementAndIdentifier(
      this.element,
      "canvas--camera"
    )
    if (!controller) return false
    return Boolean(controller.spaceDown || controller.pan)
  }

  focusOnCanvas(event) {
    const target = event.target
    if (!(target instanceof Element)) return true
    if (target.closest("input, textarea, select, [contenteditable='true']")) return false
    return (
      target === this.viewportTarget ||
      this.viewportTarget.contains(target) ||
      target === document.body ||
      target === document.documentElement
    )
  }
}

function normalizeRect(x1, y1, x2, y2) {
  const x = Math.min(x1, x2)
  const y = Math.min(y1, y2)
  return {
    x,
    y,
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1)
  }
}

function rectsIntersect(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

function shapeBounds(el) {
  try {
    const box = el.getBBox()
    if (!Number.isFinite(box.width) || !Number.isFinite(box.height)) return null
    if (box.width <= 0 && box.height <= 0) return null
    return { x: box.x, y: box.y, width: box.width, height: box.height }
  } catch (_) {
    return null
  }
}
