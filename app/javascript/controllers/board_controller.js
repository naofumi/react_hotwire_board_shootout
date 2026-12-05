import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["board", "banner"]
  static values = { moveUrl: String }

  connect() {
    this.pending = []
    this.nextId = 1
    this.selected = new Set()
    this.errorId = null
    this.controllers = new Map()
    this.tail = Promise.resolve()
    this.connected = true
    this.drag = null
    this.blockClick = false
    this.focus = this.initialFocus()
    this.committedHtml = this.boardTarget.innerHTML

    this.onKeyDown = (event) => this.keyDown(event)
    this.onClick = (event) => this.click(event)
    this.onFocusIn = (event) => this.focusIn(event)
    this.onDetailClosed = (event) => this.detailClosed(event)

    document.addEventListener("keydown", this.onKeyDown)
    document.addEventListener("board:detail-closed", this.onDetailClosed)
    this.boardTarget.addEventListener("click", this.onClick)
    this.boardTarget.addEventListener("focusin", this.onFocusIn)
    this.paintAttributes()
    this.moveDomFocus()
  }

  disconnect() {
    this.connected = false
    this.abortDrag()
    document.removeEventListener("keydown", this.onKeyDown)
    document.removeEventListener("board:detail-closed", this.onDetailClosed)
    this.boardTarget.removeEventListener("click", this.onClick)
    this.boardTarget.removeEventListener("focusin", this.onFocusIn)
    for (const controller of this.controllers.values()) controller.abort()
  }

  keyDown(event) {
    if (event.key === "Escape" && this.drag) {
      event.preventDefault()
      this.abortDrag()
      return
    }
    if (this.detailOpen()) return
    if (event.altKey) return

    if (event.key === "Escape") {
      if (this.selected.size === 0 && this.errorId === null) return
      event.preventDefault()
      this.selected = new Set()
      this.errorId = null
      this.paintAttributes()
      return
    }

    if (event.key === "x" && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (this.focus?.kind !== "card") return
      event.preventDefault()
      this.toggleSelected(this.focus.id)
      this.paintAttributes()
      return
    }

    const direction = DIRECTIONS[event.key]
    if (!direction) return

    const columns = this.readColumns()
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (!this.focus) return
      const next = focusAfterArrow(columns, this.focus, direction)
      if (sameFocus(this.focus, next)) return
      event.preventDefault()
      this.focus = next
      this.paintAttributes()
      this.moveDomFocus()
      return
    }

    if (event.shiftKey || (!event.ctrlKey && !event.metaKey)) return

    event.preventDefault()
    const planned = planMove(columns, this.moverIds(columns), direction)
    if (!planned) return
    this.queueMove(planned)
  }

  click(event) {
    const card = event.target instanceof Element
      ? event.target.closest("[data-testid='card']")
      : null
    if (!card || !this.boardTarget.contains(card)) return

    const id = card.dataset.cardId
    this.focus = { kind: "card", id }

    if (event.metaKey || event.ctrlKey) {
      event.preventDefault()
      this.toggleSelected(id)
      this.paintAttributes()
      this.moveDomFocus()
      return
    }

    this.paintAttributes()
  }

  focusIn(event) {
    const card = event.target instanceof Element
      ? event.target.closest("[data-testid='card']")
      : null
    if (!card || !this.boardTarget.contains(card)) return
    if (this.focus?.kind === "card" && this.focus.id === card.dataset.cardId) return
    this.focus = { kind: "card", id: card.dataset.cardId }
    this.paintAttributes()
  }

  detailClosed(event) {
    const cardId = event.detail?.cardId
    if (!cardId) return
    this.focus = { kind: "card", id: String(cardId) }
    this.paintAttributes()
    this.moveDomFocus()
  }

  queueMove(planned) {
    const move = {
      id: this.nextId++,
      cardIds: planned.cardIds.slice(),
      columnId: planned.columnId,
      index: planned.index,
      acceptedHtml: null
    }
    const controller = new AbortController()
    this.controllers.set(move.id, controller)
    this.pending.push(move)
    this.render()

    const request = this.postMove(move, controller.signal)
    this.tail = this.tail.then(() => this.finish(move.id, request))
  }

  postMove(move, signal) {
    const body = new FormData()
    for (const id of move.cardIds) body.append("card_ids[]", id)
    body.append("column_id", move.columnId)
    body.append("index", String(move.index))
    const token = document.querySelector("meta[name='csrf-token']")?.getAttribute("content")
    return fetch(this.moveUrlValue, {
      method: "POST",
      body,
      signal,
      headers: {
        Accept: "text/html",
        ...(token ? { "X-CSRF-Token": token } : {})
      }
    })
  }

  async finish(id, request) {
    let response
    try {
      response = await request
    } catch (error) {
      if (error?.name === "AbortError" || !this.connected) return
      if (!this.pending.some((move) => move.id === id)) return
      this.fail(id)
      return
    }
    if (!this.connected || !this.pending.some((move) => move.id === id)) return
    if (!response.ok) {
      this.fail(id)
      return
    }

    const html = await response.text()
    if (!this.connected || !this.pending.some((move) => move.id === id)) return
    this.accept(id, html)
  }

  accept(id, html) {
    const move = this.pending.find((item) => item.id === id)
    if (!move) return
    move.acceptedHtml = html
    this.controllers.delete(id)
    this.commitAcceptedPrefix()
  }

  fail(id) {
    const index = this.pending.findIndex((move) => move.id === id)
    if (index < 0) return
    this.pending = this.pending.slice(0, index)
    this.errorId = id
    for (const [pendingId, controller] of this.controllers) {
      if (pendingId > id) {
        controller.abort()
        this.controllers.delete(pendingId)
      }
    }
    this.controllers.delete(id)
    this.render()
  }

  commitAcceptedPrefix() {
    let committed = false
    while (this.pending[0]?.acceptedHtml != null) {
      const move = this.pending.shift()
      this.committedHtml = move.acceptedHtml
      if (this.errorId !== null && move.id > this.errorId) this.errorId = null
      this.controllers.delete(move.id)
      committed = true
    }
    if (committed) this.render()
  }

  render() {
    this.boardTarget.innerHTML = this.committedHtml
    for (const move of this.pending) this.applyDom(move)
    this.paintAttributes()
    this.moveDomFocus()
  }

  applyDom(move) {
    const cards = move.cardIds.map((id) => this.cardElement(id))
    if (cards.some((card) => !card)) return
    const list = this.cardList(move.columnId)
    if (!list) return

    const ids = new Set(move.cardIds)
    const staying = [...list.querySelectorAll("[data-testid='card']")].filter((card) => !ids.has(card.dataset.cardId))
    const at = Math.max(0, Math.min(move.index, staying.length))
    const before = staying[at] ?? null
    for (const card of cards) list.insertBefore(card, before)
  }

  paintAttributes() {
    for (const card of this.boardTarget.querySelectorAll("[data-testid='card']")) {
      const id = card.dataset.cardId
      card.dataset.focused = this.focus?.kind === "card" && this.focus.id === id ? "true" : "false"
      card.dataset.selected = this.selected.has(id) ? "true" : "false"
    }
    this.bannerTarget.hidden = this.errorId === null
  }

  moveDomFocus() {
    if (this.detailOpen()) return
    if (this.focus?.kind === "card") {
      this.cardElement(this.focus.id)?.focus({ preventScroll: true })
    } else if (this.focus?.kind === "column") {
      this.columnElement(this.focus.id)?.focus({ preventScroll: true })
    }
  }

  toggleSelected(id) {
    if (this.selected.has(id)) this.selected.delete(id)
    else this.selected.add(id)
  }

  moverIds(columns) {
    if (this.selected.size > 0) {
      const ids = []
      for (const column of columns) {
        for (const id of column.cardIds) {
          if (this.selected.has(id)) ids.push(id)
        }
      }
      return ids
    }
    if (this.focus?.kind === "card") return [this.focus.id]
    return []
  }

  readColumns() {
    return [...this.boardTarget.querySelectorAll("[data-testid='column']")].map((column) => ({
      id: column.dataset.columnId,
      cardIds: [...column.querySelectorAll("[data-testid='card']")].map((card) => card.dataset.cardId)
    }))
  }

  initialFocus() {
    const card = this.boardTarget.querySelector("[data-testid='card'][data-focused='true']")
    if (!card) return null
    return { kind: "card", id: card.dataset.cardId }
  }

  detailOpen() {
    const dialog = document.querySelector("[data-testid='card-detail']")
    return dialog instanceof HTMLDialogElement && dialog.open
  }

  cardElement(id) {
    return this.boardTarget.querySelector(`[data-testid="card"][data-card-id="${CSS.escape(id)}"]`)
  }

  columnElement(id) {
    return this.boardTarget.querySelector(`[data-testid="column"][data-column-id="${CSS.escape(id)}"]`)
  }

  cardList(columnId) {
    return this.columnElement(columnId)?.querySelector(".cards") ?? null
  }
  start(event) {
    if (event.button !== 0 || this.drag) return
    const card = event.target.closest?.("[data-testid='card']")
    if (!card || !this.element.contains(card)) return
    const column = card.closest("[data-testid='column']")
    this.drag = {
      pointerId: event.pointerId,
      card,
      startX: event.clientX,
      startY: event.clientY,
      originColumnId: column.dataset.columnId,
      originIndex: cardIndex(card),
      placeholder: null,
      moved: false,
      dx: 0,
      dy: 0
    }
    card.setPointerCapture(event.pointerId)
  }

  move(event) {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_SLOP) return
      this.lift(drag, event)
    }
    event.preventDefault()
    this.track(drag, event)
  }

  drop(event) {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    this.drag = null
    this.release(drag)
    this.element.classList.remove("is-dragging")
    if (!drag.moved) return

    this.blockClick = true
    const placeholder = drag.placeholder
    const list = placeholder.parentElement
    const column = list.closest("[data-testid='column']")
    const index = indexOfPlaceholder(list, placeholder, drag.card)
    const columnId = column.dataset.columnId
    placeholder.remove()
    clearLift(drag.card)

    if (columnId === drag.originColumnId && index === drag.originIndex) return
    this.queueMove({
      cardIds: [drag.card.dataset.cardId],
      columnId,
      index
    })
  }

  cancel(event) {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    this.abortDrag()
  }

  suppressClick(event) {
    if (!this.blockClick) return
    this.blockClick = false
    event.preventDefault()
    event.stopPropagation()
  }

  lift(drag, event) {
    const card = drag.card
    const rect = card.getBoundingClientRect()
    drag.moved = true
    drag.dx = event.clientX - rect.left
    drag.dy = event.clientY - rect.top
    card.classList.add("is-lifted")
    card.style.width = `${rect.width}px`
    card.style.height = `${rect.height}px`
    card.style.left = `${rect.left}px`
    card.style.top = `${rect.top}px`
    this.element.classList.add("is-dragging")

    const placeholder = document.createElement("div")
    placeholder.className = "card-placeholder"
    placeholder.setAttribute("aria-hidden", "true")
    placeholder.style.height = `${rect.height}px`
    drag.placeholder = placeholder
    this.placePlaceholder(drag, card.closest("[data-testid='column']"), drag.originIndex)
  }

  track(drag, event) {
    drag.card.style.left = `${event.clientX - drag.dx}px`
    drag.card.style.top = `${event.clientY - drag.dy}px`
    const column = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-testid='column']")
    if (!column || !this.element.contains(column)) return
    this.placePlaceholder(drag, column, this.packedIndex(column, event.clientY, drag))
  }

  abortDrag() {
    const drag = this.drag
    if (!drag) return
    this.drag = null
    this.release(drag)
    drag.placeholder?.remove()
    clearLift(drag.card)
    this.element.classList.remove("is-dragging")
  }

  placePlaceholder(drag, column, index) {
    const list = column.querySelector(".cards")
    const cards = listedCards(list, drag.card)
    const reference = cards[index] ?? null
    if (reference) reference.before(drag.placeholder)
    else list.append(drag.placeholder)
  }

  packedIndex(column, pointerY, drag) {
    const placeholder = drag.placeholder
    placeholder.hidden = true
    const cards = listedCards(column.querySelector(".cards"), drag.card)
    let index = cards.length
    for (let i = 0; i < cards.length; i += 1) {
      const rect = cards[i].getBoundingClientRect()
      if (pointerY < rect.top + rect.height / 2) {
        index = i
        break
      }
    }
    placeholder.hidden = false
    return index
  }

  release(drag) {
    if (drag.card.hasPointerCapture?.(drag.pointerId)) drag.card.releasePointerCapture(drag.pointerId)
  }
}

