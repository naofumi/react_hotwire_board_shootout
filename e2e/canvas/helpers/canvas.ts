import { expect, type Locator, type Page } from "@playwright/test";

// Stable seed ids and fixture geometry the shared-backend PR must honor.
export const SMALL_DOCUMENT_ID = "1";
export const STRESS_DOCUMENT_ID = "2";
export const SMALL_SHAPE_COUNT = 200;

export const SEED_RECTANGLE = {
  id: "1",
  type: "rectangle",
  x: 100,
  y: 100,
  width: 120,
  height: 80,
} as const;

export const SEED_ELLIPSE = {
  id: "2",
  type: "ellipse",
  x: 280,
  y: 100,
  width: 100,
  height: 100,
} as const;

export const SEED_TEXT = {
  id: "3",
  type: "text",
  x: 100,
  y: 240,
  text: "Label Alpha",
} as const;

export const SEED_NEAR_RECTANGLE = {
  id: "4",
  type: "rectangle",
  x: 140,
  y: 140,
  width: 60,
  height: 50,
} as const;

declare global {
  interface Window {
    setCanvasZoomForTest?: (level: number) => void;
  }
}

export function canvasRoot(page: Page): Locator {
  return page.getByTestId("canvas-root");
}

export function canvasViewport(page: Page): Locator {
  return page.getByTestId("canvas-viewport");
}

export function canvasScene(page: Page): Locator {
  return page.getByTestId("canvas-scene");
}

export function shapes(page: Page): Locator {
  return page.getByTestId("shape");
}

export function shapeById(page: Page, shapeId: string): Locator {
  return page.locator(`[data-testid="shape"][data-shape-id="${shapeId}"]`);
}

export function selectionBox(page: Page): Locator {
  return page.getByTestId("selection-box");
}

export function resizeHandle(page: Page, handle: string): Locator {
  return page.locator(`[data-testid="resize-handle"][data-handle="${handle}"]`);
}

export function layersPanel(page: Page): Locator {
  return page.getByTestId("layers-panel");
}

export function layerRows(page: Page): Locator {
  return page.getByTestId("layer-row");
}

export function layerRow(page: Page, shapeId: string): Locator {
  return page.locator(`[data-testid="layer-row"][data-shape-id="${shapeId}"]`);
}

export function propertiesPanel(page: Page): Locator {
  return page.getByTestId("properties-panel");
}

export function prop(page: Page, name: "x" | "y" | "width" | "height" | "text"): Locator {
  return page.getByTestId(`prop-${name}`);
}

export function errorBanner(page: Page): Locator {
  return page.getByTestId("error-banner");
}

export async function expectSeedSmallDocument(page: Page): Promise<void> {
  await expect(canvasRoot(page)).toBeVisible();
  await expect(shapes(page)).toHaveCount(SMALL_SHAPE_COUNT);

  const rectangle = shapeById(page, SEED_RECTANGLE.id);
  const ellipse = shapeById(page, SEED_ELLIPSE.id);
  const text = shapeById(page, SEED_TEXT.id);

  await expect(rectangle).toHaveAttribute("data-shape-type", "rectangle");
  await expect(ellipse).toHaveAttribute("data-shape-type", "ellipse");
  await expect(text).toHaveAttribute("data-shape-type", "text");

  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x,
    y: SEED_RECTANGLE.y,
    width: SEED_RECTANGLE.width,
    height: SEED_RECTANGLE.height,
  });

  await selectShape(page, SEED_ELLIPSE.id);
  await expectGeometry(page, {
    x: SEED_ELLIPSE.x,
    y: SEED_ELLIPSE.y,
    width: SEED_ELLIPSE.width,
    height: SEED_ELLIPSE.height,
  });

  await selectShape(page, SEED_TEXT.id);
  await expect(prop(page, "text")).toHaveValue(SEED_TEXT.text);
  await expect(prop(page, "x")).toHaveValue(String(SEED_TEXT.x));
  await expect(prop(page, "y")).toHaveValue(String(SEED_TEXT.y));
}

export async function focusCanvas(page: Page): Promise<void> {
  await canvasViewport(page).click({ position: { x: 8, y: 8 } });
}

