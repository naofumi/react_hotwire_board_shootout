import { describe, expect, it } from "vitest";
import { boardReducer, displayBoard, initialBoardState, moveFailedMessage, type BoardState } from "./state";
import { asCardId, asColumnId, type Board, type CardId, type ColumnId } from "./types";

const todo = asColumnId("todo");
const doing = asColumnId("doing");
const icebox = asColumnId("icebox");

function column(id: ColumnId, title: string, position: number, titles: readonly string[]) {
  return {
    id,
    title,
    position,
    cards: titles.map((cardTitle, index) => ({
      id: asCardId(cardTitle.toLowerCase()),
      title: cardTitle,
      position: index,
    })),
  };
}

function boardWith(
  columns: readonly [ColumnId, string, number, readonly string[]][],
): Board {
  return {
    id: "board",
    title: "Round one",
    columns: columns.map(([id, title, position, titles]) => column(id, title, position, titles)),
  };
}

const seed = boardWith([
  [todo, "Todo", 0, ["Alpha", "Bravo", "Charlie", "Delta"]],
  [doing, "Doing", 1, ["Echo", "Foxtrot", "Golf"]],
  [icebox, "Icebox", 2, []],
]);

const afterAlpha = boardWith([
  [todo, "Todo", 0, ["Bravo", "Charlie", "Delta"]],
  [doing, "Doing", 1, ["Alpha", "Echo", "Foxtrot", "Golf"]],
  [icebox, "Icebox", 2, []],
]);

const afterAlphaAndBravo = boardWith([
  [todo, "Todo", 0, ["Charlie", "Delta"]],
  [doing, "Doing", 1, ["Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]],
  [icebox, "Icebox", 2, []],
]);

const afterThree = boardWith([
  [todo, "Todo", 0, ["Delta"]],
  [doing, "Doing", 1, ["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]],
  [icebox, "Icebox", 2, ["Hotel"]],
]);

function titles(state: BoardState): Record<string, string[]> | null {
  const board = displayBoard(state);
  if (!board) return null;
  return Object.fromEntries(board.columns.map((column) => [column.title, column.cards.map((card) => card.title)]));
}

function withSeed(): BoardState {
  return boardReducer(initialBoardState, { type: "replaceBoard", board: seed });
}

function card(id: string): CardId {
  return asCardId(id);
}

function drag(state: BoardState, cardId: string, columnId: ColumnId, index: number): BoardState {
  return boardReducer(state, {
    type: "previewDrag",
    place: { cardId: card(cardId), columnId, index },
  });
}

describe("optimistic moves", () => {
  it("shows a drag before the server responds and keeps that order after commit", () => {
    const preview = drag(withSeed(), "alpha", doing, 1);
    expect(titles(preview)?.Doing).toEqual(["Echo", "Alpha", "Foxtrot", "Golf"]);

    const committed = boardReducer(preview, { type: "commitDrag" });
    expect(committed.drag).toBeNull();
    expect(committed.pending.map((move) => move.id)).toEqual([1]);
    expect(titles(committed)?.Doing).toEqual(["Echo", "Alpha", "Foxtrot", "Golf"]);
  });

  it("does not send a move when the card is dropped where it already sits", () => {
    const preview = drag(withSeed(), "bravo", todo, 1);
    const committed = boardReducer(preview, { type: "commitDrag" });
    expect(committed.pending).toEqual([]);
    expect(titles(committed)?.Todo).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
  });

  it("replaces the board with each successful response and clears an error", () => {
    let state = drag(withSeed(), "alpha", doing, 0);
    state = boardReducer(state, { type: "commitDrag" });
    state = boardReducer(state, { type: "failMove", id: 1 });
    expect(state.error).toBe(moveFailedMessage);

    state = drag(state, "alpha", doing, 0);
    state = boardReducer(state, { type: "commitDrag" });
    state = boardReducer(state, { type: "settleMove", id: 2, board: afterAlpha });
    expect(state.error).toBeNull();
    expect(state.pending).toEqual([]);
    expect(titles(state)).toEqual({
      Todo: ["Bravo", "Charlie", "Delta"],
      Doing: ["Alpha", "Echo", "Foxtrot", "Golf"],
      Icebox: [],
    });
  });

  it("keeps later moves optimistic until the earlier response arrives", () => {
    let state = withSeed();
    for (const cardId of ["alpha", "bravo", "charlie"]) {
      state = drag(state, cardId, doing, 0);
      state = boardReducer(state, { type: "commitDrag" });
    }
    expect(titles(state)?.Doing).toEqual(["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]);

    state = boardReducer(state, { type: "settleMove", id: 3, board: afterThree });
    expect(titles(state)?.Doing).toEqual(["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]);
    expect(state.serverBoard).toBe(seed);

    state = boardReducer(state, { type: "settleMove", id: 1, board: afterAlpha });
    expect(state.serverBoard).toBe(afterAlpha);
    expect(state.pending.map((move) => move.id)).toEqual([2, 3]);
    expect(titles(state)?.Icebox).toEqual([]);

    state = boardReducer(state, { type: "settleMove", id: 2, board: afterAlphaAndBravo });
    expect(state.pending).toEqual([]);
    expect(state.serverBoard).toBe(afterThree);
    expect(titles(state)?.Icebox).toEqual(["Hotel"]);
    expect(titles(state)?.Todo).toEqual(["Delta"]);
  });

  it("rolls back to the last success and drops later moves when one fails", () => {
    let state = withSeed();
    for (const cardId of ["alpha", "bravo", "charlie"]) {
      state = drag(state, cardId, doing, 0);
      state = boardReducer(state, { type: "commitDrag" });
    }
    state = boardReducer(state, { type: "settleMove", id: 1, board: afterAlpha });
    state = boardReducer(state, { type: "settleMove", id: 3, board: afterThree });
    state = boardReducer(state, { type: "failMove", id: 2 });

    expect(state.error).toBe(moveFailedMessage);
    expect(state.pending).toEqual([]);
    expect(titles(state)).toEqual({
      Todo: ["Bravo", "Charlie", "Delta"],
      Doing: ["Alpha", "Echo", "Foxtrot", "Golf"],
      Icebox: [],
    });

    state = boardReducer(state, { type: "settleMove", id: 3, board: afterThree });
    expect(titles(state)?.Icebox).toEqual([]);
    expect(state.error).toBe(moveFailedMessage);

    state = boardReducer(state, { type: "dismissError" });
    expect(state.error).toBeNull();
  });

  it("keeps the banner when an earlier move succeeds after a later move fails", () => {
    let state = withSeed();
    state = drag(state, "alpha", doing, 0);
    state = boardReducer(state, { type: "commitDrag" });
    state = drag(state, "bravo", doing, 0);
    state = boardReducer(state, { type: "commitDrag" });
    state = boardReducer(state, { type: "failMove", id: 2 });
    state = boardReducer(state, { type: "settleMove", id: 1, board: afterAlpha });

    expect(state.error).toBe(moveFailedMessage);
    expect(state.pending).toEqual([]);
    expect(titles(state)?.Doing).toEqual(["Alpha", "Echo", "Foxtrot", "Golf"]);
    expect(titles(state)?.Todo).toEqual(["Bravo", "Charlie", "Delta"]);
  });
});
