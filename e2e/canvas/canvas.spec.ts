import { expect, test } from "@playwright/test";
import { canvasPath } from "./helpers/app";
import {
  canvasRoot,
  clearSelection,
  clickShape,
  commitProp,
  createRectangle,
  createTextAt,
  dragShapeBy,
  errorBanner,
  expectGeometry,
  expectSeedSmallDocument,
  focusCanvas,
  layerOrderIds,
  layerRow,
  layersPanel,
  marqueeSelect,
  panBy,
  prop,
  propertiesPanel,
  readGeometry,
  resizeByHandle,
  resizeHandle,
  SEED_ELLIPSE,
  SEED_NEAR_RECTANGLE,
  SEED_RECTANGLE,
  SEED_TEXT,
  selectShape,
  selectedShapeIds,
  setCanvasZoomForTest,
  shapeById,
  shapes,
  SMALL_DOCUMENT_ID,
  STRESS_DOCUMENT_ID,
} from "./helpers/canvas";
import {
  fetchCanvasDocument,
  holdMutations,
  resetCanvas,
  waitForPersistedSaveSeq,
  waitForPersistedShape,
  waitForPersistedShapeCount,
  withForceSaveError,
} from "./helpers/network";
import { CANVAS_NOT_BUILT, failUnless } from "./helpers/expected";

test.describe.configure({ mode: "serial" });
// Fail blocked actions before the test timeout, which test.fail does not absorb.
test.use({ actionTimeout: 5_000 });

test.beforeEach(async ({ page }, testInfo) => {
  await resetCanvas(page);
  await page.goto(canvasPath(testInfo, SMALL_DOCUMENT_ID));
});

test("1. small seed renders 200 shapes with known rectangle, ellipse, and text", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expectSeedSmallDocument(page);
});

test("2. pan then zoom leaves document coordinates; reload resets camera", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, SEED_RECTANGLE.id);
  const before = await readGeometry(page);
  const beforeBox = await shapeById(page, SEED_RECTANGLE.id).boundingBox();
  if (!beforeBox) throw new Error("missing rectangle box");

  await panBy(page, { x: 80, y: 40 });
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, before);

  await setCanvasZoomForTest(page, 2);
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, before);
  const zoomedBox = await shapeById(page, SEED_RECTANGLE.id).boundingBox();
  if (!zoomedBox) throw new Error("missing zoomed rectangle box");
  expect(zoomedBox.width).toBeGreaterThan(beforeBox.width);

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, before);
  const afterReloadBox = await shapeById(page, SEED_RECTANGLE.id).boundingBox();
  if (!afterReloadBox) throw new Error("missing reloaded rectangle box");
  expect(afterReloadBox.x).toBeCloseTo(beforeBox.x, 0);
  expect(afterReloadBox.y).toBeCloseTo(beforeBox.y, 0);
  expect(afterReloadBox.width).toBeCloseTo(beforeBox.width, 0);
});

test("3. click select, shift-click add, empty click clears; panels match", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  await selectShape(page, SEED_RECTANGLE.id);
  await expect(layerRow(page, SEED_RECTANGLE.id)).toHaveAttribute("data-selected", "true");
  await expect(propertiesPanel(page)).toBeVisible();
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x,
    y: SEED_RECTANGLE.y,
    width: SEED_RECTANGLE.width,
    height: SEED_RECTANGLE.height,
  });

  await clickShape(page, SEED_ELLIPSE.id, { modifiers: ["Shift"] });
  await expect(shapeById(page, SEED_RECTANGLE.id)).toHaveAttribute("data-selected", "true");
  await expect(shapeById(page, SEED_ELLIPSE.id)).toHaveAttribute("data-selected", "true");
  await expect(layerRow(page, SEED_RECTANGLE.id)).toHaveAttribute("data-selected", "true");
  await expect(layerRow(page, SEED_ELLIPSE.id)).toHaveAttribute("data-selected", "true");

  await clearSelection(page);
  expect(await selectedShapeIds(page)).toEqual([]);
  await expect(layerRow(page, SEED_RECTANGLE.id)).toHaveAttribute("data-selected", "false");
  await expect(layerRow(page, SEED_ELLIPSE.id)).toHaveAttribute("data-selected", "false");
});

