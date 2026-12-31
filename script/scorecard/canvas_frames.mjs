import { chromium } from "@playwright/test";

const options = Object.fromEntries(
  process.argv.slice(2).map((argument) => {
    const [key, value] = argument.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const app = options.app;
const runs = Number(options.runs);
const shapes = Number(options.shapes);
const cpu = Number(options.cpu);
const baseURL = options["base-url"];
const reseed = options.reseed;
const STRESS_DOCUMENT_ID = "2";
const canvasPath = `/${app}/canvas/${STRESS_DOCUMENT_ID}`;

async function reseedCanvas(page) {
  if (reseed === "http") {
    const response = await page.request.post(`${baseURL}/test/canvas/reset`);
    if (!response.ok()) throw new Error(`reset status ${response.status()}`);
    return;
  }
  throw new Error("canvas frames require http reseed");
}

async function installFrameProbe(context) {
  await context.addInitScript(() => {
    window.__scorecardFrames = {
      active: false,
      stamps: [],
    };
    const loop = (ts) => {
      if (window.__scorecardFrames.active) window.__scorecardFrames.stamps.push(ts);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

async function shapeHitPoint(page, shapeId) {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`);
    if (!(el instanceof Element)) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }, shapeId);
}

async function selectShapes(page, count) {
  if (count === 1) {
    const id = await page.evaluate(
      () => document.querySelector('[data-testid="shape"]')?.getAttribute("data-shape-id"),
    );
    if (!id) throw new Error("no shapes");
    const point = await shapeHitPoint(page, id);
    await page.mouse.click(point.x, point.y);
    return id;
  }

  await page.evaluate((zoom) => {
    if (typeof window.setCanvasZoomForTest !== "function") throw new Error("setCanvasZoomForTest missing");
    window.setCanvasZoomForTest(zoom);
  }, count >= 500 ? 0.12 : 0.25);
  await page.waitForTimeout(50);

  const box = await page.evaluate((n) => {
    const els = [...document.querySelectorAll('[data-testid="shape"]')].slice(0, n);
    if (els.length < n) return null;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const el of els) {
      const rect = el.getBoundingClientRect();
      left = Math.min(left, rect.left);
      top = Math.min(top, rect.top);
      right = Math.max(right, rect.right);
      bottom = Math.max(bottom, rect.bottom);
    }
    return { left, top, right, bottom, firstId: els[0].getAttribute("data-shape-id") };
  }, count);
  if (!box) throw new Error(`could not bound ${count} shapes`);

  const viewport = page.getByTestId("canvas-viewport");
  const vb = await viewport.boundingBox();
  if (!vb) throw new Error("no viewport box");
  const startX = Math.max(vb.x + 2, box.left - 6);
  const startY = Math.max(vb.y + 2, box.top - 6);
  const endX = Math.min(vb.x + vb.width - 2, box.right + 6);
  const endY = Math.min(vb.y + vb.height - 2, box.bottom + 6);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, endY, { steps: 24 });
  await page.mouse.up();
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-testid="shape"][data-selected="true"]').length >= n,
    count,
    { timeout: 15000 },
  );
  return box.firstId;
}

async function attempt(page) {
  await reseedCanvas(page);
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await page.goto(`${baseURL}${canvasPath}`, { waitUntil: "networkidle" });
  await page.getByTestId("canvas-root").waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="shape"]').length >= 500, null, {
    timeout: 30000,
  });

  const anchorId = await selectShapes(page, shapes);
  const start = await shapeHitPoint(page, anchorId);
  if (!start) throw new Error("no drag start");

  await page.evaluate(() => {
    window.__scorecardFrames.stamps = [];
    window.__scorecardFrames.active = true;
  });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 80, start.y + 40, { steps: 40 });
  await page.mouse.up();
  const stamps = await page.evaluate(() => {
    window.__scorecardFrames.active = false;
    return window.__scorecardFrames.stamps.slice();
  });
  if (stamps.length < 3) return { ok: false, deltas: [] };
  const deltas = [];
  for (let i = 1; i < stamps.length; i += 1) {
    const delta = stamps[i] - stamps[i - 1];
    if (Number.isFinite(delta) && delta >= 0) deltas.push(String(delta));
  }
  return { ok: deltas.length > 0, deltas };
}

// Without these flags headless Chromium often vsync-caps rAF near 16.7 ms and
// hides main-thread cost when work finishes inside one refresh.
const browser = await chromium.launch({
  headless: true,
  args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"],
});
try {
  const context = await browser.newContext({ baseURL });
  await installFrameProbe(context);
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });

  const samples = [];
  let failures = 0;
  let runsCompleted = 0;
  for (let index = 0; index < runs; index += 1) {
    let result;
    try {
      result = await attempt(page);
    } catch (error) {
      console.error(error);
      failures += 1;
      break;
    }
    if (!result.ok) {
      failures += 1;
      break;
    }
    samples.push(...result.deltas);
    runsCompleted += 1;
  }

  const ok = failures === 0 && runsCompleted === runs && samples.length > 0;
  const payload = {
    definitions: {
      "frame deltas":
        "requestAnimationFrame timestamps collected in page script for the duration of the drag; each sample is the delta between consecutive frames; median, p95, and max pool every delta from every completed run; Chromium launched with --disable-frame-rate-limit and --disable-gpu-vsync so deltas are not pinned to display refresh; slow frames are deltas > 20 ms",
    },
    shapes,
    cpu_throttle_rate: cpu,
    interactions: {
      "frame deltas": {
        ok,
        failures,
        runs_completed: runsCompleted,
        samples_ms: ok ? samples : [],
      },
    },
  };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
} finally {
  await browser.close();
}
