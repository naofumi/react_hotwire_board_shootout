import type { CanvasDocument, Shape } from "./types";

export const MAX_UNDO = 50;

export type ShapeUpsert = {
  readonly id: number;
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly z_index: number;
  readonly width?: number;
  readonly height?: number;
  readonly text?: string;
};

export type DocumentSnapshot = {
  readonly shapes: readonly Shape[];
  readonly selectedIds: ReadonlySet<string>;
};

export type UndoEntry = {
  readonly before: DocumentSnapshot;
  readonly after: DocumentSnapshot;
};

export type PendingSave = {
  readonly id: number;
  readonly seq: number;
  readonly epoch: number;
  readonly upserts: readonly ShapeUpsert[];
  readonly deletes: readonly number[];
  readonly shapes: readonly Shape[];
  readonly selectedIds: ReadonlySet<string>;
  readonly selectedIdsBefore: ReadonlySet<string>;
  readonly undoBefore: readonly UndoEntry[];
  readonly redoBefore: readonly UndoEntry[];
  readonly undoAfter: readonly UndoEntry[];
  readonly redoAfter: readonly UndoEntry[];
  readonly accepted?: CanvasDocument;
};

export type SaveState = {
  readonly serverShapes: readonly Shape[];
  readonly saveSeq: number;
  readonly saveEpoch: number;
  readonly pending: readonly PendingSave[];
  readonly nextSaveId: number;
  readonly undo: readonly UndoEntry[];
  readonly redo: readonly UndoEntry[];
  readonly error: boolean;
  readonly selectedIds: ReadonlySet<string>;
};

export type SaveApply = {
  readonly state: SaveState;
  readonly enqueued: PendingSave | null;
};

export function initialSaveState(
  document: CanvasDocument,
  selectedIds: ReadonlySet<string> = new Set(),
): SaveState {
  return {
    serverShapes: document.shapes,
    saveSeq: document.saveSeq,
    saveEpoch: document.saveEpoch,
    pending: [],
    nextSaveId: 1,
    undo: [],
    redo: [],
    error: false,
    selectedIds,
  };
}

export function visibleShapes(state: SaveState): readonly Shape[] {
  const tip = state.pending[state.pending.length - 1];
  return tip ? tip.shapes : state.serverShapes;
}

export function roundShape(shape: Shape): Shape {
  if (shape.type === "text") {
    return { ...shape, x: Math.round(shape.x), y: Math.round(shape.y) };
  }
  return {
    ...shape,
    x: Math.round(shape.x),
    y: Math.round(shape.y),
    width: Math.max(1, Math.round(shape.width)),
    height: Math.max(1, Math.round(shape.height)),
  };
}

export function roundShapes(shapes: readonly Shape[]): Shape[] {
  return shapes.map(roundShape);
}

export function shapeFingerprint(shape: Shape): string {
  if (shape.type === "text") {
    return `text:${shape.id}:${shape.x}:${shape.y}:${shape.zIndex}:${shape.text}`;
  }
  return `${shape.type}:${shape.id}:${shape.x}:${shape.y}:${shape.width}:${shape.height}:${shape.zIndex}`;
}

export function sameShapes(a: readonly Shape[], b: readonly Shape[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (shapeFingerprint(a[i]!) !== shapeFingerprint(b[i]!)) return false;
  }
  return true;
}

export function sameSelection(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const id of a) {
    if (!b.has(id)) return false;
  }
  return true;
}

export function toUpsert(shape: Shape): ShapeUpsert {
  const id = Number(shape.id);
  if (!Number.isInteger(id)) {
    throw new Error(`Shape id must be an integer string, got ${shape.id}`);
  }
  if (shape.type === "text") {
    return {
      id,
      type: shape.type,
      x: shape.x,
      y: shape.y,
      z_index: shape.zIndex,
      text: shape.text,
    };
  }
  return {
    id,
    type: shape.type,
    x: shape.x,
    y: shape.y,
    z_index: shape.zIndex,
    width: shape.width,
    height: shape.height,
  };
}

export function diffShapes(
  before: readonly Shape[],
  after: readonly Shape[],
): { upserts: ShapeUpsert[]; deletes: number[] } {
  const beforeById = new Map(before.map((shape) => [shape.id, shape]));
  const afterIds = new Set(after.map((shape) => shape.id));
  const upserts: ShapeUpsert[] = [];
  for (const shape of after) {
    const previous = beforeById.get(shape.id);
    if (!previous || shapeFingerprint(previous) !== shapeFingerprint(shape)) {
      upserts.push(toUpsert(shape));
    }
  }
  const deletes: number[] = [];
  for (const shape of before) {
    if (!afterIds.has(shape.id)) {
      const id = Number(shape.id);
      if (!Number.isInteger(id)) {
        throw new Error(`Shape id must be an integer string, got ${shape.id}`);
      }
      deletes.push(id);
    }
  }
  return { upserts, deletes };
}

function pushUndo(undo: readonly UndoEntry[], entry: UndoEntry): UndoEntry[] {
  const next = [...undo, entry];
  if (next.length <= MAX_UNDO) return next;
  return next.slice(next.length - MAX_UNDO);
}

