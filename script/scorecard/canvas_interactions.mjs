import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const options = Object.fromEntries(
  process.argv.slice(2).map((argument) => {
    const [key, value] = argument.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const mode = options.mode;
const app = options.app;
const runs = Number(options.runs);
const baseURL = options["base-url"];
const reseed = options.reseed;
const cpu = options.cpu ? Number(options.cpu) : 1;
const SMALL_DOCUMENT_ID = "1";
const canvasPath = `/${app}/canvas/${SMALL_DOCUMENT_ID}`;

const SAVE_URL = /\/(?:api\/canvas\/documents|hotwire\/canvas)\/[^/]+\/shapes(?:\?|$)/;

const definitions = {
  "pointer-up to saved": {
    start: "pointerup or mouseup that ends a completed drag-move of shape 1",
    end: "the first animation frame after a successful canvas save response body is available (JSON for React, empty for Hotwire)",
    check: "saveApplied",
    startEvent: "pointerup",
    act: "dragOne",
  },
  "drag-move one shape": {
    start: "pointerup or mouseup that ends a completed drag-move of shape 1",
    end: "the first animation frame where prop-x equals the expected post-drag document X",
    check: "propX",
    startEvent: "pointerup",
    act: "dragOne",
  },
  "drag-move fifty selected shapes": {
    start: "pointerup or mouseup that ends a completed drag-move of fifty selected shapes",
    end: "unused in latency mode",
    check: "propX",
    startEvent: "pointerup",
    act: "dragFifty",
  },
  "resize one shape": {
    start: "pointerup or mouseup that ends a resize of shape 1",
    end: "unused in latency mode",
    check: "propWidth",
    startEvent: "pointerup",
    act: "resizeOne",
  },
  "undo one step": {
    start: "click on btn-undo after a completed drag-move of shape 1",
    end: "the first animation frame where prop-x equals the pre-drag document X",
    check: "propX",
    startEvent: "undo-click",
    act: "undoOne",
  },
  "commit a property edit": {
    start: "keydown of Enter while prop-x is focused after typing a new X",
    end: "the first animation frame where the selected shape's SVG geometry reflects that X",
    check: "shapeX",
    startEvent: "prop-enter",
    act: "propertyEdit",
  },
};

const latencyNames = ["pointer-up to saved", "drag-move one shape", "undo one step", "commit a property edit"];
const htmlNames = [
  "drag-move one shape",
  "drag-move fifty selected shapes",
  "resize one shape",
  "undo one step",
  "commit a property edit",
];

async function reseedCanvas(page) {
  if (reseed === "http") {
    const response = await page.request.post(`${baseURL}/test/canvas/reset`);
    if (!response.ok()) throw new Error(`reset status ${response.status()}`);
    return;
  }
  execFileSync("bin/rails", ["runner", "Canvas::Seed.call"], {
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function installWatcher(context) {
  await context.addInitScript((savePatternSource) => {
    const savePattern = new RegExp(savePatternSource);
    const absoluteNow = () => performance.timeOrigin + performance.now();

    const shapeEl = (id) => document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`);
    const propValue = (name) => {
      const input = document.querySelector(`[data-testid="prop-${name}"]`);
      return input ? input.value : null;
    };
    const shapeX = (id) => {
      const el = shapeEl(id);
      if (!el) return null;
      const type = el.getAttribute("data-shape-type");
      if (type === "ellipse") {
        const cx = Number(el.getAttribute("cx"));
        const rx = Number(el.getAttribute("rx"));
        if (!Number.isFinite(cx) || !Number.isFinite(rx)) return null;
        return cx - rx;
      }
      const x = Number(el.getAttribute("x"));
      return Number.isFinite(x) ? x : null;
    };

    const ready = () => {
      const check = sessionStorage.getItem("scorecard-check");
      if (!check) return false;
      const args = JSON.parse(sessionStorage.getItem("scorecard-args") || "{}");
      if (check === "propX") return propValue("x") === String(args.x);
      if (check === "propWidth") return propValue("width") === String(args.width);
      if (check === "shapeX") return shapeX(String(args.shapeId)) === Number(args.x);
      if (check === "saveApplied") return sessionStorage.getItem("scorecard-save-applied") === "1";
      return false;
    };
    window.__scorecardReady = ready;

    if (!window.__scorecardFetch) {
      window.__scorecardFetch = true;
      const originalFetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const url = typeof input === "string" ? input : input instanceof Request ? input.url : "";
        const result = originalFetch(input, init);
        if (!savePattern.test(String(url))) return result;
        return result.then((response) => {
          if (response.ok) {
            response
              .clone()
              .text()
              .then(() => {
                const stamp = () => {
                  if (!sessionStorage.getItem("scorecard-start")) return;
                  sessionStorage.setItem("scorecard-save-applied", "1");
                  if (sessionStorage.getItem("scorecard-check") === "saveApplied") {
                    sessionStorage.setItem("scorecard-end", String(absoluteNow()));
                  }
                };
                requestAnimationFrame(stamp);
              })
              .catch(() => {});
          }
          return response;
        });
      };
    }

    // Prop/shape optimistic ends stamp only from the rAF loop. MutationObserver
    // can see React re-renders in the same turn; Hotwire often sets input.value
    // with no mutation. Ending only on animation frames keeps that clock shared.
    const stampIfReady = (fromRaf) => {
      const start = sessionStorage.getItem("scorecard-start");
      if (!start) return;
      const existing = sessionStorage.getItem("scorecard-end");
      if (existing && Number(existing) >= Number(start)) return;
      if (!ready()) return;
      const check = sessionStorage.getItem("scorecard-check");
      if (check === "saveApplied" || fromRaf) {
        sessionStorage.setItem("scorecard-end", String(absoluteNow()));
      }
    };

    const markStart = () => {
      sessionStorage.setItem("scorecard-start", String(absoluteNow()));
      sessionStorage.removeItem("scorecard-end");
      sessionStorage.removeItem("scorecard-save-applied");
      stampIfReady(false);
    };

    const mark = (event) => {
      if (sessionStorage.getItem("scorecard-start")) return;
      const wanted = sessionStorage.getItem("scorecard-start-event");
      if (wanted === "pointerup" && (event.type === "pointerup" || event.type === "mouseup")) markStart();
      else if (wanted === "undo-click" && event.type === "click") {
        const button = event.target && event.target.closest && event.target.closest("[data-testid=btn-undo]");
        if (button) markStart();
      } else if (
        wanted === "prop-enter" &&
        event.type === "keydown" &&
        event.key === "Enter" &&
        event.target &&
        event.target.getAttribute &&
        event.target.getAttribute("data-testid") === "prop-x"
      ) {
        markStart();
      }
    };

    document.addEventListener("pointerup", mark, true);
    document.addEventListener("mouseup", mark, true);
    document.addEventListener("click", mark, true);
    document.addEventListener("keydown", mark, true);

    const observe = () => {
      if (!document.documentElement || window.__scorecardObserving) return;
      window.__scorecardObserving = true;
      new MutationObserver(() => stampIfReady(false)).observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });
    };
    observe();
    document.addEventListener("DOMContentLoaded", () => {
      observe();
      stampIfReady(false);
    });
    const loop = () => {
      if (sessionStorage.getItem("scorecard-active") === "1") stampIfReady(true);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, SAVE_URL.source);
}

function startCapture(page) {
  const bodies = [];
  const pending = [];
  const onResponse = (response) => {
    const type = response.headers()["content-type"] || "";
    const url = response.url();
    const isHtml = type.includes("text/html") || type.includes("turbo-stream");
    const isSave = SAVE_URL.test(url);
    if (!isHtml && !isSave) return;
    pending.push(
      response
        .body()
        .then((body) => {
          bodies.push({
            url,
            status: response.status(),
            body_base64: Buffer.from(body).toString("base64"),
          });
        })
        .catch(() => {}),
    );
  };
  page.on("response", onResponse);
  return {
    async finish() {
      await Promise.all(pending);
      page.off("response", onResponse);
      return bodies;
    },
  };
}

async function clearMarks(page) {
  await page.evaluate(() => {
    sessionStorage.removeItem("scorecard-active");
    sessionStorage.removeItem("scorecard-check");
    sessionStorage.removeItem("scorecard-args");
    sessionStorage.removeItem("scorecard-start-event");
    sessionStorage.removeItem("scorecard-start");
    sessionStorage.removeItem("scorecard-end");
    sessionStorage.removeItem("scorecard-save-applied");
  });
}

async function shapeHitPoint(page, shapeId) {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`);
    if (!(el instanceof Element)) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const belongs = (node) => node && node.closest('[data-testid="shape"]')?.getAttribute("data-shape-id") === id;
    const fractions = [0.2, 0.35, 0.5, 0.65, 0.8];
    for (const fy of fractions) {
      for (const fx of fractions) {
        const x = rect.left + rect.width * fx;
        const y = rect.top + rect.height * fy;
        if (belongs(document.elementFromPoint(x, y))) return { x, y };
      }
    }
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }, shapeId);
}

async function selectShape(page, shapeId) {
  const point = await shapeHitPoint(page, shapeId);
  if (!point) throw new Error(`no hit point for ${shapeId}`);
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction(
    (id) =>
      document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`)?.getAttribute("data-selected") ===
      "true",
    shapeId,
    { timeout: 5000 },
  );
}

async function readProp(page, name) {
  return page.locator(`[data-testid="prop-${name}"]`).inputValue();
}

async function dragBy(page, shapeId, delta) {
  const start = await shapeHitPoint(page, shapeId);
  if (!start) throw new Error(`no hit point for ${shapeId}`);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + delta.x, start.y + delta.y, { steps: 12 });
  await page.mouse.up();
}

async function selectMany(page, count) {
  await page.evaluate((zoom) => {
    if (typeof window.setCanvasZoomForTest !== "function") throw new Error("setCanvasZoomForTest missing");
    window.setCanvasZoomForTest(zoom);
  }, 0.12);
  await page.waitForTimeout(100);
  // Clear selection on empty chrome, then marquee the first N shapes' screen bounds.
  const viewport = page.getByTestId("canvas-viewport");
  const vb = await viewport.boundingBox();
  if (!vb) throw new Error("no viewport box");
  await page.mouse.click(vb.x + 4, vb.y + 4);
  const box = await page.evaluate((n) => {
    const els = [...document.querySelectorAll('[data-testid="shape"]')].slice(0, n);
    if (els.length < n) return null;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const el of els) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      left = Math.min(left, rect.left);
      top = Math.min(top, rect.top);
      right = Math.max(right, rect.right);
      bottom = Math.max(bottom, rect.bottom);
    }
    return { left, top, right, bottom };
  }, count);
  if (!box) throw new Error(`could not bound ${count} shapes`);
  const startX = Math.max(vb.x + 2, box.left - 10);
  const startY = Math.max(vb.y + 2, box.top - 10);
  const endX = Math.min(vb.x + vb.width - 2, box.right + 10);
  const endY = Math.min(vb.y + vb.height - 2, box.bottom + 10);
  if (endX - startX < 4 || endY - startY < 4) throw new Error("marquee collapsed inside viewport");
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, endY, { steps: 24 });
  await page.mouse.up();
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-testid="shape"][data-selected="true"]').length >= n,
    count,
    { timeout: 10000 },
  );
}

async function arm(page, definition, args) {
  await page.evaluate(
    ({ definition, args }) => {
      sessionStorage.setItem("scorecard-active", "1");
      sessionStorage.setItem("scorecard-check", definition.check);
      sessionStorage.setItem("scorecard-args", JSON.stringify(args));
      sessionStorage.setItem("scorecard-start-event", definition.startEvent);
      sessionStorage.removeItem("scorecard-start");
      sessionStorage.removeItem("scorecard-end");
      sessionStorage.removeItem("scorecard-save-applied");
    },
    { definition, args },
  );
}

// Setup that must finish before arming the start listener. Round one prepares
// before arm so a setup click cannot steal the pointerup start mark.
async function prepare(page, name) {
  if (name === "drag-move one shape" || name === "pointer-up to saved") {
    await selectShape(page, "1");
    return;
  }
  if (name === "drag-move fifty selected shapes") {
    await selectMany(page, 50);
    return;
  }
  if (name === "resize one shape") {
    await selectShape(page, "1");
    return;
  }
  if (name === "undo one step") {
    await selectShape(page, "1");
    await dragBy(page, "1", { x: 40, y: 0 });
    await page.waitForFunction(() => {
      const input = document.querySelector('[data-testid="prop-x"]');
      return input && input.value !== "100";
    });
    return;
  }
  if (name === "commit a property edit") {
    await selectShape(page, "1");
  }
}

async function act(page, name, expected) {
  if (name === "drag-move one shape" || name === "pointer-up to saved") {
    await dragBy(page, "1", { x: 40, y: 0 });
    return;
  }
  if (name === "drag-move fifty selected shapes") {
    const first = await page.evaluate(
      () => document.querySelector('[data-testid="shape"][data-selected="true"]')?.getAttribute("data-shape-id"),
    );
    await dragBy(page, first, { x: 30, y: 0 });
    return;
  }
  if (name === "resize one shape") {
    const handle = page.locator('[data-testid="resize-handle"][data-handle="se"]');
    const box = await handle.boundingBox();
    if (!box) throw new Error("no se handle");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 + 20, { steps: 10 });
    await page.mouse.up();
    return;
  }
  if (name === "undo one step") {
    await page.getByTestId("btn-undo").click();
    return;
  }
  if (name === "commit a property edit") {
    const field = page.getByTestId("prop-x");
    await field.click();
    await field.fill(String(expected.x));
    await field.press("Enter");
  }
}

async function waitForMark(page, key) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const value = await page.evaluate((mark) => sessionStorage.getItem(mark), key).catch(() => null);
    if (value) return true;
    await page.waitForTimeout(50);
  }
  return false;
}

async function readSample(page) {
  return page.evaluate(() => {
    const start = sessionStorage.getItem("scorecard-start");
    const end = sessionStorage.getItem("scorecard-end");
    if (!start || !end || !window.__scorecardReady || !window.__scorecardReady()) return null;
    const value = Number(end) - Number(start);
    if (!Number.isFinite(value) || value < 0) return null;
    return { ms: String(value) };
  });
}

function expectedArgs(name) {
  if (name === "pointer-up to saved") return {};
  if (name === "drag-move one shape") return { x: 140 };
  if (name === "drag-move fifty selected shapes") return { x: 0 };
  if (name === "resize one shape") return { width: 150 };
  if (name === "undo one step") return { x: 100 };
  if (name === "commit a property edit") return { shapeId: "1", x: 155 };
  return {};
}

async function attempt(page, name) {
  await reseedCanvas(page);
  if (mode === "latency") {
    const client = await page.context().newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  }
  await page.goto(`${baseURL}${canvasPath}`, { waitUntil: "networkidle" });
  await clearMarks(page);
  await page.getByTestId("canvas-root").waitFor({ state: "visible", timeout: 15000 });
  const args = expectedArgs(name);
  const capture = startCapture(page);
  const expectedSaves = mode === "html" ? (name === "undo one step" ? 2 : 1) : 0;
  const saveWait =
    expectedSaves > 0
      ? (async () => {
          let seen = 0;
          await page.waitForResponse((response) => {
            if (!(SAVE_URL.test(response.url()) && response.ok())) return false;
            seen += 1;
            return seen >= expectedSaves;
          }, { timeout: 10000 });
        })()
      : null;
  await prepare(page, name);
  await arm(page, definitions[name], args);
  const already = await page.evaluate(() => (window.__scorecardReady ? window.__scorecardReady() : false));
  if (already && mode === "latency") {
    await capture.finish();
    return { ok: false, ms: null, html: [] };
  }
  await act(page, name, args);
  let ended = true;
  if (mode === "latency") {
    ended = await waitForMark(page, "scorecard-end");
  } else {
    await saveWait;
    await page.waitForTimeout(100);
  }
  const html = await capture.finish();
  if (mode === "html") {
    const saves = html.filter((item) => SAVE_URL.test(item.url) && item.status >= 200 && item.status < 300);
    if (saves.length === 0) return { ok: false, ms: null, html };
    return { ok: true, ms: null, html };
  }
  if (!ended) return { ok: false, ms: null, html };
  const sample = await readSample(page);
  if (sample == null) return { ok: false, ms: null, html };
  return { ok: true, ms: sample.ms, html };
}

async function measure(page, name) {
  const attempts = mode === "html" ? 1 : runs;
  const samples = [];
  let failures = 0;
  let html = [];
  for (let index = 0; index < attempts; index += 1) {
    let result;
    try {
      result = await attempt(page, name);
    } catch (error) {
      console.error(error);
      failures += 1;
      break;
    }
    if (!result.ok) {
      failures += 1;
      break;
    }
    if (mode === "latency") samples.push(result.ms);
    html = result.html;
  }
  const ok = failures === 0 && (mode === "html" ? true : samples.length === runs);
  return {
    ok,
    failures,
    samples_ms: mode === "latency" && ok ? samples : [],
    html: mode === "html" && ok ? html : [],
  };
}

const names = mode === "html" ? htmlNames : latencyNames;
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ baseURL });
  await installWatcher(context);
  const page = await context.newPage();
  if (mode === "latency") {
    const client = await context.newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  }
  const interactions = {};
  for (const name of names) {
    interactions[name] = await measure(page, name);
  }
  const payload = {
    definitions: Object.fromEntries(
      names.map((name) => [
        name,
        {
          start: definitions[name].start,
          end: definitions[name].end,
        },
      ]),
    ),
    interactions,
  };
  if (mode === "latency") payload.cpu_throttle_rate = cpu;
  process.stdout.write(`${JSON.stringify(payload)}\n`);
} finally {
  await browser.close();
}
