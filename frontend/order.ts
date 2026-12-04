import type { Board, Card, CardId, Column, ColumnId } from "./types";

export type CardMove = {
  readonly cardIds: readonly CardId[];
  readonly columnId: ColumnId;
  readonly index: number;
};

export function findCard(board: Board, cardId: CardId): Card | null {
  for (const column of board.columns) {
    for (const card of column.cards) {
      if (card.id === cardId) return card;
    }
  }
  return null;
}

export function sameBoardOrder(left: Board, right: Board): boolean {
  if (left.columns.length !== right.columns.length) return false;
  return left.columns.every((column, columnIndex) => {
    const other = right.columns[columnIndex];
    if (!other || column.id !== other.id || column.cards.length !== other.cards.length) return false;
    return column.cards.every((card, cardIndex) => card.id === other.cards[cardIndex]?.id);
  });
}

export function moveCards(board: Board, move: CardMove): Board {
  if (move.cardIds.length === 0 || move.index < 0) return board;
  if (!board.columns.some((column) => column.id === move.columnId)) return board;

  const movers: Card[] = [];
  for (const cardId of move.cardIds) {
    const card = findCard(board, cardId);
    if (!card) return board;
    movers.push(card);
  }

  const moving = new Set<CardId>(move.cardIds);
  const columns = board.columns.map((column) => {
    const remaining = column.cards.filter((card) => !moving.has(card.id));
    const cards =
      column.id === move.columnId ? insertAt(remaining, movers, move.index) : remaining;
    return withPositions(column, cards);
  });
  const next: Board = { ...board, columns };
  return sameBoardOrder(board, next) ? board : next;
}

export function applyMoves(board: Board, moves: readonly CardMove[]): Board {
  return moves.reduce((current, move) => moveCards(current, move), board);
}

export function insertionIndex(clientY: number, midpoints: readonly number[]): number {
  for (let index = 0; index < midpoints.length; index += 1) {
    const midpoint = midpoints[index];
    if (midpoint !== undefined && clientY < midpoint) return index;
  }
  return midpoints.length;
}

function insertAt(remaining: readonly Card[], movers: readonly Card[], index: number): Card[] {
  const at = Math.min(index, remaining.length);
  return [...remaining.slice(0, at), ...movers, ...remaining.slice(at)];
}

function withPositions(column: Column, cards: readonly Card[]): Column {
  return {
    ...column,
    cards: cards.map((card, position) => (card.position === position ? card : { ...card, position })),
  };
}
