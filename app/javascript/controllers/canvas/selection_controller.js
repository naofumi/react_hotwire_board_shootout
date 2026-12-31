import { Controller } from "@hotwired/stimulus"
import {
  HANDLES,
  applyShapeGeometry,
  geometryAfterResize,
  handlePosition,
  handleSize,
  readShapeGeometry,
  translateGeometry
} from "controllers/canvas/geometry"

const CLICK_THRESHOLD_PX = 4
const MOVE_THRESHOLD_PX = 4

export default class extends Controller {
  static targets = ["viewport", "scene", "selectionBox", "handles", "handle"]

  connect() {
    this.selectedIds = new Set()
    this.gesture = null
    this.raf = null
    this.handleBounds = null

    this.onKeyDown = (event) => this.keyDown(event)
    this.onCamera = () => this.paintHandles()
    window.addEventListener("keydown", this.onKeyDown)
    this.element.addEventListener("canvas:camera", this.onCamera)
    this.hideSelectionBox()
    this.paint()
  }

  disconnect() {
    window.removeEventListener("keydown", this.onKeyDown)
    this.element.removeEventListener("canvas:camera", this.onCamera)
    this.cancelRaf()
    this.endGesture()
  }

  pointerDown(event) {
    if (event.button !== 0) return
    if (this.cameraPanning()) return

    const handle = this.handleFromEvent(event)
    const point = { x: event.clientX, y: event.clientY }

    if (handle) {
      this.beginResize(handle, event.pointerId, point)
      this.viewportTarget.setPointerCapture(event.pointerId)
      return
    }

    const shape = this.shapeFromEvent(event)

    if (shape) {
      this.beginShapePointer(shape, event.pointerId, point, event.shiftKey)
      this.viewportTarget.setPointerCapture(event.pointerId)
      return
    }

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
    this.viewportTarget.setPointerCapture(event.pointerId)
  }

  pointerMove(event) {
    if (!this.gesture || this.gesture.pointerId !== event.pointerId) return

    this.gesture.currentX = event.clientX
    this.gesture.currentY = event.clientY
    this.scheduleFlush()
  }

  pointerUp(event) {
    if (!this.gesture || this.gesture.pointerId !== event.pointerId) return

    this.gesture.currentX = event.clientX
    this.gesture.currentY = event.clientY
    this.flushGesture()

    const gesture = this.gesture
    this.endGesture()

    if (gesture.kind === "marquee") {
      this.commitMarquee(gesture)
      return
    }

    if (gesture.kind === "shape" || gesture.kind === "move") {
      if (!gesture.moved) this.commitShapeClick(gesture)
      else this.commitTransform(gesture)
      return
    }

    if (gesture.kind === "resize") {
      if (gesture.moved) this.commitTransform(gesture)
    }
  }

  keyDown(event) {
    if (this.nudgeFromKey(event)) return
    if (event.key !== "Escape") return
    if (!this.focusOnCanvas(event)) return

    if (this.gesture?.kind === "move" || this.gesture?.kind === "resize") {
      event.preventDefault()
      this.restoreGestureOrigins(this.gesture)
      this.endGesture()
      this.paint()
      return
    }

    if (this.gesture?.kind === "marquee") {
      event.preventDefault()
      this.selectedIds = new Set(this.gesture.baseIds)
      this.endGesture()
      this.paint()
      return
    }

    if (this.gesture?.kind === "shape") {
      event.preventDefault()
      this.endGesture()
      return
    }

    if (this.selectedIds.size === 0) return
    event.preventDefault()
    this.selectedIds = new Set()
    this.paint()
  }

  beginShapePointer(shape, pointerId, point, shift) {
    const shapeId = shape.dataset.shapeId

    if (!shift && !this.selectedIds.has(shapeId)) {
      this.selectedIds = new Set([shapeId])
      this.paint()
    }

    const targets = this.snapshotSelection()
    this.gesture = {
      kind: "shape",
      pointerId,
      shapeId,
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
      shift,
      moved: false,
      targets
    }
  }

  beginResize(handleEl, pointerId, point) {
    if (this.selectedIds.size !== 1) return

    const shapeId = [...this.selectedIds][0]
    const el = this.shapeElement(shapeId)
    if (!el) return

    const origin = readShapeGeometry(el)
    this.gesture = {
      kind: "resize",
      pointerId,
      handle: handleEl.dataset.handle,
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
      moved: false,
      targets: [{ el, origin }],
      bounds: { x: origin.x, y: origin.y, width: origin.width, height: origin.height }
    }
  }

  scheduleFlush() {
    if (this.raf != null) return
    this.raf = requestAnimationFrame(() => {
      this.raf = null
      this.flushGesture()
    })
  }

  cancelRaf() {
    if (this.raf == null) return
    cancelAnimationFrame(this.raf)
    this.raf = null
  }

