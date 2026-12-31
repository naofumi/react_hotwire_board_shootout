import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["list", "row", "rowTemplate"]
  static outlets = ["canvas--selection"]

  rowsById = new Map()

  connect() {
    this.indexRows()
    if (this.hasCanvasSelectionOutlet) {
      this.syncSelection(this.canvasSelectionOutlet.selectedIds || new Set())
    }
  }

  rowClick(event) {
    const row = event.currentTarget
    const shapeId = row.dataset.shapeId
    if (!shapeId || !this.hasCanvasSelectionOutlet) return
    this.canvasSelectionOutlet.selectFromLayer(shapeId, event.shiftKey)
  }

  syncSelection(selectedIds) {
    const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds)
    for (const [id, row] of this.rowsById) {
      row.setAttribute("data-selected", selected.has(id) ? "true" : "false")
    }
  }

  prependForShape(shapeEl) {
    if (!this.hasListTarget || !this.hasRowTemplateTarget) return
    const row = this.cloneRow(shapeEl)
    this.listTarget.insertBefore(row, this.listTarget.firstChild)
    this.rowsById.set(shapeEl.dataset.shapeId, row)
  }

  remove(shapeId) {
    const row = this.rowsById.get(shapeId)
    if (!row) return
    row.remove()
    this.rowsById.delete(shapeId)
  }

  reorder(orderedShapeIdsTopFirst) {
    if (!this.hasListTarget) return
    for (const id of orderedShapeIdsTopFirst) {
      const row = this.rowsById.get(id)
      if (row) this.listTarget.appendChild(row)
    }
  }

  cloneRow(shapeEl) {
    const template = this.rowTemplateTarget
    const node = template.content.firstElementChild.cloneNode(true)
    node.dataset.shapeId = shapeEl.dataset.shapeId
    node.dataset.selected = "false"
    const type = node.querySelector(".canvas-layer-row__type")
    const label = node.querySelector(".canvas-layer-row__label")
    if (type) type.textContent = shapeEl.dataset.shapeType
    if (label) {
      label.textContent =
        shapeEl.dataset.shapeType === "text"
          ? shapeEl.dataset.text || shapeEl.textContent || `#${shapeEl.dataset.shapeId}`
          : `#${shapeEl.dataset.shapeId}`
    }
    return node
  }

  indexRows() {
    this.rowsById = new Map()
    if (!this.hasRowTarget) return
    for (const row of this.rowTargets) {
      this.rowsById.set(row.dataset.shapeId, row)
    }
  }
}
