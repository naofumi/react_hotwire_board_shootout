import { chromium } from "@playwright/test";
import fs from "node:fs";
const baseURL = "http://127.0.0.1:3971";
const outDir = "/workspace/shootout-properties-results/diagnostics";
const browser = await chromium.launch({ headless: true, args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"] });
const out = [];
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
  await page.evaluate(() => {
    window.__mut = { records: 0, attrs: {}, callbacks: 0 };
    const mo = new MutationObserver((recs) => { window.__mut.callbacks++; for (const r of recs) { window.__mut.records++; if (r.type === "attributes") window.__mut.attrs[r.attributeName] = (window.__mut.attrs[r.attributeName] || 0) + 1; } });
    mo.observe(document.documentElement, { attributes: true, childList: true, subtree: true });
    window.__mo = mo;
    const proto = Element.prototype; window.__setAttrCalls = 0;
    const orig = proto.setAttribute; proto.setAttribute = function (...a) { window.__setAttrCalls++; return orig.apply(this, a); };
  });
  const start = await page.evaluate((id) => { const r = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids[0]);
  await page.mouse.move(start.x, start.y);
  await page.evaluate(() => { window.__mut = { records: 0, attrs: {}, callbacks: 0 }; window.__setAttrCalls = 0; });
  await page.mouse.down();
  await page.mouse.move(start.x + 80, start.y + 40, { steps: 40 });
  await page.mouse.up();
  await page.waitForTimeout(100);
  const m = await page.evaluate(() => ({ mut: window.__mut, setAttributeCalls: window.__setAttrCalls, stimulus: !!window.Stimulus, controllers: [...document.querySelectorAll("[data-controller]")].map((e) => e.getAttribute("data-controller")) }));
  const row = { app, mode, ...m };
  out.push(row); console.log(JSON.stringify(row));
  await context.close();
}
fs.writeFileSync(`${outDir}/mutation-counts.json`, JSON.stringify(out, null, 2));
await browser.close();
