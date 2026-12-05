import type { Board, Card, CardId, Column, ColumnId, FocusTarget } from "./types";

export type Direction = "up" | "down" | "left" | "right";

export type PlannedMove = {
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

function numberCards(cards: readonly Card[]): Card[] {
  return cards.map((card, position) => (card.position === position ? card : { ...card, position }));
}

export function applyMove(board: Board, move: PlannedMove): Board {
  const movers: Card[] = [];
  for (const cardId of move.cardIds) {
    const card = findCard(board, cardId);
    if (!card) return board;
    movers.push(card);
  }

  const moverIds = new Set(move.cardIds);
  let changed = false;
  const columns = board.columns.map((column) => {
    const remaining = column.cards.filter((card) => !moverIds.has(card.id));
    if (column.id !== move.columnId) {
      if (remaining.length === column.cards.length) return column;
      changed = true;
      return { ...column, cards: numberCards(remaining) };
    }
    const insertAt = Math.max(0, Math.min(move.index, remaining.length));
    changed = true;
    return {
      ...column,
      cards: numberCards([
        ...remaining.slice(0, insertAt),
        ...movers,
        ...remaining.slice(insertAt),
      ]),
    };
  });
  return changed ? { ...board, columns } : board;
}

type Place = {
  readonly columnIndex: number;
  readonly index: number;
};

function placeOfCard(board: Board, cardId: CardId): Place | null {
  for (let columnIndex = 0; columnIndex < board.columns.length; columnIndex += 1) {
    const index = board.columns[columnIndex].cards.findIndex((card) => card.id === cardId);
    if (index >= 0) return { columnIndex, index };
  }
  return null;
}

export function focusAfterArrow(board: Board, focus: FocusTarget, direction: Direction): FocusTarget {
  const place = placeOfFocus(board, focus);
  if (!place) return focus;

  if (direction === "up" || direction === "down") {
    if (focus.kind === "column") return focus;
    const cards = board.columns[place.columnIndex].cards;
    const nextIndex = place.index + (direction === "down" ? 1 : -1);
    if (nextIndex < 0 || nextIndex >= cards.length) return focus;
    return { kind: "card", cardId: cards[nextIndex].id };
  }

  const nextColumnIndex = place.columnIndex + (direction === "right" ? 1 : -1);
  if (nextColumnIndex < 0 || nextColumnIndex >= board.columns.length) return focus;
  const destination = board.columns[nextColumnIndex];
  if (destination.cards.length === 0) {
    return { kind: "column", columnId: destination.id, index: place.index };
  }
  const cardIndex = Math.min(place.index, destination.cards.length - 1);
  return { kind: "card", cardId: destination.cards[cardIndex].id };
}

function placeOfFocus(board: Board, focus: FocusTarget): Place | null {
  if (focus.kind === "card") return placeOfCard(board, focus.cardId);
  const columnIndex = board.columns.findIndex((column) => column.id === focus.columnId);
  if (columnIndex < 0) return null;
  return { columnIndex, index: focus.index };
}

export function planMove(
  board: Board,
  cardIds: readonly CardId[],
  direction: Direction,
): PlannedMove | null {
  if (cardIds.length === 0) return null;
  const anchor = placeOfCard(board, cardIds[0]);
  if (!anchor) return null;
  for (const cardId of cardIds.slice(1)) {
    if (!placeOfCard(board, cardId)) return null;
  }

  if (direction === "left" || direction === "right") {
    const destinationIndex = anchor.columnIndex + (direction === "right" ? 1 : -1);
    if (destinationIndex < 0 || destinationIndex >= board.columns.length) return null;
    return { cardIds, columnId: board.columns[destinationIndex].id, index: anchor.index };
  }

  const places = cardIds.map((cardId) => placeOfCard(board, cardId));
  if (places.some((place) => place?.columnIndex !== anchor.columnIndex)) return null;

  const column = board.columns[anchor.columnIndex];
  const index = verticalIndex(column, cardIds, direction);
  if (index === null) return null;
  const planned = { cardIds, columnId: column.id, index };
  return sameLayout(board, applyMove(board, planned)) ? null : planned;
}

function verticalIndex(
  column: Column,
  cardIds: readonly CardId[],
  direction: "up" | "down",
): number | null {
  const moverIds = new Set(cardIds);
  const indexes = column.cards.flatMap((card, index) => (moverIds.has(card.id) ? [index] : []));
  const first = indexes[0];
  const last = indexes[indexes.length - 1];
  if (first === undefined || last === undefined) return null;
  if (direction === "up") {
    const stayingBefore = column.cards
      .slice(0, first)
      .filter((card) => !moverIds.has(card.id)).length;
    const index = stayingBefore - 1;
    return index < 0 ? null : index;
  }
  const stayingBeforeLast = column.cards
    .slice(0, last)
    .filter((card) => !moverIds.has(card.id)).length;
  return stayingBeforeLast + 1;
}

export function insertionIndex(clientY: number, midpoints: readonly number[]): number {
  for (let index = 0; index < midpoints.length; index += 1) {
    const midpoint = midpoints[index];
    if (midpoint !== undefined && clientY < midpoint) return index;
  }
  return midpoints.length;
}

export function sameLayout(left: Board, right: Board): boolean {
  if (left.columns.length !== right.columns.length) return false;
  return left.columns.every((column, columnIndex) => {
    const other = right.columns[columnIndex];
    if (!other || column.id !== other.id || column.cards.length !== other.cards.length) return false;
    return column.cards.every((card, cardIndex) => card.id === other.cards[cardIndex]?.id);
  });
}
