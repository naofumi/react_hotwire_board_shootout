import { applyMove, focusAfterArrow, planMove, sameLayout, type Direction, type PlannedMove } from "./boardModel";
import type { Board, CardId, ColumnId, FocusTarget } from "./types";

export type MoveRequest = PlannedMove & {
  readonly id: number;
};

type PendingMove = MoveRequest & {
  readonly accepted?: Board;
};

export type DragPlace = {
  readonly cardId: CardId;
  readonly columnId: ColumnId;
  readonly index: number;
};

export type BoardState = {
  readonly serverBoard: Board | null;
  readonly pending: readonly PendingMove[];
  readonly nextMoveId: number;
  readonly drag: DragPlace | null;
  readonly focus: FocusTarget | null;
  readonly selectedIds: ReadonlySet<CardId>;
  readonly error: { readonly moveId: number } | null;
};

export type BoardAction =
  | { readonly type: "replaceBoard"; readonly board: Board }
  | { readonly type: "focus"; readonly target: FocusTarget }
  | { readonly type: "toggleSelected"; readonly cardId: CardId }
  | { readonly type: "clearSelectionAndError" }
  | { readonly type: "previewDrag"; readonly place: DragPlace }
  | { readonly type: "cancelDrag" }
  | { readonly type: "commitDrag" }
  | { readonly type: "queueMove"; readonly move: PlannedMove }
  | { readonly type: "moveSucceeded"; readonly id: number; readonly board: Board }
  | { readonly type: "moveFailed"; readonly id: number };

export type KeyInput = {
  readonly key: string;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly detailOpen: boolean;
};

export type KeyResult =
  | { readonly handled: false }
  | { readonly handled: true; readonly action: BoardAction | null };

export const initialBoardState: BoardState = {
  serverBoard: null,
  pending: [],
  nextMoveId: 1,
  drag: null,
  focus: null,
  selectedIds: new Set(),
  error: null,
};

const ignored: KeyResult = { handled: false };

export function visibleBoard(state: BoardState): Board | null {
  if (!state.serverBoard) return null;
  const withPending = state.pending.reduce((board, move) => applyMove(board, move), state.serverBoard);
  if (!state.drag) return withPending;
  return applyMove(withPending, {
    cardIds: [state.drag.cardId],
    columnId: state.drag.columnId,
    index: state.drag.index,
  });
}

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "replaceBoard":
      if (state.pending.length > 0 || state.drag) return state;
      return state.serverBoard === action.board ? state : { ...state, serverBoard: action.board };
    case "focus":
      return sameFocus(state.focus, action.target) ? state : { ...state, focus: action.target };
    case "toggleSelected":
      return { ...state, selectedIds: toggled(state.selectedIds, action.cardId) };
    case "clearSelectionAndError":
      if (state.selectedIds.size === 0 && state.error === null) return state;
      return { ...state, selectedIds: new Set(), error: null };
    case "previewDrag":
      return samePlace(state.drag, action.place) ? state : { ...state, drag: action.place };
    case "cancelDrag":
      return state.drag === null ? state : { ...state, drag: null };
    case "commitDrag":
      return commitDrag(state);
    case "queueMove":
      return enqueue(state, action.move);
    case "moveSucceeded":
      return commitSuccess(state, action.id, action.board);
    case "moveFailed":
      return failMove(state, action.id);
  }
}

export function keyAction(state: BoardState, input: KeyInput): KeyResult {
  if (input.key === "Escape") {
    if (input.detailOpen) return ignored;
    if (state.selectedIds.size === 0 && state.error === null) return ignored;
    return { handled: true, action: { type: "clearSelectionAndError" } };
  }

  if (input.key === "x" && noModifiers(input)) {
    if (state.focus?.kind !== "card") return ignored;
    return { handled: true, action: { type: "toggleSelected", cardId: state.focus.cardId } };
  }

  const direction = directionFor(input.key);
  if (!direction) return ignored;

  const board = visibleBoard(state);
  if (!board) return ignored;

  if (noModifiers(input)) {
    if (!state.focus) return ignored;
    const target = focusAfterArrow(board, state.focus, direction);
    if (sameFocus(state.focus, target)) return ignored;
    return { handled: true, action: { type: "focus", target } };
  }

  if (!commandModifier(input)) return ignored;
  const cardIds = moverIds(board, state);
  if (cardIds.length === 0) return ignored;
  const planned = planMove(board, cardIds, direction);
  if (!planned) return { handled: true, action: null };
  return { handled: true, action: { type: "queueMove", move: planned } };
}