const DIRECTIONS = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right"
}

function focusAfterArrow(columns, focus, direction) {
  const place = placeOfFocus(columns, focus)
  if (!place) return focus

  if (direction === "up" || direction === "down") {
    if (focus.kind === "column") return focus
    const cardIds = columns[place.columnIndex].cardIds
    const nextIndex = place.index + (direction === "down" ? 1 : -1)
    if (nextIndex < 0 || nextIndex >= cardIds.length) return focus
    return { kind: "card", id: cardIds[nextIndex] }
  }

  const nextColumnIndex = place.columnIndex + (direction === "right" ? 1 : -1)
  if (nextColumnIndex < 0 || nextColumnIndex >= columns.length) return focus
  const destination = columns[nextColumnIndex]
  if (destination.cardIds.length === 0) {
    return { kind: "column", id: destination.id, index: place.index }
  }
  const cardIndex = Math.min(place.index, destination.cardIds.length - 1)
  return { kind: "card", id: destination.cardIds[cardIndex] }
}

function planMove(columns, cardIds, direction) {
  if (cardIds.length === 0) return null
  const anchor = placeOf(columns, cardIds[0])
  if (!anchor) return null
  for (const id of cardIds.slice(1)) {
    if (!placeOf(columns, id)) return null
  }

  if (direction === "left" || direction === "right") {
    const destinationIndex = anchor.columnIndex + (direction === "right" ? 1 : -1)
    if (destinationIndex < 0 || destinationIndex >= columns.length) return null
    return { cardIds, columnId: columns[destinationIndex].id, index: anchor.index }
  }

  if (cardIds.some((id) => placeOf(columns, id).columnIndex !== anchor.columnIndex)) return null
  const column = columns[anchor.columnIndex]
  const index = verticalIndex(column, cardIds, direction)
  if (index === null) return null
  const planned = { cardIds, columnId: column.id, index }
  if (sameOrder(columns, applyPlan(columns, planned))) return null
  return planned
}

