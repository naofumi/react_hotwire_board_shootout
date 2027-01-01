import { chromium } from "@playwright/test";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto("http://127.0.0.1:3971/hotwire/properties/2", { waitUntil: "networkidle" });
const probe = (label) => page.evaluate((label) => {
  const seen = new Set(); const found = [];
  const walk = (o, path, depth) => {
    if (!o || typeof o !== "object" || seen.has(o) || depth > 6) return;
    seen.add(o);
    if (o instanceof MutationObserver) return;
    if ("mutationObserver" in o) found.push(path + " started=" + o.started);
    for (const k of Object.keys(o)) { try { walk(o[k], path + "." + k, depth + 1); } catch {} }
    if (o instanceof Map) for (const [k, v] of o) walk(v, path + "[" + k + "]", depth + 1);
    if (o instanceof Set) for (const v of o) walk(v, path + "{}", depth + 1);
  };
  walk(window.Stimulus, "Stimulus", 0);
  return label + ": " + JSON.stringify(found);
}, label);
console.log(await probe("before"));
await page.evaluate(() => window.Stimulus.stop());
console.log(await probe("after"));
await browser.close();
