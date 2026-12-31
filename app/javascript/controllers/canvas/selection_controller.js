import { Controller } from "@hotwired/stimulus"
import {
  HANDLES,
  applyShapeGeometry,
  geometryAfterResize,
  handlePosition,
  handleSize,
  normalizeRect,
  readShapeGeometry,
  rectsIntersect,
  shapeBounds,
  translateGeometry
} from "controllers/canvas/geometry"
import { createDocumentSession } from "controllers/canvas/document_session"

const CLICK_THRESHOLD_PX = 4
const MOVE_THRESHOLD_PX = 4
const DUPLICATE_OFFSET = 10
const MIN_SIZE = 1
const DEFAULT_TEXT = "Text"

export default class extends Controller {
  static targets = [
    "viewport",
    "scene",
    "selectionBox",
    "handles",
    "handle",
    "rectangleShapeTemplate",
    "ellipseShapeTemplate",
    "textShapeTemplate",
    "banner"
  ]

  static outlets = ["canvas--tools", "canvas--layers", "canvas--properties"]
  static values = {
    saveUrl: String,
    saveSeq: { type: Number, default: 0 },
    saveEpoch: { type: Number, default: 0 }
  }

  connect() {
    this.selectedIds = new Set()
    this.gesture = null
    this.raf = null
    this.handleBounds = null
    this.nextShapeId = null
    this.connected = true
    this.saveControllers = new Map()
    this.saveTail = Promise.resolve()
    this.session = createDocumentSession({
      saveSeq: this.saveSeqValue,
      saveEpoch: this.saveEpochValue,
      shapes: this.captureShapes()
    })

    this.onKeyDown = (event) => this.keyDown(event)
    this.onCamera = () => this.paintHandles()
    window.addEventListener("keydown", this.onKeyDown)
    this.element.addEventListener("canvas:camera", this.onCamera)
    this.hideSelectionBox()
    this.paintBanner()
    this.paint()
  }

  canvasLayersOutletConnected() {
    this.canvasLayersOutlet.syncSelection(this.selectedIds)
  }

  canvasPropertiesOutletConnected() {
    this.syncProperties()
  }

  disconnect() {
    this.connected = false
    window.removeEventListener("keydown", this.onKeyDown)
    this.element.removeEventListener("canvas:camera", this.onCamera)
    this.cancelRaf()
    this.endGesture()
    for (const controller of this.saveControllers.values()) controller.abort()
    this.saveControllers.clear()
  }

  currentTool() {
    if (this.hasCanvasToolsOutlet) return this.canvasToolsOutlet.tool
    return "select"
  }

  setTool(tool) {
    if (this.hasCanvasToolsOutlet) this.canvasToolsOutlet.setTool(tool)
  }

  selectedElements() {
    return [...this.selectedIds].map((id) => this.shapeElement(id)).filter(Boolean)
  }

  focusViewport() {
    this.viewportTarget.focus()
  }

  selectFromLayer(shapeId, shift) {
    if (shift) {
      if (this.selectedIds.has(shapeId)) this.selectedIds.delete(shapeId)
      else this.selectedIds.add(shapeId)
    } else {
      this.selectedIds = new Set([shapeId])
    }
    this.paint()
  }

  pointerDown(event) {
    if (event.button !== 0) return
    if (this.cameraPanning()) return

    const handle = this.handleFromEvent(event)
    const point = { x: event.clientX, y: event.clientY }
    const tool = this.currentTool()

    if (tool === "text") {
      if (handle) return
      event.preventDefault()
      this.createTextAt(point)
      return
    }

    if (tool === "rectangle" || tool === "ellipse") {
      if (handle) return
      this.beginCreate(tool, event.pointerId, point)
      this.viewportTarget.setPointerCapture(event.pointerId)
      return
    }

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

    if (gesture.kind === "create") {
      this.commitCreate(gesture)
      return
    }
    if (gesture.kind === "marquee") {
      this.commitMarquee(gesture)
      return
    }
    if (gesture.kind === "shape" || gesture.kind === "move") {
      if (!gesture.moved) this.commitShapeClick(gesture)
      else this.commitTransform(gesture)
      return
    }
    if (gesture.kind === "resize" && gesture.moved) this.commitTransform(gesture)
  }

