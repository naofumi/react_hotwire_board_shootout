declare const cardIdBrand: unique symbol;
declare const columnIdBrand: unique symbol;

export type CardId = string & { readonly [cardIdBrand]: "CardId" };
export type ColumnId = string & { readonly [columnIdBrand]: "ColumnId" };

export type Card = {
  readonly id: CardId;
  readonly title: string;
  readonly position: number;
};

export type Column = {
  readonly id: ColumnId;
  readonly title: string;
  readonly position: number;
  readonly cards: readonly Card[];
};

export type Board = {
  readonly id: string;
  readonly title: string;
  readonly columns: readonly Column[];
};

export type FocusTarget =
  | { readonly kind: "card"; readonly cardId: CardId }
  | { readonly kind: "column"; readonly columnId: ColumnId; readonly index: number };

export function asCardId(value: string): CardId {
  if (value.length === 0) throw new Error("Card id is empty");
  return value as CardId;
}

export function asColumnId(value: string): ColumnId {
  if (value.length === 0) throw new Error("Column id is empty");
  return value as ColumnId;
}
