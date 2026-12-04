import { expect, test } from "@playwright/test";
import { appPrefix, boardPath, cardPath } from "./helpers/app";
import {
  board,
  card,
  cardDetail,
  cardTitlesInColumn,
  column,
  dragCardBefore,
  dragCardToColumn,
  errorBanner,
  expectSeedBoard,
  focusCard,
  openCardDetailByClick,
  readCardId,
  readColumnId,
  SEED_CARDS,
} from "./helpers/board";
import {
  holdMutations,
  moveCardViaBackend,
  resetBoard,
  withForceMoveError,
} from "./helpers/network";

const DRAG_NOT_BUILT = "Drag is not built";
const KEYBOARD_NOT_BUILT = "Keyboard move, focus, and selection are not built";
const OPTIMISTIC_NOT_BUILT = "Optimistic move and rollback are not built";
const REDRAW_NOT_BUILT = "Redrawing the board from the server after a client move is not built";

test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }, testInfo) => {
  await resetBoard(page);
  await page.goto(boardPath(testInfo));
  await expect(board(page)).toBeVisible();
});

test("1. seed renders four columns with seed card order", async ({ page }) => {
  await expectSeedBoard(page);
  await expect(column(page, "Icebox").getByTestId("card")).toHaveCount(0);
});

test("2. drag card to another column and persist across reload", async ({ page }) => {
  test.fail(true, DRAG_NOT_BUILT);
  await dragCardToColumn(page, "Alpha", "Doing");
  await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual([
    "Bravo",
    "Charlie",
    "Delta",
  ]);
  await expect.poll(() => cardTitlesInColumn(page, "Doing")).toEqual([
    "Alpha",
    "Echo",
    "Foxtrot",
    "Golf",
  ]);

  await page.reload();
  await expect(board(page)).toBeVisible();
  expect(await cardTitlesInColumn(page, "Todo")).toEqual(["Bravo", "Charlie", "Delta"]);
  expect(await cardTitlesInColumn(page, "Doing")).toEqual([
    "Alpha",
    "Echo",
    "Foxtrot",
    "Golf",
  ]);
});

test("3. drag to reorder inside a column and persist across reload", async ({ page }) => {
  test.fail(true, DRAG_NOT_BUILT);
  await dragCardBefore(page, "Delta", "Alpha");
  await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual([
    "Delta",
    "Alpha",
    "Bravo",
    "Charlie",
  ]);

  await page.reload();
  await expect(board(page)).toBeVisible();
  expect(await cardTitlesInColumn(page, "Todo")).toEqual([
    "Delta",
    "Alpha",
    "Bravo",
    "Charlie",
  ]);
});

test("4. drag a card onto the empty column", async ({ page }) => {
  test.fail(true, DRAG_NOT_BUILT);
  await dragCardToColumn(page, "Charlie", "Icebox");
  await expect.poll(() => cardTitlesInColumn(page, "Icebox")).toEqual(["Charlie"]);
  await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual([
    "Alpha",
    "Bravo",
    "Delta",
  ]);
});

test("5. keyboard-move one card to the next column and keep focus", async ({ page }) => {
  test.fail(test.info().project.name === "hotwire", KEYBOARD_NOT_BUILT);
  await focusCard(page, "Alpha");
  await page.keyboard.press("ControlOrMeta+ArrowRight");

  await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual([
    "Bravo",
    "Charlie",
    "Delta",
  ]);
  await expect.poll(() => cardTitlesInColumn(page, "Doing")).toEqual([
    "Alpha",
    "Echo",
    "Foxtrot",
    "Golf",
  ]);
  await expect(card(page, "Alpha")).toHaveAttribute("data-focused", "true");
});

test("6. multi-select with x then bulk keyboard-move keeps selection", async ({ page }) => {
  test.fail(test.info().project.name === "hotwire", KEYBOARD_NOT_BUILT);
  await focusCard(page, "Alpha");
  await page.keyboard.press("x");
  await expect(card(page, "Alpha")).toHaveAttribute("data-selected", "true");

  await page.keyboard.press("ArrowDown");
  await expect(card(page, "Bravo")).toHaveAttribute("data-focused", "true");
  await page.keyboard.press("x");
  await expect(card(page, "Bravo")).toHaveAttribute("data-selected", "true");

  await page.keyboard.press("ControlOrMeta+ArrowRight");

  await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual(["Charlie", "Delta"]);
  await expect.poll(() => cardTitlesInColumn(page, "Doing")).toEqual([
    "Alpha",
    "Bravo",
    "Echo",
    "Foxtrot",
    "Golf",
  ]);
  await expect(card(page, "Alpha")).toHaveAttribute("data-selected", "true");
  await expect(card(page, "Bravo")).toHaveAttribute("data-selected", "true");
});

test("7. card detail opens from click, URL, Escape, and close control", async ({
  page,
}, testInfo) => {
  const prefix = appPrefix(testInfo);
  const cardId = await readCardId(page, "Echo");

  await openCardDetailByClick(page, "Echo");
  await expect(page).toHaveURL(new RegExp(`${prefix}/cards/${cardId}$`));

  await page.keyboard.press("Escape");
  await expect(cardDetail(page)).toBeHidden();
  await expect(card(page, "Echo")).toHaveAttribute("data-focused", "true");

  await openCardDetailByClick(page, "Echo");
  await page.getByTestId("card-detail-close").click();
  await expect(cardDetail(page)).toBeHidden();
  await expect(card(page, "Echo")).toHaveAttribute("data-focused", "true");

  await page.goto(cardPath(testInfo, cardId));
  await expect(board(page)).toBeVisible();
  await expect(cardDetail(page)).toBeVisible();
  await expect(page.getByTestId("card-detail-title")).toContainText("Echo");
});

