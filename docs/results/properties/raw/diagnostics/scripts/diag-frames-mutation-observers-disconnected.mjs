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
const panel = options.panel;
const baseURL = options["base-url"];
const STRESS_DOCUMENT_ID = "2";
const pagePath = `/${app}/properties/${STRESS_DOCUMENT_ID}`;

// DIAGNOSTIC VARIANT mutation-observers-disconnected: record every MutationObserver and disconnect all of them before measuring.
async function trackMutationObservers(context) {
  await context.addInitScript(() => {
    window.__diagMOs = [];
    const orig = MutationObserver.prototype.observe;
    MutationObserver.prototype.observe = function (target, opts) {
      if (!window.__diagMOs.includes(this)) window.__diagMOs.push(this);
      return orig.call(this, target, opts);
    };
  });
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

async function installUnmountedRewrites(page) {
  if (panel !== "unmounted") return;

  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();

    if (request.resourceType() === "document" && url.includes("/hotwire/properties/")) {
      const response = await route.fetch();
      const html = await response.text();
      const stripped = html.replace(
        /<aside\b[^>]*data-testid=["']properties-panel["'][\s\S]*?<\/aside>/i,
        "",
      );
      if (stripped === html) {
        await route.fulfill({ response, body: html });
        return;
      }
      await route.fulfill({
        status: response.status(),
        headers: response.headers(),
        body: stripped,
        contentType: "text/html",
      });
      return;
    }

    if (
      /\/(?:vite(?:-test)?\/)?assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url) ||
      /\/assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url)
    ) {
      const response = await route.fetch();
      const body = await response.text();
      const next = body.replace(
        /\.render\(\(0,[A-Za-z]\.jsx\)\([A-Za-z]\.StrictMode,\{children:\(0,[A-Za-z]\.jsx\)\([A-Za-z]+,\{\}\)\}\)\)/,
        ".render(null)",
      );
      await route.fulfill({
        status: response.status(),
        headers: response.headers(),
        body: next === body ? body : next,
        contentType: "application/javascript",
      });
      return;
    }

    await route.continue();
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
  const ids = await page.evaluate((n) => {
    if (typeof window.getPropertiesStateForTest !== "function") {
      throw new Error("missing getPropertiesStateForTest");
    }
    const all = window.getPropertiesStateForTest().shapes.map((shape) => shape.id);
    if (all.length < n) throw new Error(`expected >= ${n} shapes`);
    return all.slice(0, n);
  }, count);
  await page.evaluate((selectedIds) => {
    window.setPropertiesSelectionForTest(selectedIds);
  }, ids);
  await page.waitForFunction(
    (n) =>
      typeof window.getPropertiesStateForTest === "function" &&
      window.getPropertiesStateForTest().selectedIds.length === n,
    count,
    { timeout: 15000 },
  );
  return ids[0];
}

async function attempt(page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await page.goto(`${baseURL}${pagePath}`, { waitUntil: "networkidle" });
  await page.getByTestId("properties-root").waitFor({ state: "visible", timeout: 30000 });
  await page.getByTestId("properties-canvas").waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(
    () =>
      typeof window.getPropertiesStateForTest === "function" &&
      window.getPropertiesStateForTest().shapes.length >= 500,
    null,
    { timeout: 30000 },
  );

  if (panel === "mounted") {
    await page.getByTestId("properties-panel").waitFor({ state: "visible", timeout: 15000 });
  } else {
    await page.waitForFunction(() => !document.querySelector('[data-testid="properties-panel"]') ||
      !document.querySelector('[data-testid="properties-panel"]')?.querySelector('[data-testid="prop-x"]'), null, {
      timeout: 15000,
    });
  }

  const moInfo = await page.evaluate(() => {
    const before = window.__diagMOs.length;
    for (const mo of window.__diagMOs) mo.disconnect();
    return before;
  });
  console.error(`diagnostic: disconnected ${moInfo} mutation observers`);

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

if (!["mounted", "unmounted"].includes(panel)) {
  console.error(`unsupported panel ${panel}`);
  process.exit(1);
}

const browser = await chromium.launch({
  headless: true,
  args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"],
});
try {
  const context = await browser.newContext({ baseURL });
  await trackMutationObservers(context);
  await installFrameProbe(context);
  const page = await context.newPage();
  await installUnmountedRewrites(page);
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
        "requestAnimationFrame timestamps collected in page script for the duration of the drag; each sample is the delta between consecutive frames; median, p95, and max pool every delta from every completed run; Chromium launched with --disable-frame-rate-limit and --disable-gpu-vsync so deltas are not pinned to display refresh; slow frames are deltas > 20 ms; panel=unmounted strips the properties panel before measuring so the shared canvas+store baseline can be subtracted from mounted",
    },
    shapes,
    cpu_throttle_rate: cpu,
    panel,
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
