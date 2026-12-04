import { Controller } from "@hotwired/stimulus"

const SLOP = 5

export default class extends Controller {
  static targets = [ "frame", "banner" ]
  static values = { url: String }

  connect() {
    this.serverHTML = this.frameTarget.innerHTML
    this.queue = []
    this.sending = false
    this.drag = null
    this.blockClick = false
  }

  disconnect() {
    this.abortDrag()
  }

  start(event) {
    if (event.button !== 0 || this.drag) return

    const card = event.target.closest?.("[data-testid=card]")
    if (!card || !this.element.contains(card)) return

    const column = card.closest("[data-testid=column]")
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
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < SLOP) return
      this.lift(drag, event)
    }

    event.preventDefault()
    this.track(drag, event)
  }

  finish(event) {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return

    this.drag = null
    this.commit(drag)
    this.pump()
  }

  cancel(event) {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    this.abortDrag()
  }

  keydown(event) {
    if (event.key !== "Escape") return
    if (this.drag) {
      this.abortDrag()
      return
    }
    if (document.querySelector("dialog[open]")) return
    this.bannerTarget.hidden = true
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
    this.placePlaceholder(drag, card.closest("[data-testid=column]"), drag.originIndex)
  }

  track(drag, event) {
    drag.card.style.left = `${event.clientX - drag.dx}px`
    drag.card.style.top = `${event.clientY - drag.dy}px`

    const column = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-testid=column]")
    if (!column || !this.element.contains(column)) return
    this.placePlaceholder(drag, column, this.packedIndex(column, event.clientY, drag))
  }

  commit(drag) {
    this.release(drag)
    this.element.classList.remove("is-dragging")
    if (!drag.moved) return

    this.armClickSuppression(drag.card)
    const placeholder = drag.placeholder
    const list = placeholder.parentElement
    const column = list.closest("[data-testid=column]")
    const index = indexOfPlaceholder(list, placeholder, drag.card)
    const columnId = column.dataset.columnId
    moveNodeBefore(list, drag.card, placeholder)
    placeholder.remove()
    clearLift(drag.card)

    if (columnId === drag.originColumnId && index === drag.originIndex) return

    this.queue.push({
      cardId: drag.card.dataset.cardId,
      columnId,
      index
    })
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

  pump() {
    if (this.sending || this.queue.length === 0) return
    this.sending = true
    this.sendHead()
  }

  async sendHead() {
    const move = this.queue[0]
    try {
      const html = await this.post(move)
      this.queue.shift()
      this.serverHTML = html
      this.bannerTarget.hidden = true
      if (this.queue.length === 0 && !this.drag) this.frameTarget.innerHTML = html
    } catch {
      this.queue = []
      this.abortDrag()
      this.frameTarget.innerHTML = this.serverHTML
      this.bannerTarget.hidden = false
    } finally {
      this.sending = false
      this.pump()
    }
  }

  async post(move) {
    const token = document.querySelector("meta[name='csrf-token']")?.content
    const response = await fetch(this.urlValue, {
      method: "POST",
      headers: {
        Accept: "text/html",
        "Content-Type": "application/x-www-form-urlencoded",
        "X-CSRF-Token": token ?? ""
      },
      body: new URLSearchParams({
        card_id: move.cardId,
        column_id: move.columnId,
        index: String(move.index)
      }),
      credentials: "same-origin"
    })
    if (!response.ok) throw new Error(String(response.status))
    return response.text()
  }

  release(drag) {
    if (drag.card.hasPointerCapture?.(drag.pointerId)) drag.card.releasePointerCapture(drag.pointerId)
  }

  armClickSuppression(card) {
    this.blockClick = true
    card.addEventListener("click", (event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }, { capture: true, once: true })
  }
}

function cardIndex(card) {
  return listedCards(card.parentElement).indexOf(card)
}

function listedCards(list, except) {
  return [ ...list.querySelectorAll("[data-testid=card]") ].filter((card) => card !== except)
}

function indexOfPlaceholder(list, placeholder, lifted) {
  let index = 0
  for (const child of list.children) {
    if (child === placeholder) return index
    if (child !== lifted && child.dataset.testid === "card") index += 1
  }
  return index
}

function moveNodeBefore(parent, node, reference) {
  if (typeof parent.moveBefore === "function") parent.moveBefore(node, reference)
  else reference.before(node)
}

function clearLift(card) {
  card.classList.remove("is-lifted")
  card.style.width = ""
  card.style.height = ""
  card.style.left = ""
  card.style.top = ""
}
