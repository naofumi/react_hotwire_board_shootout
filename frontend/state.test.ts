import { describe, expect, it } from "vitest";
import { boardReducer, initialBoardState, keyAction, visibleBoard, type BoardState, type KeyInput } from "./state";
import { asCardId, asColumnId, type Board } from "./types";

const columns = [
  ["Todo", ["Alpha", "Bravo", "Charlie", "Delta"]],
  ["Doing", ["Echo", "Foxtrot", "Golf"]],
  ["Done", ["Hotel", "India"]],
  ["Icebox", []],
] as const;

function layout(spec: readonly (readonly [string, readonly string[]])[]): Board {
  return {
    id: "board",
    title: "Round one",
    columns: spec.map(([title, cards], position) => ({
      id: asColumnId(title),
      title,
      position,
      cards: cards.map((cardTitle, index) => ({
        id: asCardId(cardTitle),
        title: cardTitle,
        position: index,
      })),
    })),
  };
}

function titles(state: BoardState): Record<string, string[]> {
  const board = visibleBoard(state);
  if (!board) throw new Error("missing board");
  return Object.fromEntries(board.columns.map((column) => [column.title, column.cards.map((card) => card.title)]));
}

function seed(): BoardState {
  return boardReducer(initialBoardState, { type: "replaceBoard", board: layout(columns) });
}

function press(
  state: BoardState,
  key: string,
  options: { ctrl?: boolean; meta?: boolean; alt?: boolean; shift?: boolean; detailOpen?: boolean } = {},
): { state: BoardState; handled: boolean } {
  const input: KeyInput = {
    key,
    ctrl: options.ctrl ?? false,
    meta: options.meta ?? false,
    alt: options.alt ?? false,
    shift: options.shift ?? false,
    detailOpen: options.detailOpen ?? false,
  };
  const result = keyAction(state, input);
  if (!result.handled || !result.action) return { state, handled: result.handled };
  return { state: boardReducer(state, result.action), handled: true };
}

function focusCard(state: BoardState, title: string): BoardState {
  let next = state;
  const board = visibleBoard(next);
  if (!board) throw new Error("missing board");
  const card = board.columns.flatMap((column) => column.cards).find((item) => item.title === title);
  if (!card) throw new Error(`missing ${title}`);
  next = boardReducer(next, { type: "focus", target: { kind: "card", cardId: card.id } });
  return next;
}

function select(state: BoardState, title: string): BoardState {
  return press(focusCard(state, title), "x").state;
}

describe("keyboard focus", () => {
  it("moves down and up inside a column and stays at the ends", () => {
    let state = focusCard(seed(), "Alpha");
    state = press(state, "ArrowDown").state;
    expect(state.focus).toEqual({ kind: "card", cardId: asCardId("Bravo") });
    state = press(state, "ArrowUp").state;
    expect(state.focus).toEqual({ kind: "card", cardId: asCardId("Alpha") });
    expect(press(state, "ArrowUp").handled).toBe(false);
    expect(state.focus).toEqual({ kind: "card", cardId: asCardId("Alpha") });
  });

  it("moves to the same index in the next column", () => {
    const state = press(focusCard(seed(), "Golf"), "ArrowLeft").state;
    expect(state.focus).toEqual({ kind: "card", cardId: asCardId("Charlie") });
  });

  it("focuses an empty column and returns to the same card", () => {
    let state = press(focusCard(seed(), "India"), "ArrowRight").state;
    expect(state.focus).toEqual({ kind: "column", columnId: asColumnId("Icebox"), index: 1 });
    expect(press(state, "ArrowDown").handled).toBe(false);
    state = press(state, "ArrowLeft").state;
    expect(state.focus).toEqual({ kind: "card", cardId: asCardId("India") });
  });

  it("lands on the last card when the next column is shorter", () => {
    const state = press(focusCard(seed(), "Golf"), "ArrowRight").state;
    expect(state.focus).toEqual({ kind: "card", cardId: asCardId("India") });
  });

  it("does not treat shift+arrow as focus movement", () => {
    const state = focusCard(seed(), "Alpha");
    expect(press(state, "ArrowDown", { shift: true }).handled).toBe(false);
  });
});

