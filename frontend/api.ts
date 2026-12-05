import type { PlannedMove } from "./boardModel";
import { asCardId, asColumnId, type Board, type Card, type Column } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Expected ${label} to be a non-empty string`);
  }
  return value;
}

function requiredNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Expected ${label} to be a number`);
  }
  return value;
}

function byPosition<T extends { readonly position: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.position - b.position);
}

function parseCard(value: unknown, label: string): Card {
  if (!isRecord(value)) throw new Error(`Expected ${label} to be an object`);
  return {
    id: asCardId(requiredString(value.id, `${label}.id`)),
    title: requiredString(value.title, `${label}.title`),
    position: requiredNumber(value.position, `${label}.position`),
  };
}

function parseColumn(value: unknown, label: string): Column {
  if (!isRecord(value)) throw new Error(`Expected ${label} to be an object`);
  if (!Array.isArray(value.cards)) throw new Error(`Expected ${label}.cards to be an array`);
  return {
    id: asColumnId(requiredString(value.id, `${label}.id`)),
    title: requiredString(value.title, `${label}.title`),
    position: requiredNumber(value.position, `${label}.position`),
    cards: byPosition(value.cards.map((card, index) => parseCard(card, `${label}.cards[${index}]`))),
  };
}

export function parseBoard(payload: unknown): Board {
  if (!isRecord(payload) || !isRecord(payload.board)) {
    throw new Error("Expected a board payload");
  }
  const board = payload.board;
  if (!Array.isArray(board.columns)) throw new Error("Expected board.columns to be an array");
  return {
    id: requiredString(board.id, "board.id"),
    title: requiredString(board.title, "board.title"),
    columns: byPosition(
      board.columns.map((column, index) => parseColumn(column, `board.columns[${index}]`)),
    ),
  };
}

export async function fetchBoard(signal: AbortSignal): Promise<Board> {
  const response = await fetch("/api/board", {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) throw new Error(`Board request failed (${response.status})`);
  return parseBoard(await response.json());
}

export async function postMove(move: PlannedMove, signal: AbortSignal): Promise<Board> {
  const response = await fetch("/api/moves", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      card_ids: move.cardIds,
      column_id: move.columnId,
      index: move.index,
    }),
    signal,
  });
  if (!response.ok) throw new Error(`Move failed (${response.status})`);
  return parseBoard(await response.json());
}
