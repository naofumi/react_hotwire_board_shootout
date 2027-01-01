import { chromium } from "@playwright/test";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.route("**/*", async (route) => {
  const request = route.request(); const url = request.url();
  if (request.resourceType() === "document" && url.includes("/hotwire/properties/")) {
    const response = await route.fetch(); let html = await response.text();
    html = html.replace(/<aside\b[^>]*data-testid=["']properties-panel["'][\s\S]*?<\/aside>/i, "");
    await route.fulfill({ status: response.status(), headers: response.headers(), body: html, contentType: "text/html" }); return;
  }
  if (/\/vite-test\/assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url)) {
    const response = await route.fetch(); const body = await response.text();
    const next = body.replace(/\.render\(\(0,[A-Za-z]\.jsx\)\([A-Za-z]\.StrictMode,\{children:\(0,[A-Za-z]\.jsx\)\([A-Za-z]+,\{\}\)\}\)\)/, ".render(null)");
    await route.fulfill({ status: response.status(), headers: response.headers(), body: next, contentType: "application/javascript" }); return;
  }
  await route.continue();
});
await page.addInitScript(() => {
  window.__poc = [];
  const orig = MutationObserver.prototype.observe;
  MutationObserver.prototype.observe = function (target, opts) { window.__poc.push({ stack: (new Error().stack || "").split("\n").slice(2, 4).join(" | "), opts: JSON.stringify(opts), target: target.nodeName }); return orig.call(this, target, opts); };
});
for (const app of ["react", "hotwire"]) {
  await page.goto("http://127.0.0.1:3971/" + app + "/properties/2", { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.getPropertiesStateForTest && window.getPropertiesStateForTest().shapes.length >= 500);
  const ids = await page.evaluate(() => window.getPropertiesStateForTest().shapes.map((s) => s.id).slice(0, 500));
  await page.evaluate((ids) => window.setPropertiesSelectionForTest(ids), ids);
  const start = await page.evaluate((id) => { const r = document.querySelector('[data-testid="shape"][data-shape-id="' + id + '"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids[0]);
  await page.mouse.move(start.x, start.y); await page.mouse.down(); await page.mouse.move(start.x + 80, start.y + 40, { steps: 40 }); await page.mouse.up();
  const r = await page.evaluate(() => ({ poc: window.__poc, panel: !!document.querySelector('[data-testid="prop-x"]') }));
  console.log(app, "unmounted, panel field present:", r.panel, "observers:", r.poc.length);
  for (const x of r.poc) console.log("   ", x.target, x.opts, x.stack.slice(0, 260));
}
await browser.close();