test("4. marquee select intersects; shift-marquee unions; empty marquee keeps selection", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  await marqueeSelect(page, { x: 90, y: 90 }, { x: 220, y: 200 });
  const marqueeIds = await selectedShapeIds(page);
  expect(marqueeIds).toContain(SEED_RECTANGLE.id);
  expect(marqueeIds).toContain(SEED_NEAR_RECTANGLE.id);

  await clearSelection(page);
  await selectShape(page, SEED_TEXT.id);
  await marqueeSelect(page, { x: 90, y: 90 }, { x: 220, y: 200 }, { shift: true });
  const unionIds = await selectedShapeIds(page);
  expect(unionIds).toContain(SEED_TEXT.id);
  expect(unionIds).toContain(SEED_RECTANGLE.id);

  await selectShape(page, SEED_ELLIPSE.id);
  await marqueeSelect(page, { x: 8, y: 8 }, { x: 24, y: 24 });
  expect(await selectedShapeIds(page)).toEqual([SEED_ELLIPSE.id]);
});

test("5. drag one shape and many shapes; relative offsets and persistence", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  await selectShape(page, SEED_RECTANGLE.id);
  await dragShapeBy(page, SEED_RECTANGLE.id, { x: 40, y: 20 });
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 40,
    y: SEED_RECTANGLE.y + 20,
    width: SEED_RECTANGLE.width,
    height: SEED_RECTANGLE.height,
  });
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, SEED_RECTANGLE.id, {
    x: SEED_RECTANGLE.x + 40,
    y: SEED_RECTANGLE.y + 20,
  });

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 40,
    y: SEED_RECTANGLE.y + 20,
    width: SEED_RECTANGLE.width,
    height: SEED_RECTANGLE.height,
  });

  await clickShape(page, SEED_ELLIPSE.id, { modifiers: ["Shift"] });
  await dragShapeBy(page, SEED_RECTANGLE.id, { x: 10, y: -10 });

  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 50,
    y: SEED_RECTANGLE.y + 10,
  });
  await selectShape(page, SEED_ELLIPSE.id);
  await expectGeometry(page, {
    x: SEED_ELLIPSE.x + 10,
    y: SEED_ELLIPSE.y - 10,
  });
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, SEED_RECTANGLE.id, {
    x: SEED_RECTANGLE.x + 50,
    y: SEED_RECTANGLE.y + 10,
  });
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, SEED_ELLIPSE.id, {
    x: SEED_ELLIPSE.x + 10,
    y: SEED_ELLIPSE.y - 10,
  });

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 50,
    y: SEED_RECTANGLE.y + 10,
  });
  await selectShape(page, SEED_ELLIPSE.id);
  await expectGeometry(page, {
    x: SEED_ELLIPSE.x + 10,
    y: SEED_ELLIPSE.y - 10,
  });
});

test("6. resize single rectangle by handle; no handles for multi-select", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  await selectShape(page, SEED_RECTANGLE.id);
  await expect(resizeHandle(page, "se")).toBeVisible();
  await resizeByHandle(page, "se", { x: 30, y: 20 });
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x,
    y: SEED_RECTANGLE.y,
    width: SEED_RECTANGLE.width + 30,
    height: SEED_RECTANGLE.height + 20,
  });
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, SEED_RECTANGLE.id, {
    width: SEED_RECTANGLE.width + 30,
    height: SEED_RECTANGLE.height + 20,
  });

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x,
    y: SEED_RECTANGLE.y,
    width: SEED_RECTANGLE.width + 30,
    height: SEED_RECTANGLE.height + 20,
  });

  await clickShape(page, SEED_ELLIPSE.id, { modifiers: ["Shift"] });
  await expect(page.getByTestId("resize-handle")).toHaveCount(0);
});