function verticalIndex(column, cardIds, direction) {
  const movers = new Set(cardIds)
  const indexes = column.cardIds.flatMap((id, index) => (movers.has(id) ? [index] : []))
  const first = indexes[0]
  const last = indexes[indexes.length - 1]
  if (first === undefined || last === undefined) return null
  if (direction === "up") {
    const stayingBefore = column.cardIds.slice(0, first).filter((id) => !movers.has(id)).length
    const index = stayingBefore - 1
    return index < 0 ? null : index
  }
  const stayingBeforeLast = column.cardIds.slice(0, last).filter((id) => !movers.has(id)).length
  return stayingBeforeLast + 1
}

function applyPlan(columns, move) {
  const moverSet = new Set(move.cardIds)
  return columns.map((column) => {
    const remaining = column.cardIds.filter((id) => !moverSet.has(id))
    if (column.id !== move.columnId) return { id: column.id, cardIds: remaining }
    const insertAt = Math.max(0, Math.min(move.index, remaining.length))
    return {
      id: column.id,
      cardIds: [...remaining.slice(0, insertAt), ...move.cardIds, ...remaining.slice(insertAt)]
    }
  })
}

function sameOrder(left, right) {
  return left.every((column, columnIndex) => {
    const other = right[columnIndex]
    return other && column.cardIds.length === other.cardIds.length &&
      column.cardIds.every((id, cardIndex) => id === other.cardIds[cardIndex])
  })
}

