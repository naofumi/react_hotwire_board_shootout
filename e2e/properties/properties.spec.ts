import { expect, test } from "@playwright/test";
import { propertiesPath } from "./helpers/app";
import { requireSlices } from "./helpers/expected";
import {
  SEED_ELLIPSE,
  SEED_RECTANGLE,
  SEED_RECTANGLE_B,
  SEED_TEXT,
  SMALL_DOCUMENT_ID,
  STRESS_DOCUMENT_ID,
  btn,
  clearSelection,
  clickShape,
  commitProp,
  dragShapeBy,
  draftPropEscape,
  expectDisabled,
  expectEnabled,
  expectGeometryFields,
  expectPanelMatchesStore,
  expectPropValue,
  expectSeedSmallDocument,
  focusCanvas,
  getPropertiesState,
  marqueeSelect,
  prop,
  propertiesCanvas,
  propertiesPanel,
  propertiesRoot,
  resizeByHandle,
  sectionText,
  selectShape,
  selectedShapeIds,
  selectionBoundsFromState,
  setPropertiesSelection,
  shapeById,
  waitForShapeGeometry,
} from "./helpers/properties";

test.describe.configure({ mode: "serial" });
test.use({ actionTimeout: 5_000 });

test.beforeEach(async ({ page }, testInfo) => {
  await page.goto(propertiesPath(testInfo, SMALL_DOCUMENT_ID));
  await expect(propertiesRoot(page)).toBeVisible();
  await expect(propertiesCanvas(page)).toBeVisible();
});

test("1. small seed renders 40 shapes with known rectangle, ellipse, and text", async ({
  page,
}) => {
  await expectSeedSmallDocument(page);
  await expect(propertiesPanel(page)).toBeVisible();
});

test("2. click select, shift-click Mixed fill, empty click clears and disables", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "live"]);

  await selectShape(page, SEED_RECTANGLE.id);
  await expectPropValue(page, "x", String(SEED_RECTANGLE.x));
  await expectPropValue(page, "y", String(SEED_RECTANGLE.y));
  await expectPropValue(page, "width", String(SEED_RECTANGLE.width));
  await expectPropValue(page, "height", String(SEED_RECTANGLE.height));
  await expectPropValue(page, "fill", SEED_RECTANGLE.fill);
  await expectPropValue(page, "rotation", String(SEED_RECTANGLE.rotation));
  await expectPropValue(page, "opacity", String(SEED_RECTANGLE.opacity));

  await clickShape(page, SEED_ELLIPSE.id, { modifiers: ["Shift"] });
  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveAttribute("data-selected", "true");
  await expect(shapeById(page, SEED_ELLIPSE.id)).toHaveAttribute("data-selected", "true");
  await expectPropValue(page, "fill", "Mixed");

  await clearSelection(page);
  expect(await selectedShapeIds(page)).toEqual([]);
  await expectPropValue(page, "x", "");
  await expectPropValue(page, "y", "");
  await expectPropValue(page, "width", "");
  await expectPropValue(page, "height", "");
  await expectDisabled(page, "x");
  await expectDisabled(page, "y");
  await expectDisabled(page, "width");
  await expectDisabled(page, "height");
});

test("3. marquee select intersects; panel matches selection", async ({ page }, testInfo) => {
  requireSlices(testInfo, ["core", "live", "sections"]);

  await marqueeSelect(page, { x: 30, y: 30 }, { x: 170, y: 130 });
  const ids = await selectedShapeIds(page);
  expect(ids).toContain(SEED_RECTANGLE.id);
  expect(ids).not.toContain(SEED_ELLIPSE.id);

  await expectPanelMatchesStore(page);
});

test("4. multi-select bounds in geometry fields; prop-x move; reload restores seed", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "live"]);

  await selectShape(page, SEED_RECTANGLE.id);
  await clickShape(page, SEED_RECTANGLE_B.id, { modifiers: ["Shift"] });

  const before = await getPropertiesState(page);
  const bounds = selectionBoundsFromState(before);
  if (!bounds) throw new Error("expected bounds");
  expect(SEED_RECTANGLE.x).not.toBe(SEED_RECTANGLE_B.x);
  await expectGeometryFields(page, bounds);
  await expectPropValue(page, "fill", "Mixed");
  await expectDisabled(page, "width");
  await expectDisabled(page, "height");

  const targetX = bounds.x + 25;
  await commitProp(page, "x", String(targetX));

  const after = await getPropertiesState(page);
  const afterBounds = selectionBoundsFromState(after);
  if (!afterBounds) throw new Error("expected bounds after move");
  expect(afterBounds.x).toBe(targetX);
  expect(afterBounds.y).toBe(bounds.y);
  expect(afterBounds.width).toBe(bounds.width);
  expect(afterBounds.height).toBe(bounds.height);

  const rect = after.shapes.find((shape) => shape.id === SEED_RECTANGLE.id);
  const other = after.shapes.find((shape) => shape.id === SEED_RECTANGLE_B.id);
  if (!rect || !other) throw new Error("missing shapes after move");
  expect(rect.x - other.x).toBe(SEED_RECTANGLE.x - SEED_RECTANGLE_B.x);
  expect(rect.y - other.y).toBe(SEED_RECTANGLE.y - SEED_RECTANGLE_B.y);
  await expectGeometryFields(page, afterBounds);
  await waitForShapeGeometry(page, SEED_RECTANGLE.id, { x: rect.x, y: rect.y });

  await page.reload();
  await expect(propertiesRoot(page)).toBeVisible();
  await expectSeedSmallDocument(page);
});