test("7. arrow nudge and Shift+Arrow nudge persist", async ({ page }, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  await selectShape(page, SEED_RECTANGLE.id);
  await focusCanvas(page);
  await selectShape(page, SEED_RECTANGLE.id);
  await page.keyboard.press("ArrowRight");
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 1,
    y: SEED_RECTANGLE.y,
  });

  await page.keyboard.press("Shift+ArrowDown");
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 1,
    y: SEED_RECTANGLE.y + 10,
  });
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, SEED_RECTANGLE.id, {
    x: SEED_RECTANGLE.x + 1,
    y: SEED_RECTANGLE.y + 10,
  });

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 1,
    y: SEED_RECTANGLE.y + 10,
  });
});

test("8. layers click selects; prop-x commits; prop-text focus blocks delete hotkey", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();
  await expect(layersPanel(page)).toBeVisible();

  await layerRow(page, SEED_ELLIPSE.id).click();
  await expect(shapeById(page, SEED_ELLIPSE.id)).toHaveAttribute("data-selected", "true");

  await selectShape(page, SEED_RECTANGLE.id);
  await commitProp(page, "x", String(SEED_RECTANGLE.x + 15));
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 15, y: SEED_RECTANGLE.y });
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, SEED_RECTANGLE.id, {
    x: SEED_RECTANGLE.x + 15,
    y: SEED_RECTANGLE.y,
  });

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, SEED_RECTANGLE.id);
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 15, y: SEED_RECTANGLE.y });

  await selectShape(page, SEED_TEXT.id);
  await prop(page, "text").click();
  await page.keyboard.press("Delete");
  await expect(shapeById(page, SEED_TEXT.id)).toBeVisible();
  await expect(prop(page, "text")).toBeFocused();
});

test("9. z-order, duplicate offset 10,10, and delete", async ({ page }, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  const beforeOrder = await layerOrderIds(page);
  expect(beforeOrder.length).toBeGreaterThan(1);
  // Layers list topmost first. Use the bottommost shape so bring-forward always moves it.
  const targetId = beforeOrder[beforeOrder.length - 1]!;
  const targetIndex = beforeOrder.length - 1;

  await selectShape(page, targetId);
  await page.getByTestId("btn-bring-forward").click();
  const afterForward = await layerOrderIds(page);
  expect(afterForward.indexOf(targetId)).toBeLessThan(targetIndex);

  await page.getByTestId("btn-send-backward").click();
  expect(await layerOrderIds(page)).toEqual(beforeOrder);

  await selectShape(page, SEED_RECTANGLE.id);
  const countBefore = await shapes(page).count();
  await page.getByTestId("btn-duplicate").click();
  await expect(shapes(page)).toHaveCount(countBefore + 1);
  const duplicatedIds = await selectedShapeIds(page);
  expect(duplicatedIds).toHaveLength(1);
  expect(duplicatedIds[0]).not.toBe(SEED_RECTANGLE.id);
  await expectGeometry(page, {
    x: SEED_RECTANGLE.x + 10,
    y: SEED_RECTANGLE.y + 10,
    width: SEED_RECTANGLE.width,
    height: SEED_RECTANGLE.height,
  });

  await page.getByTestId("btn-delete").click();
  await expect(shapes(page)).toHaveCount(countBefore);
  expect(await selectedShapeIds(page)).toEqual([]);
});