function commitDrag(state: BoardState): BoardState {
  if (!state.drag || !state.serverBoard) {
    return state.drag === null ? state : { ...state, drag: null };
  }
  const move: PlannedMove = {
    cardIds: [state.drag.cardId],
    columnId: state.drag.columnId,
    index: state.drag.index,
  };
  const base = state.pending.reduce((board, pending) => applyMove(board, pending), state.serverBoard);
  if (sameLayout(base, applyMove(base, move))) return { ...state, drag: null };
  return enqueue(state, move);
}

function enqueue(state: BoardState, move: PlannedMove): BoardState {
  const pendingMove: PendingMove = { id: state.nextMoveId, ...move };
  return {
    ...state,
    drag: null,
    nextMoveId: state.nextMoveId + 1,
    pending: [...state.pending, pendingMove],
  };
}

function noModifiers(input: KeyInput): boolean {
  return !input.ctrl && !input.meta && !input.alt && !input.shift;
}

function commandModifier(input: KeyInput): boolean {
  return (input.ctrl || input.meta) && !input.alt && !input.shift;
}

function directionFor(key: string): Direction | null {
  switch (key) {
    case "ArrowUp":
      return "up";
    case "ArrowDown":
      return "down";
    case "ArrowLeft":
      return "left";
    case "ArrowRight":
      return "right";
    default:
      return null;
  }
}

function moverIds(board: Board, state: BoardState): CardId[] {
  if (state.selectedIds.size > 0) {
    const ids: CardId[] = [];
    for (const column of board.columns) {
      for (const card of column.cards) {
        if (state.selectedIds.has(card.id)) ids.push(card.id);
      }
    }
    return ids;
  }
  if (state.focus?.kind === "card") return [state.focus.cardId];
  return [];
}

function toggled(selectedIds: ReadonlySet<CardId>, cardId: CardId): ReadonlySet<CardId> {
  const next = new Set(selectedIds);
  if (next.has(cardId)) next.delete(cardId);
  else next.add(cardId);
  return next;
}

function sameFocus(current: FocusTarget | null, next: FocusTarget): boolean {
  if (current === null || current.kind !== next.kind) return false;
  switch (current.kind) {
    case "card":
      return next.kind === "card" && current.cardId === next.cardId;
    case "column":
      return (
        next.kind === "column" &&
        current.columnId === next.columnId &&
        current.index === next.index
      );
  }
}

function samePlace(current: DragPlace | null, next: DragPlace): boolean {
  return (
    current !== null &&
    current.cardId === next.cardId &&
    current.columnId === next.columnId &&
    current.index === next.index
  );
}

function errorAfter(state: BoardState, moveId: number): BoardState["error"] {
  if (state.error && moveId <= state.error.moveId) return state.error;
  return null;
}

function commitSuccess(state: BoardState, id: number, board: Board): BoardState {
  const index = state.pending.findIndex((move) => move.id === id);
  if (index < 0) return state;
  if (index > 0) {
    return {
      ...state,
      pending: state.pending.map((move, pendingIndex) =>
        pendingIndex === index ? { ...move, accepted: board } : move,
      ),
    };
  }

  let next: BoardState = {
    ...state,
    serverBoard: board,
    pending: state.pending.slice(1),
    error: errorAfter(state, id),
  };
  while (next.pending[0]?.accepted) {
    const head = next.pending[0];
    if (!head?.accepted) break;
    next = {
      ...next,
      serverBoard: head.accepted,
      pending: next.pending.slice(1),
      error: errorAfter(next, head.id),
    };
  }
  return next;
}

function failMove(state: BoardState, id: number): BoardState {
  const index = state.pending.findIndex((move) => move.id === id);
  if (index < 0) return state;
  return {
    ...state,
    pending: state.pending.slice(0, index),
    drag: null,
    error: { moveId: id },
  };
}
