import { chromium } from "@playwright/test";
import fs from "node:fs";
const baseURL = "http://127.0.0.1:3971";
const outDir = "/workspace/shootout-properties-results/diagnostics";
const browser = await chromium.launch({ headless: true, args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"] });
for (const app of ["react", "hotwire"]) for (const mode of ["unmounted", "mounted"]) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.route("**/*", async (route) => {
    const request = route.request(); const url = request.url();
    if (request.resourceType() === "document" && url.includes("/hotwire/properties/")) {
      const response = await route.fetch(); let html = await response.text();
      if (mode === "unmounted") html = html.replace(/<aside\b[^>]*data-testid=["']properties-panel["'][\s\S]*?<\/aside>/i, "");
      await route.fulfill({ status: response.status(), headers: response.headers(), body: html, contentType: "text/html" }); return;
    }
    if (mode === "unmounted" && /\/vite-test\/assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url)) {
      const response = await route.fetch(); const body = await response.text();
      const next = body.replace(/\.render\(\(0,[A-Za-z]\.jsx\)\([A-Za-z]\.StrictMode,\{children:\(0,[A-Za-z]\.jsx\)\([A-Za-z]+,\{\}\)\}\)\)/, ".render(null)");
      await route.fulfill({ status: response.status(), headers: response.headers(), body: next, contentType: "application/javascript" }); return;
    }
    await route.continue();
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(`${baseURL}/${app}/properties/2`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.getPropertiesStateForTest && window.getPropertiesStateForTest().shapes.length >= 500);
  const ids = await page.evaluate(() => window.getPropertiesStateForTest().shapes.map((s) => s.id).slice(0, 500));
  await page.evaluate((ids) => window.setPropertiesSelectionForTest(ids), ids);
  const start = await page.evaluate((id) => { const r = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids[0]);
  await page.mouse.move(start.x, start.y); if (process.env.STOP_STIM) { await page.evaluate(() => { if (window.Stimulus) window.Stimulus.stop(); }); }
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
  await cdp.send("Profiler.start");
  await page.mouse.down();
  await page.mouse.move(start.x + 80, start.y + 40, { steps: 40 });
  await page.mouse.up();
  const { profile } = await cdp.send("Profiler.stop");
  fs.writeFileSync(`${outDir}/cpuprofile-stimulus-stopped-${mode}-${app}.cpuprofile`, JSON.stringify(profile));
  await context.close();
}
await browser.close();
