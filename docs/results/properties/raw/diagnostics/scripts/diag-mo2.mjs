import { chromium } from "@playwright/test";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.addInitScript(() => {
  window.__mos = [];
  const orig = MutationObserver.prototype.observe;
  MutationObserver.prototype.observe = function (target, opts) { if (!window.__mos.includes(this)) window.__mos.push(this); return orig.call(this, target, opts); };
});
await page.goto("http://127.0.0.1:3971/hotwire/properties/2", { waitUntil: "networkidle" });
const count = () => page.evaluate(() => {
  const nodes = [...document.querySelectorAll('[data-testid="shape"]')];
  for (const mo of window.__mos) mo.takeRecords();
  for (let k = 0; k < 5; k++) for (const n of nodes) n.setAttribute("data-selected", n.getAttribute("data-selected"));
  return window.__mos.map((mo) => mo.takeRecords().length);
});
console.log("observers before stop:", JSON.stringify(await count()));
await page.evaluate(() => window.Stimulus.stop());
console.log("observers after stop:", JSON.stringify(await count()));
await browser.close();
