import { describe, expect, it } from "vitest"
import {
  cloneShapes,
  createDocumentSession,
  diffShapes,
  shapesEqual
} from "./document_session.js"

const rect = (id, x, z = 0) => ({
  id: String(id),
  type: "rectangle",
  x,
  y: 0,
  width: 10,
  height: 10,
  z_index: z
})

describe("diffShapes", () => {
  it("returns upserts and deletes", () => {
    const before = [rect(1, 0), rect(2, 0)]
    const after = [rect(1, 5), rect(3, 0)]
    expect(diffShapes(before, after)).toEqual({
      upserts: [rect(1, 5), rect(3, 0)],
      deletes: ["2"]
    })
  })

  it("treats equal shapes as unchanged", () => {
    const shape = rect(1, 1)
    expect(shapesEqual(shape, cloneShapes([shape])[0])).toBe(true)
    expect(diffShapes([shape], [shape])).toEqual({ upserts: [], deletes: [] })
  })
})

describe("createDocumentSession", () => {
  it("queues concurrent saves with increasing seq and commits in order", () => {
    const session = createDocumentSession({ shapes: [rect(1, 0)] })
    const first = session.commitChange({
      beforeShapes: [rect(1, 0)],
      afterShapes: [rect(1, 1)],
      beforeSelection: ["1"],
      afterSelection: ["1"]
    })
    const second = session.commitChange({
      beforeShapes: [rect(1, 1)],
      afterShapes: [rect(1, 2)],
      beforeSelection: ["1"],
      afterSelection: ["1"]
    })
    const third = session.commitChange({
      beforeShapes: [rect(1, 2)],
      afterShapes: [rect(1, 3)],
      beforeSelection: ["1"],
      afterSelection: ["1"]
    })

    expect(first.seq).toBe(1)
    expect(second.seq).toBe(2)
    expect(third.seq).toBe(3)
    expect(session.pendingSaves()).toHaveLength(3)

    expect(session.accept(second.id, { saveSeq: 2, saveEpoch: 0 }).kind).toBe("waiting")
    const committed = session.accept(first.id, { saveSeq: 1, saveEpoch: 0 })
    expect(committed.kind).toBe("committed")
    expect(committed.appliedIds).toEqual([first.id, second.id])
    expect(session.saveSeq).toBe(2)
    expect(session.pendingSaves().map((save) => save.id)).toEqual([third.id])
  })

  it("rolls back to the last server document and drops later pending saves", () => {
    const session = createDocumentSession({ shapes: [rect(1, 0)] })
    const first = session.commitChange({
      beforeShapes: [rect(1, 0)],
      afterShapes: [rect(1, 1)],
      beforeSelection: ["1"],
      afterSelection: ["1"]
    })
    const second = session.commitChange({
      beforeShapes: [rect(1, 1)],
      afterShapes: [rect(1, 2)],
      beforeSelection: ["1"],
      afterSelection: ["1"]
    })
    const third = session.commitChange({
      beforeShapes: [rect(1, 2)],
      afterShapes: [rect(1, 3)],
      beforeSelection: ["1"],
      afterSelection: ["1"]
    })

    session.accept(first.id, { saveSeq: 1, saveEpoch: 0 })
    const rollback = session.fail(second.id, { saveSeq: 1, saveEpoch: 1, error: "forced_save_failure" })

    expect(rollback.kind).toBe("rollback")
    expect(rollback.shapes).toEqual([rect(1, 1)])
    expect(rollback.droppedIds).toEqual([second.id, third.id])
    expect(session.pendingSaves()).toHaveLength(0)
    expect(session.hasError()).toBe(true)
    expect(session.saveEpoch).toBe(1)
    expect(session.saveSeq).toBe(1)
    expect(session.snapshot().undoDepth).toBe(1)

    const undone = session.undo()
    expect(undone.shapes).toEqual([rect(1, 0)])
    expect(session.redo()).toEqual(
      expect.objectContaining({ shapes: [rect(1, 1)] })
    )
    expect(session.redo()).toBeNull()
  })

  it("undo enqueues the inverse as a normal save and caps depth at 50", () => {
    const session = createDocumentSession({ shapes: [rect(1, 0)] })
    for (let x = 0; x < 52; x += 1) {
      session.commitChange({
        beforeShapes: [rect(1, x)],
        afterShapes: [rect(1, x + 1)],
        beforeSelection: ["1"],
        afterSelection: ["1"]
      })
    }
    expect(session.snapshot().undoDepth).toBe(50)

    const undone = session.undo()
    expect(undone.shapes[0].x).toBe(51)
    expect(undone.save.upserts[0].x).toBe(51)
    expect(undone.save.seq).toBe(53)
  })
})