function placeOfFocus(columns, focus) {
  if (focus.kind === "card") return placeOf(columns, focus.id)
  const columnIndex = columns.findIndex((column) => column.id === focus.id)
  if (columnIndex < 0) return null
  return { columnIndex, index: focus.index }
}

function placeOf(columns, cardId) {
  for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
    const index = columns[columnIndex].cardIds.indexOf(cardId)
    if (index >= 0) return { columnIndex, index }
  }
  return null
}
const DRAG_SLOP = 5

function cardIndex(card) {
  return listedCards(card.parentElement).indexOf(card)
}

function listedCards(list, except) {
  return [...list.querySelectorAll("[data-testid='card']")].filter((card) => card !== except)
}

function indexOfPlaceholder(list, placeholder, lifted) {
  let index = 0
  for (const child of list.children) {
    if (child === placeholder) return index
    if (child !== lifted && child.dataset.testid === "card") index += 1
  }
  return index
}

function clearLift(card) {
  card.classList.remove("is-lifted")
  card.style.width = ""
  card.style.height = ""
  card.style.left = ""
  card.style.top = ""
}

function sameFocus(current, next) {
  if (current.kind !== next.kind) return false
  if (current.kind === "card") return current.id === next.id
  return current.id === next.id && current.index === next.index
}
