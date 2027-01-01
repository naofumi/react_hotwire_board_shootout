import { expect, type Locator, type Page } from "@playwright/test";

export const SMALL_DOCUMENT_ID = "1";
export const STRESS_DOCUMENT_ID = "2";
export const SMALL_SHAPE_COUNT = 40;
export const STRESS_SHAPE_COUNT = 500;

export const SEED_RECTANGLE = {
  id: "1",
  type: "rectangle",
  x: 40,
  y: 40,
  width: 120,
  height: 80,
  rotation: 0,
  cornerRadius: 8,
  fill: "#e11d48",
  fillOpacity: 1,
  stroke: "#881337",
  strokeWidth: 2,
  strokeOpacity: 1,
  opacity: 1,
} as const;

export const SEED_ELLIPSE = {
  id: "2",
  type: "ellipse",
  x: 200,
  y: 40,
  width: 100,
  height: 100,
  rotation: 15,
  fill: "#2563eb",
  fillOpacity: 1,
  stroke: "#1e3a8a",
  strokeWidth: 2,
  strokeOpacity: 1,
  opacity: 1,
} as const;

export const SEED_TEXT = {
  id: "3",
  type: "text",
  x: 40,
  y: 160,
  width: 160,
  height: 32,
  rotation: 0,
  fill: "#111827",
  text: "Properties Alpha",
  fontSize: 18,
  fontWeight: 700,
  textAlign: "left",
} as const;

export const SEED_RECTANGLE_B = {
  id: "4",
  type: "rectangle",
  x: 220,
  y: 180,
  width: 90,
  height: 60,
  rotation: 0,
  cornerRadius: 0,
  fill: "#16a34a",
} as const;

export const SEED_RECTANGLE_C = {
  id: "5",
  type: "rectangle",
  x: 40,
  y: 240,
  width: 70,
  height: 50,
  rotation: 30,
  cornerRadius: 4,
  fill: "#e11d48",
} as const;

export type PropertiesShape = {
  id: string;
  type: "rectangle" | "ellipse" | "text";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  cornerRadius: number;
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  strokeOpacity: number;
  opacity: number;
  constraintLeft: boolean;
  constraintRight: boolean;
  constraintTop: boolean;
  constraintBottom: boolean;
  constraintCenterH: boolean;
  constraintCenterV: boolean;
  text: string;
  fontSize: number;
  fontWeight: number;
  textAlign: "left" | "center" | "right";
  zIndex: number;
};

export type PropertiesState = {
  shapes: PropertiesShape[];
  selectedIds: string[];
};

export type Bounds = { x: number; y: number; width: number; height: number };

declare global {
  interface Window {
    getPropertiesStateForTest?: () => PropertiesState;
    setPropertiesSelectionForTest?: (ids: string[]) => void;
  }
}

export type GeometryProp = "x" | "y" | "width" | "height" | "rotation" | "corner-radius";
export type AppearanceProp =
  | "fill"
  | "fill-opacity"
  | "stroke"
  | "stroke-width"
  | "stroke-opacity"
  | "opacity";
export type ConstraintProp =
  | "constraint-left"
  | "constraint-right"
  | "constraint-top"
  | "constraint-bottom"
  | "constraint-center-h"
  | "constraint-center-v";
export type TextProp = "text" | "font-size" | "font-weight";
export type PropName = GeometryProp | AppearanceProp | ConstraintProp | TextProp;

export function propertiesRoot(page: Page): Locator {
  return page.getByTestId("properties-root");
}

export function propertiesCanvas(page: Page): Locator {
  return page.getByTestId("properties-canvas");
}

