const MAX_UNDO = 50

export function cloneShapes(shapes) {
  return shapes.map((shape) => ({ ...shape }))
}

export function shapesEqual(a, b) {
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.x === b.x &&
    a.y === b.y &&
    a.z_index === b.z_index &&
    (a.width ?? null) === (b.width ?? null) &&
    (a.height ?? null) === (b.height ?? null) &&
    (a.text ?? null) === (b.text ?? null)
  )
}

export function diffShapes(before, after) {
  const beforeById = new Map(before.map((shape) => [String(shape.id), shape]))
  const afterById = new Map(after.map((shape) => [String(shape.id), shape]))
  const upserts = []
  const deletes = []

  for (const [id, shape] of afterById) {
    const previous = beforeById.get(id)
    if (!previous || !shapesEqual(previous, shape)) upserts.push({ ...shape })
  }
  for (const id of beforeById.keys()) {
    if (!afterById.has(id)) deletes.push(id)
  }

  return { upserts, deletes }
}

export function createDocumentSession({ saveSeq = 0, saveEpoch = 0, shapes = [] } = {}) {
  let serverShapes = cloneShapes(shapes)
  let localShapes = cloneShapes(shapes)
  let seq = saveSeq
  let epoch = saveEpoch
  let nextSaveId = 1
  let errorVisible = false
  const pending = []
  const undoStack = []
  const redoStack = []

  function snapshot() {
    return {
      shapes: cloneShapes(localShapes),
      saveSeq: seq,
      saveEpoch: epoch,
      errorVisible,
      pendingCount: pending.length,
      undoDepth: undoStack.length,
      redoDepth: redoStack.length
    }
  }

  function pushUndo(entry) {
    undoStack.push(entry)
    while (undoStack.length > MAX_UNDO) undoStack.shift()
    redoStack.length = 0
  }

  function commitChange({ beforeShapes, afterShapes, beforeSelection, afterSelection }) {
    const before = cloneShapes(beforeShapes)
    const after = cloneShapes(afterShapes)
    const { upserts, deletes } = diffShapes(before, after)
    if (upserts.length === 0 && deletes.length === 0) return null

    localShapes = after
    const entry = {
      beforeShapes: before,
      afterShapes: after,
      beforeSelection: [...beforeSelection],
      afterSelection: [...afterSelection]
    }
    pushUndo(entry)

    const save = {
      id: nextSaveId++,
      seq: seq + pending.length + 1,
      epoch,
      upserts,
      deletes,
      afterShapes: after,
      status: "pending",
      response: null
    }
    pending.push(save)
    return save
  }

  function undo() {
    const entry = undoStack.pop()
    if (!entry) return null
    redoStack.push(entry)
    localShapes = cloneShapes(entry.beforeShapes)
    const { upserts, deletes } = diffShapes(entry.afterShapes, entry.beforeShapes)
    const save = {
      id: nextSaveId++,
      seq: seq + pending.length + 1,
      epoch,
      upserts,
      deletes,
      afterShapes: cloneShapes(entry.beforeShapes),
      status: "pending",
      response: null
    }
    pending.push(save)
    return {
      shapes: cloneShapes(entry.beforeShapes),
      selection: [...entry.beforeSelection],
      save
    }
  }

  function redo() {
    const entry = redoStack.pop()
    if (!entry) return null
    undoStack.push(entry)
    localShapes = cloneShapes(entry.afterShapes)
    const { upserts, deletes } = diffShapes(entry.beforeShapes, entry.afterShapes)
    const save = {
      id: nextSaveId++,
      seq: seq + pending.length + 1,
      epoch,
      upserts,
      deletes,
      afterShapes: cloneShapes(entry.afterShapes),
      status: "pending",
      response: null
    }
    pending.push(save)
    return {
      shapes: cloneShapes(entry.afterShapes),
      selection: [...entry.afterSelection],
      save
    }
  }

  function accept(saveId, { saveSeq, saveEpoch }) {
    const save = pending.find((item) => item.id === saveId)
    if (!save || save.status !== "pending") return { kind: "ignored" }
    save.status = "accepted"
    save.response = { saveSeq, saveEpoch }
    return commitAcceptedPrefix()
  }

  function fail(saveId, { saveSeq, saveEpoch, error } = {}) {
    const index = pending.findIndex((item) => item.id === saveId)
    if (index < 0) return { kind: "ignored" }

    const dropped = pending.splice(index)
    for (const save of dropped) save.status = "dropped"

    if (typeof saveEpoch === "number") epoch = saveEpoch
    if (typeof saveSeq === "number") seq = saveSeq

    localShapes = cloneShapes(serverShapes)
    errorVisible = true
    rebuildUndoForServer()

    return {
      kind: "rollback",
      shapes: cloneShapes(serverShapes),
      error,
      droppedIds: dropped.map((save) => save.id)
    }
  }

  function commitAcceptedPrefix() {
    const applied = []
    while (pending[0]?.status === "accepted") {
      const save = pending.shift()
      seq = save.response.saveSeq
      epoch = save.response.saveEpoch
      serverShapes = cloneShapes(save.afterShapes)
      applied.push(save.id)
      if (errorVisible) errorVisible = false
    }
    if (applied.length === 0) return { kind: "waiting" }
    return {
      kind: "committed",
      saveSeq: seq,
      saveEpoch: epoch,
      appliedIds: applied,
      errorVisible
    }
  }

  function rebuildUndoForServer() {
    let index = undoStack.length - 1
    while (index >= 0 && !documentEquals(undoStack[index].afterShapes, serverShapes)) {
      index -= 1
    }
    if (index < 0) undoStack.length = 0
    else undoStack.splice(index + 1)
    redoStack.length = 0
  }

  function clearError() {
    errorVisible = false
  }

  function hasError() {
    return errorVisible
  }

  function currentShapes() {
    return cloneShapes(localShapes)
  }

  function serverDocument() {
    return { shapes: cloneShapes(serverShapes), saveSeq: seq, saveEpoch: epoch }
  }

  function pendingSaves() {
    return pending.slice()
  }

  return {
    snapshot,
    commitChange,
    undo,
    redo,
    accept,
    fail,
    clearError,
    hasError,
    currentShapes,
    serverDocument,
    pendingSaves,
    get saveSeq() {
      return seq
    },
    get saveEpoch() {
      return epoch
    }
  }
}

function documentEquals(a, b) {
  if (a.length !== b.length) return false
  const byId = new Map(b.map((shape) => [String(shape.id), shape]))
  for (const shape of a) {
    const other = byId.get(String(shape.id))
    if (!other || !shapesEqual(shape, other)) return false
  }
  return true
}