test("5. corner-radius visible for rectangles only", async ({ page }, testInfo) => {
  requireSlices(testInfo, ["core"]);

  await selectShape(page, SEED_RECTANGLE.id);
  await expect(prop(page, "corner-radius")).toBeVisible();
  await expectPropValue(page, "corner-radius", String(SEED_RECTANGLE.cornerRadius));

  await clickShape(page, SEED_ELLIPSE.id, { modifiers: ["Shift"] });
  await expect(prop(page, "corner-radius")).toBeHidden();
});

test("6. text section visible for text-only selection", async ({ page }, testInfo) => {
  requireSlices(testInfo, ["core", "sections"]);

  await selectShape(page, SEED_TEXT.id);
  await expect(sectionText(page)).toBeVisible();
  await expectPropValue(page, "text", SEED_TEXT.text);
  await expectPropValue(page, "font-size", String(SEED_TEXT.fontSize));
  await expectPropValue(page, "font-weight", String(SEED_TEXT.fontWeight));

  await selectShape(page, SEED_RECTANGLE.id);
  await expect(sectionText(page)).toBeHidden();
});

test("7. align/distribute enable with 2+; align-left updates bounds x", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "sections"]);

  await selectShape(page, SEED_RECTANGLE.id);
  await expectDisabled(page, "btn-align-left");
  await expectDisabled(page, "btn-align-center");
  await expectDisabled(page, "btn-align-right");
  await expectDisabled(page, "btn-align-top");
  await expectDisabled(page, "btn-align-middle");
  await expectDisabled(page, "btn-align-bottom");
  await expectDisabled(page, "btn-distribute-h");
  await expectDisabled(page, "btn-distribute-v");

  await clickShape(page, SEED_RECTANGLE_B.id, { modifiers: ["Shift"] });
  await expectEnabled(page, "btn-align-left");
  await expectEnabled(page, "btn-distribute-h");

  const before = await getPropertiesState(page);
  const bounds = selectionBoundsFromState(before);
  if (!bounds) throw new Error("expected bounds");

  await btn(page, "btn-align-left").click();

  const after = await getPropertiesState(page);
  for (const id of [SEED_RECTANGLE.id, SEED_RECTANGLE_B.id]) {
    const shape = after.shapes.find((entry) => entry.id === id);
    if (!shape) throw new Error(`missing ${id}`);
    expect(shape.x).toBe(bounds.x);
  }
  await expectPropValue(page, "x", String(bounds.x));
});

test("8. constraints disabled for mixed types; toggle writes both rectangles", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "sections"]);

  await selectShape(page, SEED_RECTANGLE.id);
  await clickShape(page, SEED_ELLIPSE.id, { modifiers: ["Shift"] });
  await expectDisabled(page, "constraint-left");
  await expectDisabled(page, "constraint-right");
  await expectDisabled(page, "constraint-top");
  await expectDisabled(page, "constraint-bottom");
  await expectDisabled(page, "constraint-center-h");
  await expectDisabled(page, "constraint-center-v");

  await selectShape(page, SEED_RECTANGLE.id);
  await clickShape(page, SEED_RECTANGLE_B.id, { modifiers: ["Shift"] });
  await expectEnabled(page, "constraint-left");

  await prop(page, "constraint-left").click();

  const state = await getPropertiesState(page);
  for (const id of [SEED_RECTANGLE.id, SEED_RECTANGLE_B.id]) {
    const shape = state.shapes.find((entry) => entry.id === id);
    if (!shape) throw new Error(`missing ${id}`);
    expect(shape.constraintLeft).toBe(true);
  }
});

test("9. drag multi-selection updates prop-x/prop-y every frame", async ({ page }, testInfo) => {
  requireSlices(testInfo, ["core", "live", "sections"]);

  await selectShape(page, SEED_RECTANGLE.id);
  await clickShape(page, SEED_RECTANGLE_B.id, { modifiers: ["Shift"] });

  const seenX = new Set<string>();
  const seenY = new Set<string>();

  await dragShapeBy(
    page,
    SEED_RECTANGLE.id,
    { x: 60, y: 40 },
    {
      steps: 12,
      onStep: async () => {
        const x = await readSafe(page, "x");
        const y = await readSafe(page, "y");
        if (x !== null) seenX.add(x);
        if (y !== null) seenY.add(y);

        const state = await getPropertiesState(page);
        const fill = await readSafe(page, "fill");
        if (fill === null) return;
        const expectedFill = state.shapes
          .filter((shape) => state.selectedIds.includes(shape.id))
          .map((shape) => shape.fill);
        const unique = new Set(expectedFill);
        if (fill !== (unique.size === 1 ? [...unique][0] : "Mixed")) {
          throw new Error(`prop-fill drifted from store during drag: ${fill}`);
        }
      },
    },
  );

  expect(seenX.size).toBeGreaterThanOrEqual(3);
  expect(seenY.size).toBeGreaterThanOrEqual(3);

  const state = await getPropertiesState(page);
  const bounds = selectionBoundsFromState(state);
  if (!bounds) throw new Error("expected bounds");
  await expectGeometryFields(page, bounds);
  await expectPanelMatchesStore(page);
});