test("8. forced move error rolls back and shows dismissible banner", async ({ page }) => {
  test.fail(test.info().project.name === "hotwire", OPTIMISTIC_NOT_BUILT);
  const beforeTodo = await cardTitlesInColumn(page, "Todo");
  const beforeDoing = await cardTitlesInColumn(page, "Doing");

  await focusCard(page, "Alpha");
  await withForceMoveError(page, async () => {
    await page.keyboard.press("ControlOrMeta+ArrowRight");
  });

  await expect(errorBanner(page)).toBeVisible();
  expect(await cardTitlesInColumn(page, "Todo")).toEqual(beforeTodo);
  expect(await cardTitlesInColumn(page, "Doing")).toEqual(beforeDoing);

  await page.keyboard.press("Escape");
  await expect(errorBanner(page)).toBeHidden();

  await focusCard(page, "Alpha");
  await page.keyboard.press("ControlOrMeta+ArrowRight");
  await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual([
    "Bravo",
    "Charlie",
    "Delta",
  ]);
  await expect.poll(() => cardTitlesInColumn(page, "Doing")).toEqual([
    "Alpha",
    "Echo",
    "Foxtrot",
    "Golf",
  ]);
  await expect(errorBanner(page)).toBeHidden();
});

test("9a. three in-flight moves all succeed and persist in order", async ({ page }) => {
  test.fail(test.info().project.name === "hotwire", OPTIMISTIC_NOT_BUILT);
  const gate = await holdMutations(page);
  try {
    await focusCard(page, "Alpha");
    await page.keyboard.press("ControlOrMeta+ArrowRight");
    await focusCard(page, "Bravo");
    await page.keyboard.press("ControlOrMeta+ArrowRight");
    await focusCard(page, "Charlie");
    await page.keyboard.press("ControlOrMeta+ArrowRight");

    await expect.poll(() => gate.held()).toBe(3);
    await gate.releaseAll();

    await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual(["Delta"]);
    await expect.poll(() => cardTitlesInColumn(page, "Doing")).toEqual([
      "Charlie",
      "Bravo",
      "Alpha",
      "Echo",
      "Foxtrot",
      "Golf",
    ]);
  } finally {
    await gate.dispose();
  }
});

test("9b. second in-flight move fails; later optimistic moves are dropped", async ({
  page,
}) => {
  test.fail(test.info().project.name === "hotwire", OPTIMISTIC_NOT_BUILT);
  const failGate = await holdMutations(page, { failAt: 1 });
  try {
    await focusCard(page, "Alpha");
    await page.keyboard.press("ControlOrMeta+ArrowRight");
    await focusCard(page, "Bravo");
    await page.keyboard.press("ControlOrMeta+ArrowRight");
    await focusCard(page, "Charlie");
    await page.keyboard.press("ControlOrMeta+ArrowRight");

    await expect.poll(() => failGate.held()).toBe(3);
    await failGate.releaseAll();

    await expect(errorBanner(page)).toBeVisible();
    await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual([
      "Bravo",
      "Charlie",
      "Delta",
    ]);
    await expect.poll(() => cardTitlesInColumn(page, "Doing")).toEqual([
      "Alpha",
      "Echo",
      "Foxtrot",
      "Golf",
    ]);
  } finally {
    await failGate.dispose();
  }
});

test("10. backend move while open is visible after the next successful client move", async ({
  page,
}) => {
  test.fail(test.info().project.name === "hotwire", REDRAW_NOT_BUILT);
  const cardId = await readCardId(page, "Hotel");
  const iceboxId = await readColumnId(page, "Icebox");

  await moveCardViaBackend(page, {
    card_id: cardId,
    column_id: iceboxId,
    index: 0,
  });

  expect(await cardTitlesInColumn(page, "Done")).toEqual([...SEED_CARDS.Done]);
  expect(await cardTitlesInColumn(page, "Icebox")).toEqual([]);

  await focusCard(page, "Alpha");
  await page.keyboard.press("ControlOrMeta+ArrowDown");

  await expect.poll(() => cardTitlesInColumn(page, "Icebox")).toEqual(["Hotel"]);
  await expect.poll(() => cardTitlesInColumn(page, "Done")).toEqual(["India"]);
  await expect.poll(() => cardTitlesInColumn(page, "Todo")).toEqual([
    "Bravo",
    "Alpha",
    "Charlie",
    "Delta",
  ]);
});

test("11. focus empty column; Escape clears selection when detail is closed", async ({
  page,
}) => {
  test.fail(test.info().project.name === "hotwire", KEYBOARD_NOT_BUILT);
  await focusCard(page, "India");
  await page.keyboard.press("ArrowRight");
  await expect(column(page, "Icebox")).toBeFocused();

  await focusCard(page, "Alpha");
  await page.keyboard.press("x");
  await focusCard(page, "Bravo");
  await page.keyboard.press("x");
  await expect(card(page, "Alpha")).toHaveAttribute("data-selected", "true");
  await expect(card(page, "Bravo")).toHaveAttribute("data-selected", "true");

  await page.keyboard.press("Escape");
  await expect(card(page, "Alpha")).toHaveAttribute("data-selected", "false");
  await expect(card(page, "Bravo")).toHaveAttribute("data-selected", "false");
  await expect(cardDetail(page)).toBeHidden();
});