function enqueueSave(
  state: SaveState,
  afterShapes: readonly Shape[],
  afterSelection: ReadonlySet<string>,
  undoAfter: readonly UndoEntry[],
  redoAfter: readonly UndoEntry[],
): SaveApply {
  const beforeShapes = visibleShapes(state);
  const { upserts, deletes } = diffShapes(beforeShapes, afterShapes);
  if (upserts.length === 0 && deletes.length === 0) {
    return {
      state: {
        ...state,
        undo: undoAfter,
        redo: redoAfter,
        selectedIds: afterSelection,
      },
      enqueued: null,
    };
  }

  const pending: PendingSave = {
    id: state.nextSaveId,
    seq: state.saveSeq + state.pending.length + 1,
    epoch: state.saveEpoch,
    upserts,
    deletes,
    shapes: afterShapes,
    selectedIds: afterSelection,
    selectedIdsBefore: state.selectedIds,
    undoBefore: state.undo,
    redoBefore: state.redo,
    undoAfter,
    redoAfter,
  };

  return {
    state: {
      ...state,
      pending: [...state.pending, pending],
      nextSaveId: state.nextSaveId + 1,
      undo: undoAfter,
      redo: redoAfter,
      selectedIds: afterSelection,
    },
    enqueued: pending,
  };
}

/** Document-changing action: push undo, drop redo, enqueue one save. */
export function commitChange(
  state: SaveState,
  afterShapes: readonly Shape[],
  afterSelection: ReadonlySet<string>,
): SaveApply {
  const rounded = roundShapes(afterShapes);
  const beforeShapes = visibleShapes(state);
  if (sameShapes(beforeShapes, rounded) && sameSelection(state.selectedIds, afterSelection)) {
    return { state, enqueued: null };
  }
  if (sameShapes(beforeShapes, rounded)) {
    return {
      state: { ...state, selectedIds: afterSelection },
      enqueued: null,
    };
  }

  const entry: UndoEntry = {
    before: { shapes: beforeShapes, selectedIds: state.selectedIds },
    after: { shapes: rounded, selectedIds: afterSelection },
  };
  return enqueueSave(state, rounded, afterSelection, pushUndo(state.undo, entry), []);
}

export function undoChange(state: SaveState): SaveApply {
  const entry = state.undo[state.undo.length - 1];
  if (!entry) return { state, enqueued: null };
  const undoAfter = state.undo.slice(0, -1);
  const redoAfter = [...state.redo, entry];
  // Keep pre-undo stacks on `state` so a failed inverse save restores them.
  return enqueueSave(
    state,
    roundShapes(entry.before.shapes),
    entry.before.selectedIds,
    undoAfter,
    redoAfter,
  );
}

export function redoChange(state: SaveState): SaveApply {
  const entry = state.redo[state.redo.length - 1];
  if (!entry) return { state, enqueued: null };
  const redoAfter = state.redo.slice(0, -1);
  const undoAfter = pushUndo(state.undo, entry);
  return enqueueSave(
    state,
    roundShapes(entry.after.shapes),
    entry.after.selectedIds,
    undoAfter,
    redoAfter,
  );
}

export function setSelection(state: SaveState, selectedIds: ReadonlySet<string>): SaveState {
  return sameSelection(state.selectedIds, selectedIds) ? state : { ...state, selectedIds };
}

export function clearError(state: SaveState): SaveState {
  return state.error ? { ...state, error: false } : state;
}

export function dismissErrorAndSelection(state: SaveState): SaveState {
  if (!state.error && state.selectedIds.size === 0) return state;
  return { ...state, error: false, selectedIds: new Set() };
}

export function saveSucceeded(state: SaveState, id: number, document: CanvasDocument): SaveState {
  const index = state.pending.findIndex((save) => save.id === id);
  if (index < 0) return state;
  if (index > 0) {
    return {
      ...state,
      pending: state.pending.map((save, pendingIndex) =>
        pendingIndex === index ? { ...save, accepted: document } : save,
      ),
    };
  }

  let next: SaveState = {
    ...state,
    serverShapes: document.shapes,
    saveSeq: document.saveSeq,
    saveEpoch: document.saveEpoch,
    pending: state.pending.slice(1),
    error: false,
  };

  while (next.pending[0]?.accepted) {
    const head = next.pending[0]!;
    const accepted = head.accepted;
    if (!accepted) break;
    next = {
      ...next,
      serverShapes: accepted.shapes,
      saveSeq: accepted.saveSeq,
      saveEpoch: accepted.saveEpoch,
      pending: next.pending.slice(1),
      error: false,
    };
  }
  return next;
}

export function failSave(
  state: SaveState,
  id: number,
  opts: { saveEpoch?: number } = {},
): SaveState {
  const index = state.pending.findIndex((save) => save.id === id);
  if (index < 0) return state;
  const failed = state.pending[index]!;
  const kept = state.pending.slice(0, index);
  const selectedIds =
    kept.length > 0 ? kept[kept.length - 1]!.selectedIds : failed.selectedIdsBefore;

  return {
    ...state,
    pending: kept,
    undo: failed.undoBefore,
    redo: failed.redoBefore,
    selectedIds,
    saveEpoch: opts.saveEpoch ?? state.saveEpoch,
    error: true,
  };
}

export function replaceDocument(state: SaveState, document: CanvasDocument): SaveState {
  if (state.pending.length > 0) return state;
  return {
    ...state,
    serverShapes: document.shapes,
    saveSeq: document.saveSeq,
    saveEpoch: document.saveEpoch,
  };
}
