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
    "layersPanel",
    "layersList",
    "layerRow",
    "propertiesPanel",
    "propX",
    "propY",
    "propWidth",
    "propHeight",
    "propText",
    "tool"
  ]

  static values = { tool: { type: String, default: "select" } }

  connect() {
    this.selectedIds = new Set()
    this.gesture = null
    this.raf = null
    this.handleBounds = null
    this.propDraft = null
    this.nextShapeId = null
    this.layerRowMap = new Map()

    this.onKeyDown = (event) => this.keyDown(event)
    this.onCamera = () => this.paintHandles()
    window.addEventListener("keydown", this.onKeyDown)
    this.element.addEventListener("canvas:camera", this.onCamera)
    this.hideSelectionBox()
    this.indexLayerRows()
    this.syncToolButtons()
    this.paint()
  }

  disconnect() {
    window.removeEventListener("keydown", this.onKeyDown)
    this.element.removeEventListener("canvas:camera", this.onCamera)
    this.cancelRaf()
    this.endGesture()
  }

  selectTool(event) {
    const button = event.currentTarget
    const tool = button.dataset.tool
    if (!tool) return
    this.setTool(tool)
  }

  setTool(tool) {
    this.toolValue = tool
    this.syncToolButtons()
  }

  syncToolButtons() {
    if (!this.hasToolTarget) return
    for (const button of this.toolTargets) {
      button.classList.toggle("is-active", button.dataset.tool === this.toolValue)
    }
  }

  pointerDown(event) {
    if (event.button !== 0) return
    if (this.cameraPanning()) return

    const handle = this.handleFromEvent(event)
    const point = { x: event.clientX, y: event.clientY }

    if (this.toolValue === "text") {
      if (handle) return
      event.preventDefault()
      this.createTextAt(point)
      return
    }

    if (this.toolValue === "rectangle" || this.toolValue === "ellipse") {
      if (handle) return
      this.beginCreate(this.toolValue, event.pointerId, point)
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

    if (gesture.kind === "resize") {
      if (gesture.moved) this.commitTransform(gesture)
    }
  }

  keyDown(event) {
    if (this.propDraft && this.isPropField(event.target)) return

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

    if (this.selectedIds.size === 0) return
    event.preventDefault()
    this.selectedIds = new Set()
    this.paint()
  }

  handleShortcut(event) {
    if (!this.focusOnCanvas(event)) return false
    if (this.gesture) return false

    const meta = event.metaKey || event.ctrlKey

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
    const el = this.buildShapeElement({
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
    const doc = this.screenToDoc(point.x, point.y)
    const el = this.buildShapeElement({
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
    this.commitDocumentChange("create")
    // Viewport click steals focus after pointerdown; focus prop-text after the click settles.
    setTimeout(() => this.focusPropText(), 0)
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
    const x = Math.round(Math.min(a.x, b.x))
    const y = Math.round(Math.min(a.y, b.y))
    const width = Math.max(MIN_SIZE, Math.round(Math.abs(b.x - a.x)))
    const height = Math.max(MIN_SIZE, Math.round(Math.abs(b.y - a.y)))
    applyShapeGeometry(gesture.el, { type: gesture.type, x, y, width, height })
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
    this.commitDocumentChange("create")
  }

  commitTransform(_gesture) {
    this.roundSelectionGeometry()
    this.paintHandles()
    this.syncPropertiesFromSelection()
    this.commitDocumentChange("transform")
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
    this.syncPropertiesFromSelection()
    this.commitDocumentChange("nudge")
    return true
  }

  layerClick(event) {
    const row = event.currentTarget
    const shapeId = row.dataset.shapeId
    if (!shapeId) return

    if (event.shiftKey) {
      if (this.selectedIds.has(shapeId)) this.selectedIds.delete(shapeId)
      else this.selectedIds.add(shapeId)
    } else {
      this.selectedIds = new Set([shapeId])
    }
    this.paint()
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

    const originals = this.orderedShapeElements().filter((el) => this.selectedIds.has(el.dataset.shapeId))
    if (originals.length === 0) return

    const copies = []
    for (const source of originals) {
      const geometry = readShapeGeometry(source)
      const copy = this.buildShapeElement({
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
    this.commitDocumentChange("duplicate")
  }

  deleteSelection() {
    if (this.selectedIds.size === 0) return

    for (const id of [...this.selectedIds]) {
      const el = this.shapeElement(id)
      if (el) this.removeShapeElement(el)
    }
    this.selectedIds = new Set()
    this.paint()
    this.commitDocumentChange("delete")
  }

  propFocus(event) {
    const input = event.currentTarget
    this.propDraft = {
      name: input.dataset.prop,
      value: input.value
    }
  }

  propKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault()
      this.commitProp(event.currentTarget)
      return
    }
    if (event.key === "Escape") {
      event.preventDefault()
      this.cancelProp(event.currentTarget)
    }
  }

  commitProp(input) {
    const name = input.dataset.prop
    if (!name) return

    const raw = input.value
    const before = this.propDraft?.name === name ? this.propDraft.value : null
    this.propDraft = null

    if (name === "text") {
      const next = raw
      let changed = false
      for (const id of this.selectedIds) {
        const el = this.shapeElement(id)
        if (!el || el.dataset.shapeType !== "text") continue
        if ((el.dataset.text || el.textContent || "") === next) continue
        el.dataset.text = next
        el.textContent = next
        changed = true
      }
      this.syncPropertiesFromSelection()
      this.paintHandles()
      if (changed) this.commitDocumentChange("property")
      this.viewportTarget.focus()
      return
    }

    if (raw.trim() === "") {
      this.syncPropertiesFromSelection()
      this.viewportTarget.focus()
      return
    }

    const value = Number(raw)
    if (!Number.isFinite(value) || !Number.isInteger(value)) {
      this.syncPropertiesFromSelection()
      this.viewportTarget.focus()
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

    this.syncPropertiesFromSelection()
    this.paintHandles()
    if (changed && raw !== before) this.commitDocumentChange("property")
    this.viewportTarget.focus()
  }

  cancelProp(input) {
    if (this.propDraft && this.propDraft.name === input.dataset.prop) {
      input.value = this.propDraft.value
    } else {
      this.syncPropertiesFromSelection()
    }
    this.propDraft = null
    this.viewportTarget.focus()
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

    if (this.hasLayersListTarget) {
      for (let i = ordered.length - 1; i >= 0; i -= 1) {
        const row = this.layerRowMap.get(ordered[i].dataset.shapeId)
        if (row) this.layersListTarget.appendChild(row)
      }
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

  buildShapeElement({ id, type, x, y, width, height, text }) {
    const ns = "http://www.w3.org/2000/svg"
    let el
    if (type === "rectangle") el = document.createElementNS(ns, "rect")
    else if (type === "ellipse") el = document.createElementNS(ns, "ellipse")
    else el = document.createElementNS(ns, "text")

    el.dataset.testid = "shape"
    el.setAttribute("data-testid", "shape")
    el.dataset.shapeId = String(id)
    el.dataset.shapeType = type
    el.dataset.selected = "false"
    el.dataset.zIndex = "0"

    if (type === "text") {
      el.setAttribute("dominant-baseline", "text-before-edge")
      el.dataset.text = text ?? DEFAULT_TEXT
      el.textContent = text ?? DEFAULT_TEXT
      applyShapeGeometry(el, { type, x, y, width: 0, height: 0 })
    } else {
      applyShapeGeometry(el, { type, x, y, width, height })
    }
    return el
  }

  insertShapeElement(el) {
    const ordered = this.orderedShapeElements()
    const z = ordered.length
    el.dataset.zIndex = String(z)

    const handles = this.hasHandlesTarget ? this.handlesTarget : null
    const box = this.hasSelectionBoxTarget ? this.selectionBoxTarget : null
    this.sceneTarget.insertBefore(el, handles || box || null)

    if (this.hasLayersListTarget) {
      const row = this.buildLayerRow(el)
      this.layersListTarget.insertBefore(row, this.layersListTarget.firstChild)
      this.layerRowMap.set(el.dataset.shapeId, row)
    }
  }

  removeShapeElement(el) {
    const id = el.dataset.shapeId
    el.remove()
    const row = this.layerRowMap.get(id)
    if (row) {
      row.remove()
      this.layerRowMap.delete(id)
    }
  }

  buildLayerRow(shapeEl) {
    const row = document.createElement("div")
    row.className = "canvas-layer-row"
    row.dataset.testid = "layer-row"
    row.setAttribute("data-testid", "layer-row")
    row.dataset.canvasSelectionTarget = "layerRow"
    row.setAttribute("data-canvas--selection-target", "layerRow")
    row.dataset.shapeId = shapeEl.dataset.shapeId
    row.dataset.selected = "false"
    row.dataset.action = "click->canvas--selection#layerClick"
    row.setAttribute("data-action", "click->canvas--selection#layerClick")

    const type = document.createElement("span")
    type.className = "canvas-layer-row__type"
    type.textContent = shapeEl.dataset.shapeType

    const label = document.createElement("span")
    label.className = "canvas-layer-row__label"
    label.textContent =
      shapeEl.dataset.shapeType === "text"
        ? shapeEl.dataset.text || shapeEl.textContent || `#${shapeEl.dataset.shapeId}`
        : `#${shapeEl.dataset.shapeId}`

    row.append(type, label)
    return row
  }

  indexLayerRows() {
    this.layerRowMap = new Map()
    if (!this.hasLayerRowTarget) return
    for (const row of this.layerRowTargets) {
      this.layerRowMap.set(row.dataset.shapeId, row)
    }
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
      const selected = this.selectedIds.has(el.dataset.shapeId)
      el.setAttribute("data-selected", selected ? "true" : "false")
    }
    this.syncLayerSelection()
    this.syncPropertiesFromSelection()
    this.paintHandles()
  }

  syncLayerSelection() {
    for (const [id, row] of this.layerRowMap) {
      row.setAttribute("data-selected", this.selectedIds.has(id) ? "true" : "false")
    }
  }

  syncPropertiesFromSelection() {
    if (!this.hasPropXTarget) return

    const selected = [...this.selectedIds]
      .map((id) => this.shapeElement(id))
      .filter(Boolean)

    if (selected.length === 0) {
      this.propXTarget.value = ""
      this.propYTarget.value = ""
      this.propWidthTarget.value = ""
      this.propHeightTarget.value = ""
      this.propTextTarget.value = ""
      return
    }

    const geometries = selected.map((el) => readShapeGeometry(el))
    this.propXTarget.value = commonValue(geometries.map((g) => g.x))
    this.propYTarget.value = commonValue(geometries.map((g) => g.y))
    this.propWidthTarget.value = commonValue(geometries.map((g) => g.width))
    this.propHeightTarget.value = commonValue(geometries.map((g) => g.height))

    const texts = selected
      .filter((el) => el.dataset.shapeType === "text")
      .map((el) => el.dataset.text || el.textContent || "")
    this.propTextTarget.value = texts.length === selected.length ? commonValue(texts) : ""
  }

  focusPropText() {
    if (!this.hasPropTextTarget) return
    this.propTextTarget.focus()
    this.propTextTarget.select()
    this.propDraft = { name: "text", value: this.propTextTarget.value }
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

  // Hook for step 13: one save + one undo entry per completed document change.
  commitDocumentChange(_kind) {}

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

  isPropField(target) {
    return target instanceof Element && target.closest("[data-testid^='prop-']")
  }

  focusOnCanvas(event) {
    const target = event.target
    if (!(target instanceof Element)) return true
    // Hotkeys are live anywhere on the page except editable fields (props panel).
    return !target.closest("input, textarea, select, [contenteditable='true']")
  }
}

function commonValue(values) {
  if (values.length === 0) return ""
  const first = values[0]
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] !== first) return ""
  }
  return String(first)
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