  flushGesture() {
    const gesture = this.gesture
    if (!gesture) return

    if (gesture.kind === "marquee") {
      this.showSelectionBox(gesture.startX, gesture.startY, gesture.currentX, gesture.currentY)
      return
    }

    if (gesture.kind === "shape" || gesture.kind === "move") {
      const dist = Math.hypot(gesture.currentX - gesture.startX, gesture.currentY - gesture.startY)
      if (!gesture.moved && dist < MOVE_THRESHOLD_PX) return
      if (gesture.shift && !this.selectedIds.has(gesture.shapeId)) return

      gesture.moved = true
      gesture.kind = "move"
      this.applyMove(gesture)
      return
    }

    if (gesture.kind === "resize") {
      const dist = Math.hypot(gesture.currentX - gesture.startX, gesture.currentY - gesture.startY)
      if (!gesture.moved && dist < MOVE_THRESHOLD_PX) return
      gesture.moved = true
      this.applyResize(gesture)
    }
  }

  applyMove(gesture) {
    const zoom = this.camera().zoom
    const dx = (gesture.currentX - gesture.startX) / zoom
    const dy = (gesture.currentY - gesture.startY) / zoom

    for (const target of gesture.targets) {
      applyShapeGeometry(target.el, translateGeometry(target.origin, dx, dy))
    }

    this.syncHandlesAfterTransform()
  }

  applyResize(gesture) {
    const target = gesture.targets[0]
    if (!target) return

    const doc = this.screenToDoc(gesture.currentX, gesture.currentY)
    const result = geometryAfterResize(target.origin, gesture.handle, doc.x, doc.y)
    applyShapeGeometry(target.el, result.geometry)
    gesture.bounds = result.bounds
    this.layoutHandles(result.bounds)
  }

  syncHandlesAfterTransform() {
    if (this.selectedIds.size !== 1) {
      this.hideHandles()
      return
    }
    const el = this.shapeElement([...this.selectedIds][0])
    if (!el) return
    this.layoutHandles(readShapeGeometry(el))
  }

  restoreGestureOrigins(gesture) {
    if (!gesture?.targets) return
    for (const target of gesture.targets) {
      applyShapeGeometry(target.el, target.origin)
    }
  }

  commitTransform(_gesture) {
    this.paintHandles()
  }

  commitShapeClick(gesture) {
    const drag = Math.hypot(gesture.currentX - gesture.startX, gesture.currentY - gesture.startY)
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
    const drag = Math.hypot(gesture.currentX - gesture.startX, gesture.currentY - gesture.startY)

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

  nudgeFromKey(event) {
    if (!event.key.startsWith("Arrow")) return false
    if (!this.focusOnCanvas(event)) return false
    if (this.gesture) return true

    event.preventDefault()
    if (this.selectedIds.size === 0) return true

    const step = event.shiftKey ? 10 : 1
    let dx = 0
    let dy = 0
    if (event.key === "ArrowLeft") dx = -step
    if (event.key === "ArrowRight") dx = step
    if (event.key === "ArrowUp") dy = -step
    if (event.key === "ArrowDown") dy = step

    for (const id of this.selectedIds) {
      const el = this.shapeElement(id)
      if (!el) continue
      applyShapeGeometry(el, translateGeometry(readShapeGeometry(el), dx, dy))
    }
    this.syncHandlesAfterTransform()
    this.commitTransform({ kind: "nudge" })
    return true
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

  snapshotSelection() {
    const targets = []
    for (const id of this.selectedIds) {
      const el = this.shapeElement(id)
      if (!el) continue
      targets.push({ el, origin: readShapeGeometry(el) })
    }
    return targets
  }

  paint() {
    for (const el of this.sceneTarget.querySelectorAll('[data-testid="shape"]')) {
      const selected = this.selectedIds.has(el.dataset.shapeId)
      el.setAttribute("data-selected", selected ? "true" : "false")
    }
    this.paintHandles()
  }

  paintHandles() {
    if (!this.hasHandlesTarget) return

    if (this.selectedIds.size !== 1) {
      this.hideHandles()
      return
    }

    const el = this.shapeElement([...this.selectedIds][0])
    if (!el) {
      this.hideHandles()
      return
    }

    this.layoutHandles(readShapeGeometry(el))
  }

  layoutHandles(bounds) {
    if (!this.hasHandlesTarget) return

    const size = handleSize(this.camera().zoom)
    this.handleBounds = bounds
    this.handlesTarget.removeAttribute("hidden")
    this.handlesTarget.style.display = ""

    for (const handleEl of this.handleTargets) {
      const handle = handleEl.dataset.handle
      if (!HANDLES.includes(handle)) continue
      const pos = handlePosition(bounds, handle, size)
      handleEl.setAttribute("x", pos.x)
      handleEl.setAttribute("y", pos.y)
      handleEl.setAttribute("width", size)
      handleEl.setAttribute("height", size)
      handleEl.removeAttribute("hidden")
    }
  }

  hideHandles() {
    this.handleBounds = null
    if (!this.hasHandlesTarget) return
    this.handlesTarget.setAttribute("hidden", "")
    this.handlesTarget.style.display = "none"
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
    this.cancelRaf()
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

  handleFromEvent(event) {
    const path = typeof event.composedPath === "function" ? event.composedPath() : []
    for (const node of path) {
      if (node instanceof Element && node.matches?.('[data-testid="resize-handle"]')) return node
    }
    const target = event.target
    if (!(target instanceof Element)) return null
    return target.closest('[data-testid="resize-handle"]')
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

  shapeElement(shapeId) {
    return this.sceneTarget.querySelector(`[data-testid="shape"][data-shape-id="${CSS.escape(shapeId)}"]`)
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
