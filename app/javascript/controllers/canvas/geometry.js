const MIN_SIZE = 1
const HANDLE_SCREEN_PX = 8

export const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"]

export function readShapeGeometry(el) {
  const type = el.dataset.shapeType
  const x = Number(el.dataset.x)
  const y = Number(el.dataset.y)

  if (type === "text") {
    const box = el.getBBox()
    return {
      type,
      x,
      y,
      width: box.width,
      height: box.height
    }
  }

  return {
    type,
    x,
    y,
    width: Number(el.dataset.width),
    height: Number(el.dataset.height)
  }
}

export function applyShapeGeometry(el, geometry) {
  const { type, x, y, width, height } = geometry
  el.dataset.x = String(x)
  el.dataset.y = String(y)

  if (type === "rectangle") {
    el.dataset.width = String(width)
    el.dataset.height = String(height)
    el.setAttribute("x", x)
    el.setAttribute("y", y)
    el.setAttribute("width", width)
    el.setAttribute("height", height)
    return
  }

  if (type === "ellipse") {
    el.dataset.width = String(width)
    el.dataset.height = String(height)
    el.setAttribute("cx", x + width / 2)
    el.setAttribute("cy", y + height / 2)
    el.setAttribute("rx", width / 2)
    el.setAttribute("ry", height / 2)
    return
  }

  el.setAttribute("x", x)
  el.setAttribute("y", y)
}

export function translateGeometry(geometry, dx, dy) {
  return {
    ...geometry,
    x: geometry.x + dx,
    y: geometry.y + dy
  }
}

export function resizeBounds(origin, handle, docX, docY) {
  let x = origin.x
  let y = origin.y
  let width = origin.width
  let height = origin.height
  const right = origin.x + origin.width
  const bottom = origin.y + origin.height

  if (handle.includes("w")) {
    x = Math.min(docX, right - MIN_SIZE)
    width = right - x
  } else if (handle.includes("e")) {
    width = Math.max(MIN_SIZE, docX - origin.x)
  }

  if (handle.includes("n")) {
    y = Math.min(docY, bottom - MIN_SIZE)
    height = bottom - y
  } else if (handle.includes("s")) {
    height = Math.max(MIN_SIZE, docY - origin.y)
  }

  return { x, y, width, height }
}

export function geometryAfterResize(origin, handle, docX, docY) {
  const bounds = resizeBounds(origin, handle, docX, docY)

  if (origin.type === "text") {
    return {
      geometry: {
        type: "text",
        x: bounds.x,
        y: bounds.y,
        width: origin.width,
        height: origin.height
      },
      bounds
    }
  }

  return {
    geometry: {
      ...origin,
      ...bounds
    },
    bounds
  }
}

export function handleSize(zoom) {
  return HANDLE_SCREEN_PX / Math.max(zoom, 0.0001)
}

export function normalizeRect(x1, y1, x2, y2) {
  const x = Math.min(x1, x2)
  const y = Math.min(y1, y2)
  return {
    x,
    y,
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1)
  }
}

export function rectsIntersect(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

export function shapeBounds(el) {
  try {
    const box = el.getBBox()
    if (!Number.isFinite(box.width) || !Number.isFinite(box.height)) return null
    if (box.width <= 0 && box.height <= 0) return null
    return { x: box.x, y: box.y, width: box.width, height: box.height }
  } catch (_) {
    return null
  }
}

export function commonValue(values) {
  if (values.length === 0) return ""
  const first = values[0]
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] !== first) return ""
  }
  return String(first)
}

export function handlePosition(bounds, handle, size) {
  const midX = bounds.x + bounds.width / 2
  const midY = bounds.y + bounds.height / 2
  const right = bounds.x + bounds.width
  const bottom = bounds.y + bounds.height
  const half = size / 2

  switch (handle) {
    case "nw":
      return { x: bounds.x - half, y: bounds.y - half }
    case "n":
      return { x: midX - half, y: bounds.y - half }
    case "ne":
      return { x: right - half, y: bounds.y - half }
    case "e":
      return { x: right - half, y: midY - half }
    case "se":
      return { x: right - half, y: bottom - half }
    case "s":
      return { x: midX - half, y: bottom - half }
    case "sw":
      return { x: bounds.x - half, y: bottom - half }
    case "w":
      return { x: bounds.x - half, y: midY - half }
    default:
      return { x: midX - half, y: midY - half }
  }
}
