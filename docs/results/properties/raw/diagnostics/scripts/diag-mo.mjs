import { chromium } from "@playwright/test";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.addInitScript(() => {
  window.__poc = [];
  const orig = MutationObserver.prototype.observe;
  MutationObserver.prototype.observe = function (target, opts) {
    window.__poc.push({ stack: (new Error().stack || "").split("\n").slice(1, 4).join(" | "), opts: JSON.stringify(opts) });
    return orig.call(this, target, opts);
  };
});
for (const path of ["/hotwire/properties/2", "/react/properties/2"]) {
  await page.goto("http://127.0.0.1:3971" + path, { waitUntil: "networkidle" });
  const r = await page.evaluate(() => window.__poc);
  console.log(path, r.length);
  for (const x of r) console.log("   ", x.opts, x.stack.slice(0, 300));
}
await browser.close();