test("10. resize single rectangle updates prop-width/prop-height during gesture", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "live"]);

  await selectShape(page, SEED_RECTANGLE.id);
  const seenWidth = new Set<string>();
  const seenHeight = new Set<string>();

  await resizeByHandle(
    page,
    "se",
    { x: 40, y: 30 },
    {
      steps: 10,
      onStep: async () => {
        const width = await readSafe(page, "width");
        const height = await readSafe(page, "height");
        if (width !== null) seenWidth.add(width);
        if (height !== null) seenHeight.add(height);
      },
    },
  );

  expect(seenWidth.size).toBeGreaterThanOrEqual(2);
  expect(seenHeight.size).toBeGreaterThanOrEqual(2);

  const state = await getPropertiesState(page);
  const shape = state.shapes.find((entry) => entry.id === SEED_RECTANGLE.id);
  if (!shape) throw new Error("missing rectangle");
  await expectPropValue(page, "width", String(shape.width));
  await expectPropValue(page, "height", String(shape.height));
  await expectPropValue(page, "x", String(shape.x));
  await expectPropValue(page, "y", String(shape.y));
});

test("11. Escape restores draft; Enter commits opacity and focuses canvas", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "live"]);

  await selectShape(page, SEED_RECTANGLE.id);
  await draftPropEscape(page, "fill", "#abcdef");
  await expectPropValue(page, "fill", SEED_RECTANGLE.fill);
  await expect(propertiesCanvas(page)).toBeFocused();

  await commitProp(page, "opacity", "0.5");
  const state = await getPropertiesState(page);
  const shape = state.shapes.find((entry) => entry.id === SEED_RECTANGLE.id);
  if (!shape) throw new Error("missing rectangle");
  expect(shape.opacity).toBe(0.5);
  await expectPropValue(page, "opacity", "0.5");
  await expect(propertiesCanvas(page)).toBeFocused();
});

test("12. select-all via test hook settles panel to store rules", async ({ page }, testInfo) => {
  requireSlices(testInfo, ["core", "live", "sections"]);

  const state = await getPropertiesState(page);
  await setPropertiesSelection(
    page,
    state.shapes.map((shape) => shape.id),
  );
  await expect
    .poll(async () => (await getPropertiesState(page)).selectedIds.length)
    .toBe(state.shapes.length);

  await expectPanelMatchesStore(page);
});

test("13. empty selection: align, distribute, and field commits are no-ops", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "sections"]);

  await clearSelection(page);
  const before = await getPropertiesState(page);

  page.on("pageerror", (error) => {
    throw error;
  });

  await btn(page, "btn-align-left").click({ force: true });
  await btn(page, "btn-distribute-h").click({ force: true });
  await prop(page, "x").click({ force: true });
  await page.keyboard.type("999");
  await page.keyboard.press("Enter");

  const after = await getPropertiesState(page);
  expect(after.shapes).toEqual(before.shapes);
  expect(after.selectedIds).toEqual([]);
});

test("14. stress document: select 50 and drag; panel tracks bounds", async ({
  page,
}, testInfo) => {
  requireSlices(testInfo, ["core", "live", "sections"]);

  await page.goto(propertiesPath(testInfo, STRESS_DOCUMENT_ID));
  await expect(propertiesRoot(page)).toBeVisible();

  const state = await getPropertiesState(page);
  expect(state.shapes.length).toBeGreaterThanOrEqual(50);
  const ids = state.shapes.slice(0, 50).map((shape) => shape.id);
  await setPropertiesSelection(page, ids);
  await expect
    .poll(async () => (await getPropertiesState(page)).selectedIds.length)
    .toBe(50);

  const anchor = ids[0];
  await dragShapeBy(page, anchor, { x: 30, y: 20 }, { steps: 8 });

  const after = await getPropertiesState(page);
  const bounds = selectionBoundsFromState(after);
  if (!bounds) throw new Error("expected bounds");
  await expectGeometryFields(page, bounds);
  await expectPanelMatchesStore(page);
});

async function readSafe(
  page: import("@playwright/test").Page,
  name: "x" | "y" | "width" | "height" | "fill",
): Promise<string | null> {
  try {
    const field = prop(page, name);
    if (!(await field.count())) return null;
    return await field.inputValue();
  } catch {
    return null;
  }
}
