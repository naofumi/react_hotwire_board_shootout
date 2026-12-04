import type { Board, CardId, FocusTarget } from "./types";

export type BoardState = {
  readonly serverBoard: Board | null;
  readonly focus: FocusTarget | null;
  readonly selectedIds: ReadonlySet<CardId>;
};

export type BoardAction =
  | { readonly type: "replaceBoard"; readonly board: Board }
  | { readonly type: "focus"; readonly target: FocusTarget };

export const initialBoardState: BoardState = {
  serverBoard: null,
  focus: null,
  selectedIds: new Set(),
};

function sameFocus(current: FocusTarget | null, next: FocusTarget): boolean {
  if (current === null || current.kind !== next.kind) return false;
  switch (current.kind) {
    case "card":
      return next.kind === "card" && current.cardId === next.cardId;
    case "column":
      return next.kind === "column" && current.columnId === next.columnId;
  }
}

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "replaceBoard":
      return state.serverBoard === action.board ? state : { ...state, serverBoard: action.board };
    case "focus":
      return sameFocus(state.focus, action.target) ? state : { ...state, focus: action.target };
  }
}