export async function shapeHitPoint(
  page: Page,
  shapeId: string,
): Promise<{ x: number; y: number }> {
  let point: { x: number; y: number } | null = null;
  await expect
    .poll(
      async () => {
        point = await page.evaluate((id) => {
          const el = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`);
          if (!(el instanceof Element)) return null;
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return null;

          const belongs = (node: Element | null): boolean => {
            if (!node) return false;
            const shape = node.closest('[data-testid="shape"]');
            return shape?.getAttribute("data-shape-id") === id;
          };

          const tryAt = (x: number, y: number): { x: number; y: number } | null =>
            belongs(document.elementFromPoint(x, y)) ? { x, y } : null;

          const fractions = [0.2, 0.35, 0.5, 0.65, 0.8];
          for (const fy of fractions) {
            for (const fx of fractions) {
              const found = tryAt(
                rect.left + rect.width * fx,
                rect.top + rect.height * fy,
              );
              if (found) return found;
            }
          }

          const step = Math.max(2, Math.floor(Math.min(rect.width, rect.height) / 20));
          for (let y = rect.top + 1; y < rect.bottom; y += step) {
            for (let x = rect.left + 1; x < rect.right; x += step) {
              const found = tryAt(x, y);
              if (found) return found;
            }
          }
          return null;
        }, shapeId);
        return point;
      },
      { timeout: 5_000 },
    )
    .not.toBeNull();
  if (!point) throw new Error(`No unoccluded hit point for shape ${shapeId}`);
  return point;
}

export async function clickShape(
  page: Page,
  shapeId: string,
  options: { modifiers?: "Shift"[] } = {},
): Promise<void> {
  const point = await shapeHitPoint(page, shapeId);
  const modifiers = options.modifiers ?? [];
  for (const modifier of modifiers) await page.keyboard.down(modifier);
  try {
    await page.mouse.click(point.x, point.y);
  } finally {
    for (const modifier of [...modifiers].reverse()) await page.keyboard.up(modifier);
  }
}

export async function selectShape(page: Page, shapeId: string): Promise<void> {
  await clickShape(page, shapeId);
  await expect(shapeById(page, shapeId)).toHaveAttribute("data-selected", "true");
}

export async function clearSelection(page: Page): Promise<void> {
  await focusCanvas(page);
  await expect(page.locator('[data-testid="shape"][data-selected="true"]')).toHaveCount(0);
}

export async function readPropNumber(
  page: Page,
  name: "x" | "y" | "width" | "height",
): Promise<number> {
  const value = await prop(page, name).inputValue();
  const parsed = Number(value);
  if (Number.isNaN(parsed)) throw new Error(`prop-${name} is not a number: ${value}`);
  return parsed;
}

export async function readGeometry(
  page: Page,
): Promise<{ x: number; y: number; width: number; height: number }> {
  return {
    x: await readPropNumber(page, "x"),
    y: await readPropNumber(page, "y"),
    width: await readPropNumber(page, "width"),
    height: await readPropNumber(page, "height"),
  };
}

export async function expectGeometry(
  page: Page,
  expected: { x: number; y: number; width?: number; height?: number },
): Promise<void> {
  await expect.poll(() => readPropNumber(page, "x")).toBe(expected.x);
  await expect.poll(() => readPropNumber(page, "y")).toBe(expected.y);
  if (expected.width !== undefined) {
    await expect.poll(() => readPropNumber(page, "width")).toBe(expected.width);
  }
  if (expected.height !== undefined) {
    await expect.poll(() => readPropNumber(page, "height")).toBe(expected.height);
  }
}

export async function commitProp(
  page: Page,
  name: "x" | "y" | "width" | "height" | "text",
  value: string,
): Promise<void> {
  const field = prop(page, name);
  await field.click();
  await field.fill(value);
  await field.press("Enter");
}

export async function setCanvasZoomForTest(page: Page, level: number): Promise<void> {
  await page.evaluate((zoom) => {
    if (typeof window.setCanvasZoomForTest !== "function") {
      throw new Error("window.setCanvasZoomForTest is not defined");
    }
    window.setCanvasZoomForTest(zoom);
  }, level);
}

export async function panBy(
  page: Page,
  delta: { x: number; y: number },
): Promise<void> {
  const box = await canvasViewport(page).boundingBox();
  if (!box) throw new Error("canvas-viewport has no bounding box");
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(startX + delta.x, startY + delta.y, { steps: 8 });
  await page.mouse.up({ button: "middle" });
}

export async function dragShapeBy(
  page: Page,
  shapeId: string,
  delta: { x: number; y: number },
): Promise<void> {
  const start = await shapeHitPoint(page, shapeId);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + delta.x, start.y + delta.y, { steps: 10 });
  await page.mouse.up();
}

export async function resizeByHandle(
  page: Page,
  handle: string,
  delta: { x: number; y: number },
): Promise<void> {
  const target = resizeHandle(page, handle);
  const box = await target.boundingBox();
  if (!box) throw new Error(`No bounding box for resize handle ${handle}`);
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + delta.x, startY + delta.y, { steps: 10 });
  await page.mouse.up();
}

export async function marqueeSelect(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  options: { shift?: boolean } = {},
): Promise<void> {
  const box = await canvasViewport(page).boundingBox();
  if (!box) throw new Error("canvas-viewport has no bounding box");
  const startX = box.x + from.x;
  const startY = box.y + from.y;
  const endX = box.x + to.x;
  const endY = box.y + to.y;

  if (options.shift) await page.keyboard.down("Shift");
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await expect(selectionBox(page)).toBeVisible();
  await page.mouse.move(endX, endY, { steps: 12 });
  await page.mouse.up();
  if (options.shift) await page.keyboard.up("Shift");
  await expect(selectionBox(page)).toBeHidden();
}

export async function layerOrderIds(page: Page): Promise<string[]> {
  const rows = layerRows(page);
  const count = await rows.count();
  const ids: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = await rows.nth(i).getAttribute("data-shape-id");
    if (!id) throw new Error(`layer-row ${i} missing data-shape-id`);
    ids.push(id);
  }
  return ids;
}

export async function selectedShapeIds(page: Page): Promise<string[]> {
  const selected = page.locator('[data-testid="shape"][data-selected="true"]');
  const count = await selected.count();
  const ids: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = await selected.nth(i).getAttribute("data-shape-id");
    if (!id) throw new Error(`selected shape ${i} missing data-shape-id`);
    ids.push(id);
  }
  return ids;
}

export async function createRectangle(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  await page.getByTestId("tool-rectangle").click();
  const box = await canvasViewport(page).boundingBox();
  if (!box) throw new Error("canvas-viewport has no bounding box");
  await page.mouse.move(box.x + from.x, box.y + from.y);
  await page.mouse.down();
  await page.mouse.move(box.x + to.x, box.y + to.y, { steps: 8 });
  await page.mouse.up();
  await page.getByTestId("tool-select").click();
}

export async function createTextAt(
  page: Page,
  point: { x: number; y: number },
): Promise<void> {
  await page.getByTestId("tool-text").click();
  const box = await canvasViewport(page).boundingBox();
  if (!box) throw new Error("canvas-viewport has no bounding box");
  await page.mouse.click(box.x + point.x, box.y + point.y);
}
