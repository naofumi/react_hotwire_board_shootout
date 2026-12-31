import { describe, expect, it } from "vitest";
import type { CanvasDocument, Shape } from "./types";
import {
  MAX_UNDO,
  commitChange,
  failSave,
  initialSaveState,
  redoChange,
  saveSucceeded,
  undoChange,
  visibleShapes,
} from "./saveState";

function rect(id: string, x: number, zIndex = 0): Shape {
  return { id, type: "rectangle", x, y: 0, width: 10, height: 10, zIndex };
}

function doc(shapes: readonly Shape[], saveSeq: number, saveEpoch = 0): CanvasDocument {
  return {
    id: "1",
    title: "Canvas small",
    saveSeq,
    saveEpoch,
    shapes,
  };
}

function select(id: string): ReadonlySet<string> {
  return new Set([id]);
}

function nudgeX(stateShapes: readonly Shape[], id: string, dx: number): Shape[] {
  return stateShapes.map((shape) => (shape.id === id ? { ...shape, x: shape.x + dx } : shape));
}

function seed(shapes: Shape[] = [rect("1", 100), rect("2", 200)]) {
  return initialSaveState(doc(shapes, 0), select("1"));
}

describe("commitChange", () => {
  it("applies optimistically and enqueues seq/epoch", () => {
    const seeded = seed();
    const { state, enqueued } = commitChange(seeded, nudgeX(visibleShapes(seeded), "1", 1), select("1"));
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(101);
    expect(enqueued).toMatchObject({ id: 1, seq: 1, epoch: 0 });
    expect(enqueued?.upserts).toEqual([
      { id: 1, type: "rectangle", x: 101, y: 0, width: 10, height: 10, z_index: 0 },
    ]);
    expect(state.undo).toHaveLength(1);
    expect(state.redo).toHaveLength(0);
  });

  it("skips no-op shape updates", () => {
    const seeded = seed();
    const { state, enqueued } = commitChange(seeded, visibleShapes(seeded) as Shape[], select("1"));
    expect(enqueued).toBeNull();
    expect(state.pending).toHaveLength(0);
    expect(state.undo).toHaveLength(0);
  });
});

describe("ordered commits", () => {
  it("holds a later success until earlier saves commit", () => {
    let state = seed();
    let a = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = a.state;
    let b = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = b.state;
    let c = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = c.state;

    expect(state.pending.map((save) => save.seq)).toEqual([1, 2, 3]);

    state = saveSucceeded(state, b.enqueued!.id, doc(nudgeX(state.serverShapes, "1", 2), 2));
    expect(state.pending.map((save) => save.id)).toEqual([
      a.enqueued!.id,
      b.enqueued!.id,
      c.enqueued!.id,
    ]);
    expect(state.serverShapes.find((shape) => shape.id === "1")?.x).toBe(100);

    state = saveSucceeded(state, a.enqueued!.id, doc(nudgeX([rect("1", 100), rect("2", 200)], "1", 1), 1));
    expect(state.saveSeq).toBe(2);
    expect(state.pending.map((save) => save.id)).toEqual([c.enqueued!.id]);
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(103);

    state = saveSucceeded(
      state,
      c.enqueued!.id,
      doc(nudgeX([rect("1", 100), rect("2", 200)], "1", 3), 3),
    );
    expect(state.pending).toHaveLength(0);
    expect(state.saveSeq).toBe(3);
    expect(state.error).toBe(false);
  });
});

