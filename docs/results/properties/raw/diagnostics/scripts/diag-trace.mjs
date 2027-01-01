import { chromium } from "@playwright/test";
import fs from "node:fs";
const baseURL = "http://127.0.0.1:3971";
const outDir = "/workspace/shootout-properties-results/diagnostics";
const REPS = 3;
const browser = await chromium.launch({ headless: true, args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"] });

async function rewrite(page, mode, variant) {
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (request.resourceType() === "document" && url.includes("/hotwire/properties/")) {
      const response = await route.fetch();
      let html = await response.text();
      if (mode === "unmounted") html = html.replace(/<aside\b[^>]*data-testid=["']properties-panel["'][\s\S]*?<\/aside>/i, "");
      if (variant === "equal-viewport" && mode === "unmounted") html = html.replace("</head>", '<style id="diag-equal-viewport">[data-testid="properties-root"].properties-page::after{content:"";flex:0 0 280px;border-left:1px solid #d1d5db;background:#fff}</style></head>');
      await route.fulfill({ status: response.status(), headers: response.headers(), body: html, contentType: "text/html" });
      return;
    }
    if (mode === "unmounted" && (/\/(?:vite(?:-test)?\/)?assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url) || /\/assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url))) {
      const response = await route.fetch();
      const body = await response.text();
      const next = body.replace(/\.render\(\(0,[A-Za-z]\.jsx\)\([A-Za-z]\.StrictMode,\{children:\(0,[A-Za-z]\.jsx\)\([A-Za-z]+,\{\}\)\}\)\)/, ".render(null)");
      await route.fulfill({ status: response.status(), headers: response.headers(), body: next, contentType: "application/javascript" });
      return;
    }
    await route.continue();
  });
}

async function hitPoint(page, id) {
  return page.evaluate((id) => { const el = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
}

const results = [];
const combos = [];
for (const variant of ["asis"]) for (const mode of ["unmounted", "mounted"]) for (const app of ["react", "hotwire"]) combos.push({ variant, mode, app });
for (const mode of ["unmounted"]) for (const app of ["hotwire"]) combos.push({ variant: "equal-viewport", mode, app });

for (const { variant, mode, app } of combos) {
  for (let rep = 1; rep <= REPS; rep++) {
    const context = await browser.newContext({ baseURL });
    await context.addInitScript(() => {
      window.__scorecardFrames = { active: false, stamps: [] };
      const loop = (ts) => { if (window.__scorecardFrames.active) window.__scorecardFrames.stamps.push(ts); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    });
    const page = await context.newPage();
    await rewrite(page, mode, variant);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto(`${baseURL}/${app}/properties/2`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.getPropertiesStateForTest && window.getPropertiesStateForTest().shapes.length >= 500);
    const ids = await page.evaluate(() => window.getPropertiesStateForTest().shapes.map((s) => s.id).slice(0, 500));
    await page.evaluate((ids) => window.setPropertiesSelectionForTest(ids), ids);
    await page.waitForFunction(() => window.getPropertiesStateForTest().selectedIds.length === 500);
    const geom = await page.evaluate(() => { const h = document.querySelector('[data-testid="properties-canvas"]').getBoundingClientRect(); return { canvasW: h.width, canvasH: h.height, panel: !!document.querySelector('[data-testid="properties-panel"]') }; });
    const start = await hitPoint(page, ids[0]);
    await page.mouse.move(start.x, start.y);
    await page.waitForTimeout(300);
    await cdp.send("Performance.enable");
    const events = [];
    cdp.on("Tracing.dataCollected", (e) => events.push(...e.value));
    let done; const finished = new Promise((res) => { done = res; });
    cdp.on("Tracing.tracingComplete", () => done());
    await cdp.send("Tracing.start", { traceConfig: { recordMode: "recordContinuously", includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "blink", "cc", "gpu", "viz", "benchmark"] }, transferMode: "ReportEvents" });
    const m0 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    await page.evaluate(() => { window.__scorecardFrames.stamps = []; window.__scorecardFrames.active = true; });
    await page.mouse.down();
    await page.mouse.move(start.x + 80, start.y + 40, { steps: 40 });
    await page.mouse.up();
    const stamps = await page.evaluate(() => { window.__scorecardFrames.active = false; return window.__scorecardFrames.stamps.slice(); });
    const m1 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    await cdp.send("Tracing.end");
    await finished;
    const deltas = stamps.slice(1).map((t, i) => t - stamps[i]);
    const sorted = [...deltas].sort((a, b) => a - b);
    const q = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
    const metrics = {};
    for (const k of ["TaskDuration", "ScriptDuration", "LayoutDuration", "RecalcStyleDuration", "LayoutCount", "RecalcStyleCount"]) metrics[k] = (m1[k] ?? 0) - (m0[k] ?? 0);
    const name = `${variant}-${mode}-${app}-rep${rep}`;
    fs.writeFileSync(`${outDir}/trace-${name}.json`, JSON.stringify({ traceEvents: events }));
    const row = { name, variant, mode, app, rep, geom, frames: deltas.length, median: q(0.5), p95: q(0.95), max: sorted[sorted.length - 1], slow: deltas.filter((d) => d > 20).length, metrics, traceEvents: events.length };
    results.push(row);
    console.log(JSON.stringify(row));
    await context.close();
  }
}
fs.writeFileSync(`${outDir}/trace-runs.json`, JSON.stringify(results, null, 2));
await browser.close();