  keyDown(event) {
    if (this.isPropField(event.target)) return
    if (this.handleShortcut(event)) return
    if (this.nudgeFromKey(event)) return
    if (event.key !== "Escape") return
    if (!this.focusOnCanvas(event)) return

    if (this.gesture?.kind === "create") {
      event.preventDefault()
      this.cancelCreate(this.gesture)
      this.endGesture()
      this.paint()
      return
    }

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

    const hadError = this.session?.hasError()
    const hadSelection = this.selectedIds.size > 0
    if (!hadError && !hadSelection) return
    event.preventDefault()
    if (hadError) this.session.clearError()
    if (hadSelection) this.selectedIds = new Set()
    this.paintBanner()
    this.paint()
  }

  handleShortcut(event) {
    if (!this.focusOnCanvas(event)) return false
    if (this.gesture) return false

    const meta = event.metaKey || event.ctrlKey

    if (meta && event.key.toLowerCase() === "z") {
      event.preventDefault()
      if (event.shiftKey) this.redo()
      else this.undo()
      return true
    }
    if (meta && event.key.toLowerCase() === "y") {
      event.preventDefault()
      this.redo()
      return true
    }
    if (meta && event.key.toLowerCase() === "d") {
      event.preventDefault()
      this.duplicate()
      return true
    }
    if (meta && event.key === "]") {
      event.preventDefault()
      this.bringForward()
      return true
    }
    if (meta && event.key === "[") {
      event.preventDefault()
      this.sendBackward()
      return true
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      this.deleteSelection()
      return true
    }
    return false
  }

  beginCreate(type, pointerId, point) {
    const doc = this.screenToDoc(point.x, point.y)
    const start = { x: Math.round(doc.x), y: Math.round(doc.y) }
    const el = this.cloneShapeElement({
      id: this.allocateShapeId(),
      type,
      x: start.x,
      y: start.y,
      width: MIN_SIZE,
      height: MIN_SIZE
    })
    this.insertShapeElement(el)

    this.gesture = {
      kind: "create",
      pointerId,
      type,
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
      origin: start,
      el
    }
  }

  createTextAt(point) {
    const beforeSelection = [...this.selectedIds]
    const doc = this.screenToDoc(point.x, point.y)
    const el = this.cloneShapeElement({
      id: this.allocateShapeId(),
      type: "text",
      x: Math.round(doc.x),
      y: Math.round(doc.y),
      text: DEFAULT_TEXT
    })
    this.insertShapeElement(el)
    this.selectedIds = new Set([el.dataset.shapeId])
    this.setTool("select")
    this.paint()
    this.commitDocumentChange("create", { beforeSelection })
    setTimeout(() => {
      if (this.hasCanvasPropertiesOutlet) this.canvasPropertiesOutlet.focusText()
    }, 0)
  }