describe("rollback", () => {
  it("restores the last successful document and drops later optimistic saves", () => {
    let state = seed();
    const first = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = first.state;
    const second = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = second.state;
    const third = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = third.state;

    state = saveSucceeded(
      state,
      first.enqueued!.id,
      doc(nudgeX([rect("1", 100), rect("2", 200)], "1", 1), 1),
    );
    state = failSave(state, second.enqueued!.id, { saveEpoch: 1 });

    expect(state.error).toBe(true);
    expect(state.saveEpoch).toBe(1);
    expect(state.saveSeq).toBe(1);
    expect(state.pending).toHaveLength(0);
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(101);
    expect(state.undo).toHaveLength(1);
    expect(state.redo).toHaveLength(0);

    // A late success for the dropped third save is ignored.
    state = saveSucceeded(
      state,
      third.enqueued!.id,
      doc(nudgeX([rect("1", 100), rect("2", 200)], "1", 3), 3),
    );
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(101);
    expect(state.saveSeq).toBe(1);
  });

  it("rolls back the first in-flight save and adopts a bumped epoch", () => {
    let state = seed();
    const first = commitChange(state, nudgeX(visibleShapes(state), "1", 40), select("1"));
    state = failSave(first.state, first.enqueued!.id, { saveEpoch: 1 });
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(100);
    expect(state.undo).toHaveLength(0);
    expect(state.saveEpoch).toBe(1);
    expect(state.error).toBe(true);

    const retry = commitChange(state, nudgeX(visibleShapes(state), "1", 40), select("1"));
    expect(retry.enqueued).toMatchObject({ seq: 1, epoch: 1 });
  });
});

describe("undo and redo", () => {
  it("undo after a successful save enqueues the inverse", () => {
    let state = seed();
    const move = commitChange(state, nudgeX(visibleShapes(state), "1", 25), select("1"));
    state = saveSucceeded(
      move.state,
      move.enqueued!.id,
      doc(nudgeX([rect("1", 100), rect("2", 200)], "1", 25), 1),
    );

    const undone = undoChange(state);
    state = undone.state;
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(100);
    expect(undone.enqueued).toMatchObject({ seq: 2, epoch: 0 });
    expect(undone.enqueued?.upserts[0]).toMatchObject({ id: 1, x: 100 });
    expect(state.undo).toHaveLength(0);
    expect(state.redo).toHaveLength(1);

    const redone = redoChange(state);
    expect(visibleShapes(redone.state).find((shape) => shape.id === "1")?.x).toBe(125);
    expect(redone.enqueued).toMatchObject({ seq: 3, epoch: 0 });
  });

  it("undo after rollback cannot revive dropped steps", () => {
    let state = seed();
    const first = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = first.state;
    const second = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = second.state;
    const third = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1"));
    state = third.state;

    state = saveSucceeded(
      state,
      first.enqueued!.id,
      doc(nudgeX([rect("1", 100), rect("2", 200)], "1", 1), 1),
    );
    state = failSave(state, second.enqueued!.id, { saveEpoch: 1 });

    const undone = undoChange(state);
    state = undone.state;
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(100);

    const redone = redoChange(state);
    state = redone.state;
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(101);

    const redoneAgain = redoChange(state);
    expect(redoneAgain.enqueued).toBeNull();
    expect(visibleShapes(redoneAgain.state).find((shape) => shape.id === "1")?.x).toBe(101);
  });

  it("a new action drops the redo branch", () => {
    let state = seed();
    state = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1")).state;
    state = undoChange(state).state;
    expect(state.redo).toHaveLength(1);
    state = commitChange(state, nudgeX(visibleShapes(state), "1", 5), select("1")).state;
    expect(state.redo).toHaveLength(0);
    expect(state.undo).toHaveLength(1);
  });

  it("caps the undo stack at 50 steps", () => {
    let state = seed();
    for (let i = 0; i < MAX_UNDO + 5; i += 1) {
      state = commitChange(state, nudgeX(visibleShapes(state), "1", 1), select("1")).state;
    }
    expect(state.undo).toHaveLength(MAX_UNDO);
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(100 + MAX_UNDO + 5);
  });

  it("restores selection with the undo entry", () => {
    let state = seed();
    state = commitChange(
      { ...state, selectedIds: select("1") },
      nudgeX(visibleShapes(state), "1", 1),
      select("2"),
    ).state;
    expect(state.selectedIds).toEqual(select("2"));
    state = undoChange(state).state;
    expect(state.selectedIds).toEqual(select("1"));
    expect(visibleShapes(state).find((shape) => shape.id === "1")?.x).toBe(100);
  });
});