test("10. undo/redo reverse a move; one drag is one step; nudges undo one at a time", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  await selectShape(page, SEED_RECTANGLE.id);
  await dragShapeBy(page, SEED_RECTANGLE.id, { x: 25, y: 0 });
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 25, y: SEED_RECTANGLE.y });

  await page.getByTestId("btn-undo").click();
  await expectGeometry(page, { x: SEED_RECTANGLE.x, y: SEED_RECTANGLE.y });
  await page.getByTestId("btn-redo").click();
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 25, y: SEED_RECTANGLE.y });

  await page.getByTestId("btn-undo").click();
  await focusCanvas(page);
  await selectShape(page, SEED_RECTANGLE.id);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 3, y: SEED_RECTANGLE.y });

  await page.keyboard.press("ControlOrMeta+Z");
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 2, y: SEED_RECTANGLE.y });
  await page.keyboard.press("ControlOrMeta+Z");
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 1, y: SEED_RECTANGLE.y });
  await page.keyboard.press("ControlOrMeta+Z");
  await expectGeometry(page, { x: SEED_RECTANGLE.x, y: SEED_RECTANGLE.y });
});

test("11. forced save error rolls back move and shows dismissible banner", async ({
  page,
}) => {
  test.fail(true, CANVAS_NOT_BUILT);
  await expect(canvasRoot(page)).toBeVisible();

  await selectShape(page, SEED_RECTANGLE.id);
  await withForceSaveError(page, async () => {
    await dragShapeBy(page, SEED_RECTANGLE.id, { x: 40, y: 0 });
  });

  await expect(errorBanner(page)).toBeVisible();
  await expectGeometry(page, { x: SEED_RECTANGLE.x, y: SEED_RECTANGLE.y });

  await page.keyboard.press("Escape");
  await expect(errorBanner(page)).toBeHidden();

  await dragShapeBy(page, SEED_RECTANGLE.id, { x: 40, y: 0 });
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 40, y: SEED_RECTANGLE.y });
  await expect(errorBanner(page)).toBeHidden();
});

test("12a. three in-flight saves all succeed and persist in order", async ({ page }, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  const beforeDoc = await fetchCanvasDocument(page, SMALL_DOCUMENT_ID);
  const gate = await holdMutations(page);
  try {
    await selectShape(page, SEED_RECTANGLE.id);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");

    await expect.poll(() => gate.held()).toBe(3);
    await gate.releaseAll();

    await expectGeometry(page, { x: SEED_RECTANGLE.x + 3, y: SEED_RECTANGLE.y });
    await waitForPersistedSaveSeq(page, SMALL_DOCUMENT_ID, beforeDoc.save_seq + 3);
    await waitForPersistedShape(page, SMALL_DOCUMENT_ID, SEED_RECTANGLE.id, {
      x: SEED_RECTANGLE.x + 3,
      y: SEED_RECTANGLE.y,
    });
    await page.reload();
    await expect(canvasRoot(page)).toBeVisible();
    await selectShape(page, SEED_RECTANGLE.id);
    await expectGeometry(page, { x: SEED_RECTANGLE.x + 3, y: SEED_RECTANGLE.y });
  } finally {
    await gate.dispose();
  }
});

test("12b. second in-flight save fails; later optimistic save is dropped", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  const failGate = await holdMutations(page, { failAt: 1 });
  try {
    await selectShape(page, SEED_RECTANGLE.id);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");

    await expect.poll(() => failGate.held()).toBe(3);
    await failGate.releaseAll();

    await expect(errorBanner(page)).toBeVisible();
    await expectGeometry(page, { x: SEED_RECTANGLE.x + 1, y: SEED_RECTANGLE.y });
  } finally {
    await failGate.dispose();
  }
});

test("13. undo after rollback cannot revive the dropped third save", async ({ page }, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  const failGate = await holdMutations(page, { failAt: 1 });
  try {
    await selectShape(page, SEED_RECTANGLE.id);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => failGate.held()).toBe(3);
    await failGate.releaseAll();
    await expect(errorBanner(page)).toBeVisible();
    await expectGeometry(page, { x: SEED_RECTANGLE.x + 1, y: SEED_RECTANGLE.y });
  } finally {
    await failGate.dispose();
  }

  await page.keyboard.press("Escape");
  await page.getByTestId("btn-undo").click();
  await expectGeometry(page, { x: SEED_RECTANGLE.x, y: SEED_RECTANGLE.y });
  await page.getByTestId("btn-redo").click();
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 1, y: SEED_RECTANGLE.y });
  await page.getByTestId("btn-redo").click();
  await expectGeometry(page, { x: SEED_RECTANGLE.x + 1, y: SEED_RECTANGLE.y });
});

