import { expect, type Locator, type Page } from "@playwright/test";

export const SEED_COLUMNS = ["Todo", "Doing", "Done", "Icebox"] as const;

export const SEED_CARDS: Record<(typeof SEED_COLUMNS)[number], readonly string[]> = {
  Todo: ["Alpha", "Bravo", "Charlie", "Delta"],
  Doing: ["Echo", "Foxtrot", "Golf"],
  Done: ["Hotel", "India"],
  Icebox: [],
};

export function board(page: Page): Locator {
  return page.getByTestId("board");
}

export function columns(page: Page): Locator {
  return page.getByTestId("column");
}

export function column(page: Page, name: string): Locator {
  return columns(page).filter({ hasText: name }).first();
}

export function cardsIn(columnLocator: Locator): Locator {
  return columnLocator.getByTestId("card");
}

export function card(page: Page, title: string): Locator {
  return page.getByTestId("card").filter({ hasText: title }).first();
}

export function errorBanner(page: Page): Locator {
  return page.getByTestId("error-banner");
}

export function cardDetail(page: Page): Locator {
  return page.getByTestId("card-detail");
}

export async function cardTitlesInColumn(page: Page, name: string): Promise<string[]> {
  const nodes = cardsIn(column(page, name));
  const count = await nodes.count();
  const titles: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const text = (await nodes.nth(i).innerText()).trim();
    titles.push(text.split("\n")[0]?.trim() ?? "");
  }
  return titles;
}

export async function expectSeedBoard(page: Page): Promise<void> {
  await expect(board(page)).toBeVisible();
  await expect(columns(page)).toHaveCount(SEED_COLUMNS.length);

  for (let i = 0; i < SEED_COLUMNS.length; i += 1) {
    const name = SEED_COLUMNS[i];
    await expect(columns(page).nth(i)).toContainText(name);
    await expect(cardsIn(columns(page).nth(i))).toHaveCount(SEED_CARDS[name].length);
    expect(await cardTitlesInColumn(page, name)).toEqual([...SEED_CARDS[name]]);
  }
}

export async function focusCard(page: Page, title: string): Promise<Locator> {
  const target = card(page, title);
  await target.click();
  await expect(cardDetail(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cardDetail(page)).toBeHidden();
  await expect(target).toHaveAttribute("data-focused", "true");
  return target;
}

export async function openCardDetailByClick(page: Page, title: string): Promise<void> {
  await card(page, title).click();
  await expect(cardDetail(page)).toBeVisible();
  await expect(page.getByTestId("card-detail-title")).toContainText(title);
}

export async function dragCardToColumn(
  page: Page,
  cardTitle: string,
  columnName: string,
): Promise<void> {
  await card(page, cardTitle).dragTo(column(page, columnName));
}

export async function dragCardBefore(
  page: Page,
  cardTitle: string,
  beforeTitle: string,
): Promise<void> {
  const source = card(page, cardTitle);
  const target = card(page, beforeTitle);
  const box = await target.boundingBox();
  if (!box) throw new Error(`No bounding box for card ${beforeTitle}`);
  await source.dragTo(target, {
    targetPosition: { x: box.width / 2, y: Math.max(4, box.height * 0.2) },
  });
}

export async function readCardId(page: Page, title: string): Promise<string> {
  const id = await card(page, title).getAttribute("data-card-id");
  if (!id) throw new Error(`Missing data-card-id on card ${title}`);
  return id;
}

export async function readColumnId(page: Page, name: string): Promise<string> {
  const id = await column(page, name).getAttribute("data-column-id");
  if (!id) throw new Error(`Missing data-column-id on column ${name}`);
  return id;
}