export function propertiesPanel(page: Page): Locator {
  return page.getByTestId("properties-panel");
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

export function prop(page: Page, name: PropName): Locator {
  return page.getByTestId(`prop-${name}`);
}

export function sectionText(page: Page): Locator {
  return page.getByTestId("section-text");
}

export function sectionConstraints(page: Page): Locator {
  return page.getByTestId("section-constraints");
}

export function btn(page: Page, name: string): Locator {
  return page.getByTestId(name);
}

export async function getPropertiesState(page: Page): Promise<PropertiesState> {
  return page.evaluate(() => {
    if (typeof window.getPropertiesStateForTest !== "function") {
      throw new Error("window.getPropertiesStateForTest is not defined");
    }
    return window.getPropertiesStateForTest();
  });
}

export async function setPropertiesSelection(page: Page, ids: string[]): Promise<void> {
  await page.evaluate((selectedIds) => {
    if (typeof window.setPropertiesSelectionForTest !== "function") {
      throw new Error("window.setPropertiesSelectionForTest is not defined");
    }
    window.setPropertiesSelectionForTest(selectedIds);
  }, ids);
}

export function selectionBoundsFromState(state: PropertiesState): Bounds | null {
  if (state.selectedIds.length === 0) return null;
  const selected = new Set(state.selectedIds);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = false;
  for (const shape of state.shapes) {
    if (!selected.has(shape.id)) continue;
    found = true;
    minX = Math.min(minX, shape.x);
    minY = Math.min(minY, shape.y);
    maxX = Math.max(maxX, shape.x + shape.width);
    maxY = Math.max(maxY, shape.y + shape.height);
  }
  if (!found) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function mixedOrEqual(
  values: readonly (string | number | boolean)[],
): string | number | boolean | "Mixed" | "" {
  if (values.length === 0) return "";
  const first = values[0];
  return values.every((value) => value === first) ? first : "Mixed";
}

export async function expectSeedSmallDocument(page: Page): Promise<void> {
  await expect(propertiesRoot(page)).toBeVisible();
  await expect(propertiesCanvas(page)).toBeVisible();
  await expect(shapes(page)).toHaveCount(SMALL_SHAPE_COUNT);

  const state = await getPropertiesState(page);
  expect(state.shapes).toHaveLength(SMALL_SHAPE_COUNT);
  expect(state.selectedIds).toEqual([]);

  const rectangle = state.shapes.find((shape) => shape.id === SEED_RECTANGLE.id);
  const ellipse = state.shapes.find((shape) => shape.id === SEED_ELLIPSE.id);
  const text = state.shapes.find((shape) => shape.id === SEED_TEXT.id);
  if (!rectangle || !ellipse || !text) throw new Error("missing seed fixtures in store");

  expect(rectangle).toMatchObject(SEED_RECTANGLE);
  expect(ellipse).toMatchObject(SEED_ELLIPSE);
  expect(text).toMatchObject(SEED_TEXT);

  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveAttribute("data-shape-type", "rectangle");
  await expect(shapeById(page, SEED_ELLIPSE.id)).toHaveAttribute("data-shape-type", "ellipse");
  await expect(shapeById(page, SEED_TEXT.id)).toHaveAttribute("data-shape-type", "text");

  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveAttribute("x", String(SEED_RECTANGLE.x));
  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveAttribute("y", String(SEED_RECTANGLE.y));
  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveAttribute(
    "width",
    String(SEED_RECTANGLE.width),
  );
  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveAttribute(
    "height",
    String(SEED_RECTANGLE.height),
  );
  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveCSS("fill", "rgb(225, 29, 72)");

  await expect(shapeById(page, SEED_ELLIPSE.id)).toHaveAttribute(
    "cx",
    String(SEED_ELLIPSE.x + SEED_ELLIPSE.width / 2),
  );
  await expect(shapeById(page, SEED_ELLIPSE.id)).toHaveAttribute(
    "cy",
    String(SEED_ELLIPSE.y + SEED_ELLIPSE.height / 2),
  );
  await expect(shapeById(page, SEED_ELLIPSE.id)).toHaveCSS("fill", "rgb(37, 99, 235)");

  await expect(shapeById(page, SEED_TEXT.id)).toHaveText(SEED_TEXT.text);
}

export async function focusCanvas(page: Page): Promise<void> {
  await propertiesCanvas(page).click({ position: { x: 8, y: 8 } });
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
              const found = tryAt(rect.left + rect.width * fx, rect.top + rect.height * fy);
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

export async function selectedShapeIds(page: Page): Promise<string[]> {
  const state = await getPropertiesState(page);
  return state.selectedIds.slice();
}

export async function readPropValue(page: Page, name: PropName): Promise<string> {
  const field = prop(page, name);
  const tag = await field.evaluate((el) => el.tagName.toLowerCase());
  if (tag === "select") return field.inputValue();
  if (tag === "input") {
    const type = await field.getAttribute("type");
    if (type === "checkbox") {
      const mixed = await field.getAttribute("data-mixed");
      if (mixed === "true") return "Mixed";
      return (await field.isChecked()) ? "true" : "false";
    }
    return field.inputValue();
  }
  return (await field.textContent())?.trim() ?? "";
}

export async function expectPropValue(page: Page, name: PropName, value: string): Promise<void> {
  await expect.poll(() => readPropValue(page, name)).toBe(value);
}

export async function expectGeometryFields(
  page: Page,
  expected: { x: number; y: number; width: number; height: number },
): Promise<void> {
  await expectPropValue(page, "x", String(expected.x));
  await expectPropValue(page, "y", String(expected.y));
  await expectPropValue(page, "width", String(expected.width));
  await expectPropValue(page, "height", String(expected.height));
}

export async function expectDisabled(page: Page, name: PropName | string): Promise<void> {
  const target = name.startsWith("btn-") || name.startsWith("section-")
    ? page.getByTestId(name)
    : prop(page, name as PropName);
  await expect(target).toBeDisabled();
}

export async function expectEnabled(page: Page, name: PropName | string): Promise<void> {
  const target = name.startsWith("btn-") || name.startsWith("section-")
    ? page.getByTestId(name)
    : prop(page, name as PropName);
  await expect(target).toBeEnabled();
}

export async function commitProp(
  page: Page,
  name: PropName,
  value: string,
): Promise<void> {
  const field = prop(page, name);
  await field.click();
  const tag = await field.evaluate((el) => el.tagName.toLowerCase());
  if (tag === "select") {
    await field.selectOption(value);
    await field.press("Enter");
    return;
  }
  await field.fill(value);
  await field.press("Enter");
}

export async function draftPropEscape(
  page: Page,
  name: PropName,
  value: string,
): Promise<void> {
  const field = prop(page, name);
  await field.click();
  await field.fill(value);
  await field.press("Escape");
}

export async function marqueeSelect(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  options: { shift?: boolean } = {},
): Promise<void> {
  const box = await propertiesCanvas(page).boundingBox();
  if (!box) throw new Error("properties-canvas has no bounding box");
  const startX = box.x + from.x;
  const startY = box.y + from.y;
  const endX = box.x + to.x;
  const endY = box.y + to.y;

  if (options.shift) await page.keyboard.down("Shift");
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // Shared renderer hides a zero-size marquee; wait until the first drag move.
  await page.mouse.move(endX, endY, { steps: 12 });
  await expect(selectionBox(page)).toBeVisible();
  await page.mouse.up();
  if (options.shift) await page.keyboard.up("Shift");
  // SVG ignores the HTML hidden attribute for layout; Playwright still sees a
  // non-zero rect as visible, so assert the attribute the renderer sets.
  await expect(selectionBox(page)).toHaveAttribute("hidden", "");
}

export async function dragShapeBy(
  page: Page,
  shapeId: string,
  delta: { x: number; y: number },
  options: {
    steps?: number;
    onStep?: (page: Page, step: number) => Promise<void>;
  } = {},
): Promise<void> {
  const steps = options.steps ?? 10;
  const start = await shapeHitPoint(page, shapeId);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let step = 1; step <= steps; step += 1) {
    const x = start.x + (delta.x * step) / steps;
    const y = start.y + (delta.y * step) / steps;
    await page.mouse.move(x, y);
    if (options.onStep) await options.onStep(page, step);
  }
  await page.mouse.up();
}

export async function resizeByHandle(
  page: Page,
  handle: string,
  delta: { x: number; y: number },
  options: {
    steps?: number;
    onStep?: (page: Page, step: number) => Promise<void>;
  } = {},
): Promise<void> {
  const steps = options.steps ?? 10;
  const target = resizeHandle(page, handle);
  const box = await target.boundingBox();
  if (!box) throw new Error(`No bounding box for resize handle ${handle}`);
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  for (let step = 1; step <= steps; step += 1) {
    const x = startX + (delta.x * step) / steps;
    const y = startY + (delta.y * step) / steps;
    await page.mouse.move(x, y);
    if (options.onStep) await options.onStep(page, step);
  }
  await page.mouse.up();
}

export async function expectPanelMatchesStore(page: Page): Promise<void> {
  const state = await getPropertiesState(page);
  const selected = state.shapes.filter((shape) => state.selectedIds.includes(shape.id));

  if (selected.length === 0) {
    for (const name of ["x", "y", "width", "height", "rotation", "fill", "opacity"] as const) {
      await expectPropValue(page, name, "");
      await expectDisabled(page, name);
    }
    await expectDisabled(page, "btn-align-left");
    await expectDisabled(page, "btn-distribute-h");
    return;
  }

  const bounds = selectionBoundsFromState(state);
  if (!bounds) throw new Error("expected selection bounds");
  await expectGeometryFields(page, bounds);

  if (selected.length >= 2) {
    await expectDisabled(page, "width");
    await expectDisabled(page, "height");
    await expectEnabled(page, "btn-align-left");
    await expectEnabled(page, "btn-distribute-h");
  } else {
    await expectEnabled(page, "width");
    await expectEnabled(page, "height");
    await expectDisabled(page, "btn-align-left");
    await expectDisabled(page, "btn-distribute-h");
  }

  const fills = mixedOrEqual(selected.map((shape) => shape.fill));
  await expectPropValue(page, "fill", String(fills));

  const opacities = mixedOrEqual(selected.map((shape) => shape.opacity));
  await expectPropValue(page, "opacity", String(opacities));

  const rotations = mixedOrEqual(selected.map((shape) => shape.rotation));
  await expectPropValue(page, "rotation", String(rotations));

  const allRectangles = selected.every((shape) => shape.type === "rectangle");
  if (allRectangles) {
    await expect(prop(page, "corner-radius")).toBeVisible();
    const radii = mixedOrEqual(selected.map((shape) => shape.cornerRadius));
    await expectPropValue(page, "corner-radius", String(radii));
  } else {
    await expect(prop(page, "corner-radius")).toBeHidden();
  }

  const allText = selected.every((shape) => shape.type === "text");
  if (allText) {
    await expect(sectionText(page)).toBeVisible();
  } else {
    await expect(sectionText(page)).toBeHidden();
  }

  const sameType = selected.every((shape) => shape.type === selected[0].type);
  if (sameType) {
    await expectEnabled(page, "constraint-left");
  } else {
    await expectDisabled(page, "constraint-left");
  }
}

export async function waitForShapeGeometry(
  page: Page,
  shapeId: string,
  expected: Partial<Pick<PropertiesShape, "x" | "y" | "width" | "height">>,
): Promise<void> {
  await expect
    .poll(async () => {
      const state = await getPropertiesState(page);
      const shape = state.shapes.find((entry) => entry.id === shapeId);
      if (!shape) return null;
      return {
        x: shape.x,
        y: shape.y,
        width: shape.width,
        height: shape.height,
      };
    })
    .toMatchObject(expected);
}
