import { describe, expect, it } from "vitest";
import { applyMove, insertionIndex, type PlannedMove } from "./boardModel";
import { asCardId, asColumnId, type Board, type CardId, type ColumnId } from "./types";

const todo = asColumnId("todo");
const doing = asColumnId("doing");
const icebox = asColumnId("icebox");

function ids(...values: string[]): CardId[] {
  return values.map((value) => asCardId(value));
}

function board(): Board {
  const column = (id: ColumnId, title: string, position: number, titles: readonly string[]) => ({
    id,
    title,
    position,
    cards: titles.map((cardTitle, index) => ({
      id: asCardId(cardTitle.toLowerCase()),
      title: cardTitle,
      position: index,
    })),
  });
  return {
    id: "board",
    title: "Round one",
    columns: [
      column(todo, "Todo", 0, ["Alpha", "Bravo", "Charlie", "Delta"]),
      column(doing, "Doing", 1, ["Echo", "Foxtrot", "Golf"]),
      column(icebox, "Icebox", 2, []),
    ],
  };
}

function titles(value: Board): Record<string, string[]> {
  return Object.fromEntries(value.columns.map((column) => [column.title, column.cards.map((card) => card.title)]));
}

function move(cardId: string, columnId: ColumnId, index: number): PlannedMove {
  return { cardIds: ids(cardId), columnId, index };
}

function moveCards(board: Board, cardMove: PlannedMove): Board {
  return applyMove(board, cardMove);
}

function applyMoves(board: Board, moves: readonly PlannedMove[]): Board {
  return moves.reduce((current, cardMove) => applyMove(current, cardMove), board);
}

describe("moveCards", () => {
  it("reorders inside a column by the index after the card is removed", () => {
    const next = moveCards(board(), move("delta", todo, 0));
    expect(titles(next).Todo).toEqual(["Delta", "Alpha", "Bravo", "Charlie"]);
    expect(next.columns[0]?.cards.map((card) => card.position)).toEqual([0, 1, 2, 3]);
  });

  it("inserts into another column at the requested index", () => {
    const next = moveCards(board(), move("alpha", doing, 1));
    expect(titles(next).Todo).toEqual(["Bravo", "Charlie", "Delta"]);
    expect(titles(next).Doing).toEqual(["Echo", "Alpha", "Foxtrot", "Golf"]);
  });

  it("moves a card onto an empty column", () => {
    const next = moveCards(board(), move("charlie", icebox, 0));
    expect(titles(next).Todo).toEqual(["Alpha", "Bravo", "Delta"]);
    expect(titles(next).Icebox).toEqual(["Charlie"]);
  });

  it("appends when the index is past the end of the destination", () => {
    const next = moveCards(board(), move("alpha", doing, 9));
    expect(titles(next).Doing).toEqual(["Echo", "Foxtrot", "Golf", "Alpha"]);
  });

  it("applies moves in order on top of each other", () => {
    const next = applyMoves(board(), [
      move("alpha", doing, 0),
      move("bravo", doing, 0),
      move("charlie", doing, 0),
    ]);
    expect(titles(next).Todo).toEqual(["Delta"]);
    expect(titles(next).Doing).toEqual(["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]);
  });
});

describe("insertionIndex", () => {
  it("returns the first card whose midpoint is below the pointer", () => {
    expect(insertionIndex(63, [76, 126, 176])).toBe(0);
    expect(insertionIndex(110, [76, 126, 176])).toBe(1);
    expect(insertionIndex(200, [76, 126, 176])).toBe(3);
    expect(insertionIndex(40, [])).toBe(0);
  });
});