  beginShapePointer(shape, pointerId, point, shift) {
    const shapeId = shape.dataset.shapeId

    if (!shift && !this.selectedIds.has(shapeId)) {
      this.selectedIds = new Set([shapeId])
      this.paint()
    }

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
      targets: this.snapshotSelection()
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

    if (gesture.kind === "create") {
      this.applyCreate(gesture)
      return
    }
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

  applyCreate(gesture) {
    const a = this.screenToDoc(gesture.startX, gesture.startY)
    const b = this.screenToDoc(gesture.currentX, gesture.currentY)
    applyShapeGeometry(gesture.el, {
      type: gesture.type,
      x: Math.round(Math.min(a.x, b.x)),
      y: Math.round(Math.min(a.y, b.y)),
      width: Math.max(MIN_SIZE, Math.round(Math.abs(b.x - a.x))),
      height: Math.max(MIN_SIZE, Math.round(Math.abs(b.y - a.y)))
    })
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

  cancelCreate(gesture) {
    if (!gesture?.el) return
    this.removeShapeElement(gesture.el)
  }

  commitCreate(gesture) {
    const geometry = readShapeGeometry(gesture.el)
    if (geometry.width <= MIN_SIZE && geometry.height <= MIN_SIZE) {
      const dist = Math.hypot(gesture.currentX - gesture.startX, gesture.currentY - gesture.startY)
      if (dist < CLICK_THRESHOLD_PX) {
        this.removeShapeElement(gesture.el)
        this.setTool("select")
        this.paint()
        return
      }
    }

    const beforeSelection = [...this.selectedIds]
    applyShapeGeometry(gesture.el, {
      ...geometry,
      x: Math.round(geometry.x),
      y: Math.round(geometry.y),
      width: Math.max(MIN_SIZE, Math.round(geometry.width)),
      height: Math.max(MIN_SIZE, Math.round(geometry.height))
    })
    this.selectedIds = new Set([gesture.el.dataset.shapeId])
    this.setTool("select")
    this.paint()
    this.commitDocumentChange("create", { beforeSelection })
  }

  commitTransform(_gesture) {
    this.roundSelectionGeometry()
    this.paintHandles()
    this.syncProperties()
    this.commitDocumentChange("transform")
  }

  commitShapeClick(gesture) {
    const drag = Math.hypot(gesture.currentX - gesture.startX, gesture.currentY - gesture.startY)
    if (drag > CLICK_THRESHOLD_PX * 4) return

    if (gesture.shift) {
      if (this.selectedIds.has(gesture.shapeId)) this.selectedIds.delete(gesture.shapeId)
      else this.selectedIds.add(gesture.shapeId)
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
    this.syncProperties()
    this.commitDocumentChange("nudge")
    return true
  }

  bringForward() {
    if (this.selectedIds.size === 0) return
    if (!this.reorderSelection({ direction: "forward" })) return
    this.paint()
    this.commitDocumentChange("z-order")
  }

  sendBackward() {
    if (this.selectedIds.size === 0) return
    if (!this.reorderSelection({ direction: "backward" })) return
    this.paint()
    this.commitDocumentChange("z-order")
  }

  duplicate() {
    if (this.selectedIds.size === 0) return
    const beforeSelection = [...this.selectedIds]
    const originals = this.orderedShapeElements().filter((el) =>
      this.selectedIds.has(el.dataset.shapeId)
    )
    if (originals.length === 0) return

    const copies = []
    for (const source of originals) {
      const geometry = readShapeGeometry(source)
      const copy = this.cloneShapeElement({
        id: this.allocateShapeId(),
        type: geometry.type,
        x: Math.round(geometry.x + DUPLICATE_OFFSET),
        y: Math.round(geometry.y + DUPLICATE_OFFSET),
        width: geometry.type === "text" ? undefined : Math.round(geometry.width),
        height: geometry.type === "text" ? undefined : Math.round(geometry.height),
        text: geometry.type === "text" ? source.dataset.text || source.textContent : undefined
      })
      this.insertShapeElement(copy)
      copies.push(copy)
    }

    this.selectedIds = new Set(copies.map((el) => el.dataset.shapeId))
    this.paint()
    this.commitDocumentChange("duplicate", { beforeSelection })
  }

  deleteSelection() {
    if (this.selectedIds.size === 0) return
    const beforeSelection = [...this.selectedIds]
    for (const id of [...this.selectedIds]) {
      const el = this.shapeElement(id)
      if (el) this.removeShapeElement(el)
    }
    this.selectedIds = new Set()
    this.paint()
    this.commitDocumentChange("delete", { beforeSelection })
  }

  undo() {
    if (this.gesture) return
    const result = this.session.undo()
    if (!result) return
    this.applyShapes(result.shapes, result.selection)
    this.enqueueSave(result.save)
  }

  redo() {
    if (this.gesture) return
    const result = this.session.redo()
    if (!result) return
    this.applyShapes(result.shapes, result.selection)
    this.enqueueSave(result.save)
  }

  applyProperty(name, raw, before) {
    if (!name) return

    if (name === "text") {
      let changed = false
      for (const id of this.selectedIds) {
        const el = this.shapeElement(id)
        if (!el || el.dataset.shapeType !== "text") continue
        if ((el.dataset.text || el.textContent || "") === raw) continue
        el.dataset.text = raw
        el.textContent = raw
        changed = true
      }
      this.syncProperties()
      this.paintHandles()
      if (changed) this.commitDocumentChange("property")
      this.focusViewport()
      return
    }

    if (raw.trim() === "") {
      this.syncProperties()
      this.focusViewport()
      return
    }

    const value = Number(raw)
    if (!Number.isFinite(value) || !Number.isInteger(value)) {
      this.syncProperties()
      this.focusViewport()
      return
    }

    let changed = false
    for (const id of this.selectedIds) {
      const el = this.shapeElement(id)
      if (!el) continue
      const geometry = readShapeGeometry(el)
      if (name === "width" || name === "height") {
        if (geometry.type === "text") continue
        const next = { ...geometry, [name]: Math.max(MIN_SIZE, value) }
        if (geometry[name] === next[name]) continue
        applyShapeGeometry(el, next)
        changed = true
        continue
      }
      if (geometry[name] === value) continue
      applyShapeGeometry(el, { ...geometry, [name]: value })
      changed = true
    }

    this.syncProperties()
    this.paintHandles()
    if (changed && raw !== before) this.commitDocumentChange("property")
    this.focusViewport()
  }

  reorderSelection({ direction }) {
    const ordered = this.orderedShapeElements()
    if (ordered.length === 0) return false

    const indices = []
    for (let i = 0; i < ordered.length; i += 1) {
      if (this.selectedIds.has(ordered[i].dataset.shapeId)) indices.push(i)
    }
    if (indices.length === 0) return false

    const minIdx = indices[0]
    const maxIdx = indices[indices.length - 1]
    const next = ordered.slice()

    if (direction === "forward") {
      if (maxIdx >= next.length - 1) return false
      const neighbor = next.splice(maxIdx + 1, 1)[0]
      next.splice(minIdx, 0, neighbor)
    } else {
      if (minIdx <= 0) return false
      const neighbor = next.splice(minIdx - 1, 1)[0]
      next.splice(maxIdx, 0, neighbor)
    }

    this.applyZOrder(next)
    return true
  }

  applyZOrder(ordered) {
    const handles = this.hasHandlesTarget ? this.handlesTarget : null
    const box = this.hasSelectionBoxTarget ? this.selectionBoxTarget : null

    for (let i = 0; i < ordered.length; i += 1) {
      const el = ordered[i]
      el.dataset.zIndex = String(i)
      this.sceneTarget.insertBefore(el, handles || box || null)
    }

    if (this.hasCanvasLayersOutlet) {
      this.canvasLayersOutlet.reorder([...ordered].reverse().map((el) => el.dataset.shapeId))
    }
  }

  orderedShapeElements() {
    return [...this.sceneTarget.querySelectorAll('[data-testid="shape"]')].sort(
      (a, b) => Number(a.dataset.zIndex) - Number(b.dataset.zIndex)
    )
  }

  allocateShapeId() {
    if (this.nextShapeId == null) {
      let max = 0
      for (const el of this.sceneTarget.querySelectorAll('[data-testid="shape"]')) {
        const id = Number(el.dataset.shapeId)
        if (Number.isFinite(id) && id > max) max = id
      }
      this.nextShapeId = max + 1
    }
    const id = this.nextShapeId
    this.nextShapeId += 1
    return String(id)
  }

  cloneShapeElement({ id, type, x, y, width, height, text }) {
    const templateHost =
      type === "rectangle"
        ? this.rectangleShapeTemplateTarget
        : type === "ellipse"
          ? this.ellipseShapeTemplateTarget
          : this.textShapeTemplateTarget
    const source = templateHost.querySelector("[data-shape-type]")
    const el = source.cloneNode(true)
    el.setAttribute("data-testid", "shape")
    el.dataset.shapeId = String(id)
    el.dataset.selected = "false"
    el.dataset.zIndex = "0"

    if (type === "text") {
      el.dataset.text = text ?? DEFAULT_TEXT
      el.textContent = text ?? DEFAULT_TEXT
      applyShapeGeometry(el, { type, x, y, width: 0, height: 0 })
    } else {
      applyShapeGeometry(el, { type, x, y, width, height })
    }
    return el
  }

  insertShapeElement(el) {
    el.dataset.zIndex = String(this.orderedShapeElements().length)
    const handles = this.hasHandlesTarget ? this.handlesTarget : null
    const box = this.hasSelectionBoxTarget ? this.selectionBoxTarget : null
    this.sceneTarget.insertBefore(el, handles || box || null)
    if (this.hasCanvasLayersOutlet) this.canvasLayersOutlet.prependForShape(el)
  }

  removeShapeElement(el) {
    const id = el.dataset.shapeId
    el.remove()
    if (this.hasCanvasLayersOutlet) this.canvasLayersOutlet.remove(id)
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

  roundSelectionGeometry() {
    for (const id of this.selectedIds) {
      const el = this.shapeElement(id)
      if (!el) continue
      const geometry = readShapeGeometry(el)
      if (geometry.type === "text") {
        applyShapeGeometry(el, {
          ...geometry,
          x: Math.round(geometry.x),
          y: Math.round(geometry.y)
        })
      } else {
        applyShapeGeometry(el, {
          ...geometry,
          x: Math.round(geometry.x),
          y: Math.round(geometry.y),
          width: Math.max(MIN_SIZE, Math.round(geometry.width)),
          height: Math.max(MIN_SIZE, Math.round(geometry.height))
        })
      }
    }
  }

  paint() {
    for (const el of this.sceneTarget.querySelectorAll('[data-testid="shape"]')) {
      el.setAttribute(
        "data-selected",
        this.selectedIds.has(el.dataset.shapeId) ? "true" : "false"
      )
    }
    if (this.hasCanvasLayersOutlet) this.canvasLayersOutlet.syncSelection(this.selectedIds)
    this.syncProperties()
    this.paintHandles()
  }

  syncProperties() {
    if (this.hasCanvasPropertiesOutlet) {
      this.canvasPropertiesOutlet.sync(this.selectedElements())
    }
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
      handleEl.setAttribute("data-testid", "resize-handle")
      handleEl.removeAttribute("hidden")
    }
  }

  hideHandles() {
    this.handleBounds = null
    if (!this.hasHandlesTarget) return
    this.handlesTarget.setAttribute("hidden", "")
    this.handlesTarget.style.display = "none"
    for (const handleEl of this.handleTargets) {
      handleEl.removeAttribute("data-testid")
    }
  }

  showSelectionBox(x1, y1, x2, y2) {
    const a = this.screenToDoc(x1, y1)
    const b = this.screenToDoc(x2, y2)
    const rect = normalizeRect(a.x, a.y, b.x, b.y)
    const min = 1 / this.camera().zoom
    this.selectionBoxTarget.setAttribute("x", rect.x)
    this.selectionBoxTarget.setAttribute("y", rect.y)
    this.selectionBoxTarget.setAttribute("width", Math.max(rect.width, min))
    this.selectionBoxTarget.setAttribute("height", Math.max(rect.height, min))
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

  commitDocumentChange(_kind, { beforeSelection } = {}) {
    const save = this.session.commitChange({
      beforeShapes: this.session.currentShapes(),
      afterShapes: this.captureShapes(),
      beforeSelection: beforeSelection ?? [...this.selectedIds],
      afterSelection: [...this.selectedIds]
    })
    if (!save) return
    this.enqueueSave(save)
  }

  captureShapes() {
    return this.orderedShapeElements().map((el) => this.serializeShape(el))
  }

  serializeShape(el) {
    const type = el.dataset.shapeType
    const shape = {
      id: String(el.dataset.shapeId),
      type,
      x: Number(el.dataset.x),
      y: Number(el.dataset.y),
      z_index: Number(el.dataset.zIndex)
    }
    if (type === "text") {
      shape.text = el.dataset.text || el.textContent || ""
    } else {
      shape.width = Number(el.dataset.width)
      shape.height = Number(el.dataset.height)
    }
    return shape
  }

  applyShapes(shapes, selectionIds) {
    const desired = new Map(shapes.map((shape) => [String(shape.id), shape]))
    for (const el of [...this.orderedShapeElements()]) {
      if (!desired.has(el.dataset.shapeId)) this.removeShapeElement(el)
    }

    const ordered = [...shapes].sort(
      (a, b) => a.z_index - b.z_index || Number(a.id) - Number(b.id)
    )
    for (const shape of ordered) {
      let el = this.shapeElement(shape.id)
      if (!el) {
        el = this.cloneShapeElement({
          id: shape.id,
          type: shape.type,
          x: shape.x,
          y: shape.y,
          width: shape.width,
          height: shape.height,
          text: shape.text
        })
        this.insertShapeElement(el)
      } else if (shape.type === "text") {
        el.dataset.text = shape.text ?? ""
        el.textContent = shape.text ?? ""
        applyShapeGeometry(el, { type: "text", x: shape.x, y: shape.y, width: 0, height: 0 })
      } else {
        applyShapeGeometry(el, {
          type: shape.type,
          x: shape.x,
          y: shape.y,
          width: shape.width,
          height: shape.height
        })
      }
      el.dataset.zIndex = String(shape.z_index)
    }

    this.applyZOrder(ordered.map((shape) => this.shapeElement(shape.id)).filter(Boolean))
    this.selectedIds = new Set((selectionIds || []).map(String))
    this.nextShapeId = null
    this.paint()
  }

  enqueueSave(save) {
    const controller = new AbortController()
    this.saveControllers.set(save.id, controller)
    const request = this.postSave(save, controller.signal)
    this.saveTail = this.saveTail.then(() => this.finishSave(save.id, request))
  }

  postSave(save, signal) {
    const token = document.querySelector("meta[name='csrf-token']")?.getAttribute("content")
    const body = new FormData()
    body.append("seq", String(save.seq))
    body.append("epoch", String(save.epoch))
    for (const upsert of save.upserts) {
      for (const [key, value] of Object.entries(upsert)) {
        if (value == null) continue
        body.append(`upserts[][${key}]`, String(value))
      }
    }
    for (const id of save.deletes) body.append("deletes[]", String(id))

    return fetch(this.saveUrlValue, {
      method: "POST",
      signal,
      headers: {
        Accept: "text/html",
        ...(token ? { "X-CSRF-Token": token } : {})
      },
      body
    })
  }

  readSaveStatus(response) {
    const seqHeader = response.headers.get("X-Canvas-Save-Seq")
    const epochHeader = response.headers.get("X-Canvas-Save-Epoch")
    const saveSeq = seqHeader == null || seqHeader === "" ? undefined : Number(seqHeader)
    const saveEpoch = epochHeader == null || epochHeader === "" ? undefined : Number(epochHeader)
    return {
      error: response.headers.get("X-Canvas-Save-Error") || undefined,
      saveSeq: Number.isFinite(saveSeq) ? saveSeq : undefined,
      saveEpoch: Number.isFinite(saveEpoch) ? saveEpoch : undefined
    }
  }

  async finishSave(id, request) {
    let response
    try {
      response = await request
    } catch (error) {
      if (error?.name === "AbortError" || !this.connected) return
      if (!this.session.pendingSaves().some((save) => save.id === id)) return
      this.rollbackSave(id)
      return
    }
    if (!this.connected || !this.session.pendingSaves().some((save) => save.id === id)) return

    const status = this.readSaveStatus(response)
    if (!this.connected || !this.session.pendingSaves().some((save) => save.id === id)) return

    if (response.status === 409 && status.error === "predecessor_pending") {
      const save = this.session.pendingSaves().find((item) => item.id === id)
      if (!save) return
      const controller = new AbortController()
      this.saveControllers.set(id, controller)
      await this.finishSave(id, this.postSave(save, controller.signal))
      return
    }

    if (response.status === 409 && (status.error === "stale_epoch" || status.error === "seq_stale")) {
      this.saveControllers.delete(id)
      return
    }

    if (!response.ok) {
      this.rollbackSave(id, status)
      return
    }

    this.saveControllers.delete(id)
    const result = this.session.accept(id, {
      saveSeq: status.saveSeq,
      saveEpoch: status.saveEpoch
    })
    if (result.kind === "committed") this.paintBanner()
  }

  rollbackSave(id, status = {}) {
    const result = this.session.fail(id, {
      saveSeq: status.saveSeq,
      saveEpoch: status.saveEpoch,
      error: status.error
    })
    this.saveControllers.delete(id)
    if (result.kind !== "rollback") return
    for (const droppedId of result.droppedIds) {
      const controller = this.saveControllers.get(droppedId)
      if (controller) {
        controller.abort()
        this.saveControllers.delete(droppedId)
      }
    }
    this.applyShapes(result.shapes, [...this.selectedIds].filter((shapeId) =>
      result.shapes.some((shape) => String(shape.id) === String(shapeId))
    ))
    this.paintBanner()
  }

  paintBanner() {
    if (!this.hasBannerTarget) return
    this.bannerTarget.hidden = !this.session?.hasError()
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
    return this.sceneTarget.querySelector(
      `[data-testid="shape"][data-shape-id="${CSS.escape(shapeId)}"]`
    )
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

  isPropField(target) {
    return target instanceof Element && target.closest("[data-testid^='prop-']")
  }

  focusOnCanvas(event) {
    const target = event.target
    if (!(target instanceof Element)) return true
    return !target.closest("input, textarea, select, [contenteditable='true']")
  }
}