test("14. rapid repeated drags on stress document keep final geometry", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await page.goto(canvasPath(testInfo, STRESS_DOCUMENT_ID));
  await expect(canvasRoot(page)).toBeVisible();
  await expect(shapes(page)).toHaveCount(2000);

  const shapeId = await shapes(page).first().getAttribute("data-shape-id");
  if (!shapeId) throw new Error("stress document shape missing data-shape-id");
  await selectShape(page, shapeId);
  const before = await readGeometry(page);

  for (let i = 0; i < 8; i += 1) {
    await dragShapeBy(page, shapeId, { x: 5, y: 0 });
  }
  await expectGeometry(page, { x: before.x + 40, y: before.y });
  await waitForPersistedShape(page, STRESS_DOCUMENT_ID, shapeId, {
    x: before.x + 40,
    y: before.y,
  });

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await selectShape(page, shapeId);
  await expectGeometry(page, { x: before.x + 40, y: before.y });
});

test("15. empty selection actions are no-ops without error banner", async ({
  page,
}, testInfo) => {
  failUnless(testInfo, ["react", "hotwire"]);
  await expect(canvasRoot(page)).toBeVisible();

  await clearSelection(page);
  const count = await shapes(page).count();

  await page.keyboard.press("Delete");
  await page.getByTestId("btn-duplicate").click();
  await page.keyboard.press("ArrowRight");
  await page.getByTestId("btn-bring-forward").click();
  await page.getByTestId("btn-send-backward").click();

  await expect(shapes(page)).toHaveCount(count);
  await expect(errorBanner(page)).toBeHidden();
});

test("16. rectangle and text tools create shapes that persist and undo", async ({
  page,
}) => {
  test.fail(true, CANVAS_NOT_BUILT);
  await expect(canvasRoot(page)).toBeVisible();
  const before = await shapes(page).count();

  await createRectangle(page, { x: 420, y: 60 }, { x: 520, y: 140 });
  await expect(shapes(page)).toHaveCount(before + 1);
  const rectIds = await selectedShapeIds(page);
  expect(rectIds).toHaveLength(1);
  await expect(shapeById(page, rectIds[0]!)).toHaveAttribute("data-shape-type", "rectangle");
  const createdRect = await readGeometry(page);

  await createTextAt(page, { x: 420, y: 200 });
  await expect(shapes(page)).toHaveCount(before + 2);
  await expect(prop(page, "text")).toBeFocused();
  await expect(prop(page, "text")).toHaveValue("Text");
  const textIds = await selectedShapeIds(page);
  expect(textIds).toHaveLength(1);
  await waitForPersistedShapeCount(page, SMALL_DOCUMENT_ID, before + 2);
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, rectIds[0]!, {
    x: createdRect.x,
    y: createdRect.y,
    width: createdRect.width,
    height: createdRect.height,
  });
  await waitForPersistedShape(page, SMALL_DOCUMENT_ID, textIds[0]!, { text: "Text" });

  await page.reload();
  await expect(canvasRoot(page)).toBeVisible();
  await expect(shapes(page)).toHaveCount(before + 2);
  await selectShape(page, rectIds[0]!);
  await expectGeometry(page, createdRect);
  await selectShape(page, textIds[0]!);
  await expect(prop(page, "text")).toHaveValue("Text");

  await page.getByTestId("btn-undo").click();
  await expect(shapes(page)).toHaveCount(before + 1);
  await page.getByTestId("btn-undo").click();
  await expect(shapes(page)).toHaveCount(before);
});