describe("selection", () => {
  it("toggles the focused card with x and clears it with Escape", () => {
    let state = select(select(seed(), "Alpha"), "Bravo");
    expect(state.selectedIds.has(asCardId("Alpha"))).toBe(true);
    expect(state.selectedIds.has(asCardId("Bravo"))).toBe(true);
    state = press(state, "x").state;
    expect(state.selectedIds.has(asCardId("Bravo"))).toBe(false);
    state = press(state, "Escape").state;
    expect(state.selectedIds.size).toBe(0);
    expect(state.error).toBeNull();
  });

  it("leaves selection in place while the detail is open", () => {
    const state = select(seed(), "Alpha");
    const result = press(state, "Escape", { detailOpen: true });
    expect(result.handled).toBe(false);
    expect(result.state.selectedIds.has(asCardId("Alpha"))).toBe(true);
  });

  it("ignores x when a column is focused", () => {
    const state = press(focusCard(seed(), "India"), "ArrowRight").state;
    expect(press(state, "x").handled).toBe(false);
  });
});

describe("keyboard moves", () => {
  it("moves the focused card to the same index in the next column", () => {
    const state = press(focusCard(seed(), "Alpha"), "ArrowRight", { ctrl: true }).state;
    expect(titles(state)).toMatchObject({
      Todo: ["Bravo", "Charlie", "Delta"],
      Doing: ["Alpha", "Echo", "Foxtrot", "Golf"],
    });
    expect(state.focus).toEqual({ kind: "card", cardId: asCardId("Alpha") });
    expect(state.pending).toHaveLength(1);
    expect(state.pending[0]).toMatchObject({ cardIds: [asCardId("Alpha")], index: 0 });
  });

  it("moves every selected card in visual order and keeps the selection", () => {
    let state = select(select(seed(), "Bravo"), "Alpha");
    state = press(state, "ArrowRight", { meta: true }).state;
    expect(titles(state).Todo).toEqual(["Charlie", "Delta"]);
    expect(titles(state).Doing).toEqual(["Alpha", "Bravo", "Echo", "Foxtrot", "Golf"]);
    expect(state.selectedIds.has(asCardId("Alpha"))).toBe(true);
    expect(state.selectedIds.has(asCardId("Bravo"))).toBe(true);
    expect(state.pending[0]?.cardIds).toEqual([asCardId("Alpha"), asCardId("Bravo")]);
  });

  it("reorders a card down inside its column", () => {
    const state = press(focusCard(seed(), "Alpha"), "ArrowDown", { ctrl: true }).state;
    expect(titles(state).Todo).toEqual(["Bravo", "Alpha", "Charlie", "Delta"]);
  });

  it("moves a selected block down one slot", () => {
    const state = press(select(select(seed(), "Alpha"), "Bravo"), "ArrowDown", { ctrl: true }).state;
    expect(titles(state).Todo).toEqual(["Charlie", "Alpha", "Bravo", "Delta"]);
  });

  it("does not send a move that would leave the order unchanged", () => {
    const state = focusCard(seed(), "Alpha");
    const result = press(state, "ArrowUp", { ctrl: true });
    expect(result.handled).toBe(true);
    expect(result.state.pending).toHaveLength(0);
    expect(titles(result.state).Todo).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
  });

  it("chains three right moves before any response", () => {
    let state = focusCard(seed(), "Alpha");
    state = press(state, "ArrowRight", { ctrl: true }).state;
    state = press(focusCard(state, "Bravo"), "ArrowRight", { ctrl: true }).state;
    state = press(focusCard(state, "Charlie"), "ArrowRight", { ctrl: true }).state;
    expect(titles(state).Todo).toEqual(["Delta"]);
    expect(titles(state).Doing).toEqual(["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]);
    expect(state.pending.map((move) => move.id)).toEqual([1, 2, 3]);
  });
});

describe("optimistic queue", () => {
  it("keeps later optimistic moves when an earlier response arrives", () => {
    let state = focusCard(seed(), "Alpha");
    state = press(state, "ArrowRight", { ctrl: true }).state;
    state = press(focusCard(state, "Bravo"), "ArrowRight", { ctrl: true }).state;
    const afterFirst = layout([
      ["Todo", ["Bravo", "Charlie", "Delta"]],
      ["Doing", ["Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["Hotel", "India"]],
      ["Icebox", []],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: 1, board: afterFirst });
    expect(titles(state).Doing).toEqual(["Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]);
    expect(state.pending.map((move) => move.id)).toEqual([2]);
  });

  it("rolls back to the last successful board and drops later moves", () => {
    let state = focusCard(seed(), "Alpha");
    state = press(state, "ArrowRight", { ctrl: true }).state;
    state = press(focusCard(state, "Bravo"), "ArrowRight", { ctrl: true }).state;
    state = press(focusCard(state, "Charlie"), "ArrowRight", { ctrl: true }).state;
    const afterFirst = layout([
      ["Todo", ["Bravo", "Charlie", "Delta"]],
      ["Doing", ["Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["Hotel", "India"]],
      ["Icebox", []],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: 1, board: afterFirst });
    state = boardReducer(state, { type: "moveFailed", id: 2 });
    state = boardReducer(state, { type: "moveSucceeded", id: 3, board: layout(columns) });
    expect(state.error).toEqual({ moveId: 2 });
    expect(state.pending).toHaveLength(0);
    expect(titles(state).Todo).toEqual(["Bravo", "Charlie", "Delta"]);
    expect(titles(state).Doing).toEqual(["Alpha", "Echo", "Foxtrot", "Golf"]);
  });

  it("keeps the banner when an earlier move succeeds after a later one failed", () => {
    let state = focusCard(seed(), "Alpha");
    state = press(state, "ArrowRight", { ctrl: true }).state;
    state = press(focusCard(state, "Bravo"), "ArrowRight", { ctrl: true }).state;
    state = boardReducer(state, { type: "moveFailed", id: 2 });
    expect(titles(state).Doing).toEqual(["Alpha", "Echo", "Foxtrot", "Golf"]);
    const afterFirst = layout([
      ["Todo", ["Bravo", "Charlie", "Delta"]],
      ["Doing", ["Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["Hotel", "India"]],
      ["Icebox", []],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: 1, board: afterFirst });
    expect(state.error).toEqual({ moveId: 2 });
    expect(titles(state).Todo).toEqual(["Bravo", "Charlie", "Delta"]);
    state = press(state, "Escape").state;
    expect(state.error).toBeNull();
  });

  it("replaces the board with the server result, including changes from elsewhere", () => {
    let state = press(focusCard(seed(), "Alpha"), "ArrowDown", { ctrl: true }).state;
    expect(titles(state).Icebox).toEqual([]);
    const server = layout([
      ["Todo", ["Bravo", "Alpha", "Charlie", "Delta"]],
      ["Doing", ["Echo", "Foxtrot", "Golf"]],
      ["Done", ["India"]],
      ["Icebox", ["Hotel"]],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: state.pending[0].id, board: server });
    expect(titles(state)).toEqual({
      Todo: ["Bravo", "Alpha", "Charlie", "Delta"],
      Doing: ["Echo", "Foxtrot", "Golf"],
      Done: ["India"],
      Icebox: ["Hotel"],
    });
    expect(state.pending).toHaveLength(0);
  });

  it("clears the banner on the next successful move", () => {
    let state = press(focusCard(seed(), "Alpha"), "ArrowRight", { ctrl: true }).state;
    state = boardReducer(state, { type: "moveFailed", id: 1 });
    expect(state.error).toEqual({ moveId: 1 });
    expect(titles(state).Todo).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
    state = press(focusCard(state, "Alpha"), "ArrowRight", { ctrl: true }).state;
    const moved = layout([
      ["Todo", ["Bravo", "Charlie", "Delta"]],
      ["Doing", ["Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["Hotel", "India"]],
      ["Icebox", []],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: state.pending[0].id, board: moved });
    expect(state.error).toBeNull();
    expect(titles(state).Doing[0]).toBe("Alpha");
  });

  it("ignores a load while a move is in flight", () => {
    let state = press(focusCard(seed(), "Alpha"), "ArrowDown", { ctrl: true }).state;
    state = boardReducer(state, { type: "replaceBoard", board: layout(columns) });
    expect(titles(state).Todo).toEqual(["Bravo", "Alpha", "Charlie", "Delta"]);
  });
});

function drag(state: BoardState, title: string, columnTitle: string, index: number): BoardState {
  return boardReducer(state, {
    type: "previewDrag",
    place: { cardId: asCardId(title), columnId: asColumnId(columnTitle), index },
  });
}

describe("drag", () => {
  it("shows the drop slot before the server responds and keeps it after commit", () => {
    const preview = drag(seed(), "Alpha", "Doing", 1);
    expect(titles(preview).Doing).toEqual(["Echo", "Alpha", "Foxtrot", "Golf"]);

    const committed = boardReducer(preview, { type: "commitDrag" });
    expect(committed.drag).toBeNull();
    expect(committed.pending.map((move) => move.id)).toEqual([1]);
    expect(titles(committed).Doing).toEqual(["Echo", "Alpha", "Foxtrot", "Golf"]);
  });

  it("does not queue a move when the card is dropped where it already sits", () => {
    const committed = boardReducer(drag(seed(), "Bravo", "Todo", 1), { type: "commitDrag" });
    expect(committed.pending).toEqual([]);
    expect(titles(committed).Todo).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
  });

  it("stores a later drag response until the earlier one arrives, then uses the server board", () => {
    const seeded = seed();
    let state = seeded;
    for (const title of ["Alpha", "Bravo", "Charlie"]) {
      state = boardReducer(drag(state, title, "Doing", 0), { type: "commitDrag" });
    }
    expect(titles(state).Doing).toEqual(["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]);

    const afterThree = layout([
      ["Todo", ["Delta"]],
      ["Doing", ["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["India"]],
      ["Icebox", ["Hotel"]],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: 3, board: afterThree });
    expect(state.serverBoard).toBe(seeded.serverBoard);
    expect(titles(state).Icebox).toEqual([]);

    const afterFirst = layout([
      ["Todo", ["Bravo", "Charlie", "Delta"]],
      ["Doing", ["Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["Hotel", "India"]],
      ["Icebox", []],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: 1, board: afterFirst });
    expect(state.pending.map((move) => move.id)).toEqual([2, 3]);
    expect(titles(state).Doing).toEqual(["Charlie", "Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]);

    const afterSecond = layout([
      ["Todo", ["Charlie", "Delta"]],
      ["Doing", ["Bravo", "Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["Hotel", "India"]],
      ["Icebox", []],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: 2, board: afterSecond });
    expect(state.pending).toEqual([]);
    expect(titles(state).Icebox).toEqual(["Hotel"]);
    expect(titles(state).Todo).toEqual(["Delta"]);
  });

  it("rolls back to the last success and ignores a dropped drag that responds later", () => {
    let state = seed();
    for (const title of ["Alpha", "Bravo", "Charlie"]) {
      state = boardReducer(drag(state, title, "Doing", 0), { type: "commitDrag" });
    }
    const afterFirst = layout([
      ["Todo", ["Bravo", "Charlie", "Delta"]],
      ["Doing", ["Alpha", "Echo", "Foxtrot", "Golf"]],
      ["Done", ["Hotel", "India"]],
      ["Icebox", []],
    ]);
    state = boardReducer(state, { type: "moveSucceeded", id: 1, board: afterFirst });
    state = boardReducer(state, { type: "moveFailed", id: 2 });
    state = boardReducer(state, {
      type: "moveSucceeded",
      id: 3,
      board: layout(columns),
    });

    expect(state.error).toEqual({ moveId: 2 });
    expect(state.pending).toEqual([]);
    expect(titles(state).Todo).toEqual(["Bravo", "Charlie", "Delta"]);
    expect(titles(state).Doing).toEqual(["Alpha", "Echo", "Foxtrot", "Golf"]);
  });
});
