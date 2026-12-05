import { applyMoves, moveCards, sameBoardOrder, type CardMove } from "./order";
import type { Board, CardId, ColumnId, FocusTarget } from "./types";

export const moveFailedMessage = "That move was not saved.";

export type PendingMove = CardMove & {
  readonly id: number;
  readonly result: Board | null;
};

export type DragPlace = {
  readonly cardId: CardId;
  readonly columnId: ColumnId;
  readonly index: number;
};

export type BoardState = {
  readonly serverBoard: Board | null;
  readonly pending: readonly PendingMove[];
  readonly drag: DragPlace | null;
  readonly error: string | null;
  readonly failedMoveId: number | null;
  readonly focus: FocusTarget | null;
  readonly selectedIds: ReadonlySet<CardId>;
  readonly nextMoveId: number;
};

export type BoardAction =
  | { readonly type: "replaceBoard"; readonly board: Board }
  | { readonly type: "focus"; readonly target: FocusTarget }
  | { readonly type: "dismissError" }
  | { readonly type: "previewDrag"; readonly place: DragPlace }
  | { readonly type: "cancelDrag" }
  | { readonly type: "commitDrag" }
  | { readonly type: "settleMove"; readonly id: number; readonly board: Board }
  | { readonly type: "failMove"; readonly id: number };

export const initialBoardState: BoardState = {
  serverBoard: null,
  pending: [],
  drag: null,
  error: null,
  failedMoveId: null,
  focus: null,
  selectedIds: new Set(),
  nextMoveId: 1,
};

export function displayBoard(state: BoardState): Board | null {
  if (!state.serverBoard) return null;
  const withPending = applyMoves(state.serverBoard, state.pending);
  if (!state.drag) return withPending;
  return moveCards(withPending, {
    cardIds: [state.drag.cardId],
    columnId: state.drag.columnId,
    index: state.drag.index,
  });
}

function sameFocus(current: FocusTarget | null, next: FocusTarget): boolean {
  if (current === null || current.kind !== next.kind) return false;
  switch (current.kind) {
    case "card":
      return next.kind === "card" && current.cardId === next.cardId;
    case "column":
      return next.kind === "column" && current.columnId === next.columnId;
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

function absorbReadyPrefix(state: BoardState): BoardState {
  if (!state.serverBoard) return state;
  let serverBoard = state.serverBoard;
  let index = 0;
  while (index < state.pending.length) {
    const result = state.pending[index]?.result;
    if (!result) break;
    serverBoard = result;
    index += 1;
  }
  if (index === 0) return state;
  return {
    ...state,
    serverBoard,
    pending: state.pending.slice(index),
  };
}

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "replaceBoard":
      return state.serverBoard === action.board ? state : { ...state, serverBoard: action.board };
    case "focus":
      return sameFocus(state.focus, action.target) ? state : { ...state, focus: action.target };
    case "dismissError":
      return state.error === null ? state : { ...state, error: null, failedMoveId: null };
    case "previewDrag":
      return samePlace(state.drag, action.place) ? state : { ...state, drag: action.place };
    case "cancelDrag":
      return state.drag === null ? state : { ...state, drag: null };
    case "commitDrag":
      return commitDrag(state);
    case "settleMove":
      return settleMove(state, action.id, action.board);
    case "failMove":
      return failMove(state, action.id);
  }
}

function commitDrag(state: BoardState): BoardState {
  if (!state.drag || !state.serverBoard) return state.drag === null ? state : { ...state, drag: null };
  const base = applyMoves(state.serverBoard, state.pending);
  const next = moveCards(base, {
    cardIds: [state.drag.cardId],
    columnId: state.drag.columnId,
    index: state.drag.index,
  });
  if (sameBoardOrder(base, next)) return { ...state, drag: null };
  const move: PendingMove = {
    id: state.nextMoveId,
    cardIds: [state.drag.cardId],
    columnId: state.drag.columnId,
    index: state.drag.index,
    result: null,
  };
  return {
    ...state,
    drag: null,
    pending: [...state.pending, move],
    nextMoveId: state.nextMoveId + 1,
  };
}

function settleMove(state: BoardState, id: number, board: Board): BoardState {
  if (!state.pending.some((move) => move.id === id)) return state;
  const pending = state.pending.map((move) => (move.id === id ? { ...move, result: board } : move));
  const next = absorbReadyPrefix({ ...state, pending });
  if (state.failedMoveId !== null && id > state.failedMoveId) {
    return { ...next, error: null, failedMoveId: null };
  }
  return next;
}

function failMove(state: BoardState, id: number): BoardState {
  const index = state.pending.findIndex((move) => move.id === id);
  if (index === -1) return state;
  return {
    ...state,
    pending: state.pending.slice(0, index),
    drag: null,
    error: moveFailedMessage,
    failedMoveId: id,
  };
}
