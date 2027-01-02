import { chromium } from "@playwright/test";
import fs from "node:fs";
// Mutation-record diagnostic for the Stimulus attributeFilter experiment.
// Counts records delivered to every MutationObserver created on the page, tagged by the script that created it.
const baseURL = "http://127.0.0.1:3971";
const condition = process.argv[2] ?? "unknown";
const outDir = "/workspace/stimulus-attrfilter/diagnostics";
const REPS = 3;
const browser = await chromium.launch({ headless: true, args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"] });
const out = [];
for (let rep = 1; rep <= REPS; rep++) for (const app of ["react", "hotwire", "hotwire_actions"]) for (const mode of ["mounted", "unmounted"]) {
  const context = await browser.newContext({ baseURL });
  await context.addInitScript(() => {
    window.__obs = [];
    const Orig = window.MutationObserver;
    function Wrapped(cb) {
      const stack = new Error().stack || "";
      const rec = { creator: stack.includes("stimulus") ? "stimulus" : (stack.includes("InjectedScript") ? "playwright" : "other"), stackHead: stack.split("\n").slice(1, 4).join(" | "), target: null, opts: null, records: 0, callbacks: 0, attrs: {} };
      window.__obs.push(rec);
      const mo = new Orig((list, o) => {
        rec.callbacks++;
        for (const r of list) { rec.records++; if (r.type === "attributes") rec.attrs[r.attributeName] = (rec.attrs[r.attributeName] || 0) + 1; }
        return cb(list, o);
      });
      rec.mo = mo;
      return mo;
    }
    Wrapped.prototype = Orig.prototype;
    window.MutationObserver = Wrapped;
    const origObserve = Orig.prototype.observe;
    Orig.prototype.observe = function (target, opts) {
      const rec = window.__obs.find((x) => x.mo === this);
      if (rec) { rec.target = target === document ? "#document" : (target.nodeName + (target.getAttribute && target.getAttribute("data-testid") ? "[" + target.getAttribute("data-testid") + "]" : "")); rec.opts = opts; }
      return origObserve.call(this, target, opts);
    };
  });
  const page = await context.newPage();
  if (mode === "unmounted") {
    await page.route("**/*", async (route) => {
      const request = route.request(); const url = request.url();
      if (request.resourceType() === "document" && url.includes("/properties/")) {
        const response = await route.fetch(); let html = await response.text();
        html = html.replace(/<aside\b[^>]*data-testid=["']properties-panel["'][\s\S]*?<\/aside>/i, "");
        await route.fulfill({ status: response.status(), headers: response.headers(), body: html, contentType: "text/html" }); return;
      }
      await route.continue();
    });
  }
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(`${baseURL}/${app}/properties/2`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.getPropertiesStateForTest && window.getPropertiesStateForTest().shapes.length >= 500);
  const stimUrl = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.includes("stimulus")));
  const ids = await page.evaluate(() => window.getPropertiesStateForTest().shapes.map((s) => s.id).slice(0, 500));
  await page.evaluate((ids) => window.setPropertiesSelectionForTest(ids), ids);
  await page.waitForTimeout(200);
  const start = await page.evaluate((id) => { const r = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids[0]);
  await page.mouse.move(start.x, start.y);
  await page.evaluate(() => { for (const o of window.__obs) { o.records = 0; o.callbacks = 0; o.attrs = {}; } });
  await page.mouse.down();
  await page.mouse.move(start.x + 80, start.y + 40, { steps: 40 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const obs = await page.evaluate(() => window.__obs.map((o) => ({ creator: o.creator, target: o.target, opts: o.opts, records: o.records, callbacks: o.callbacks, attrs: o.attrs, stackHead: o.stackHead })));
  const panelPresent = await page.evaluate(() => !!document.querySelector('[data-testid="properties-panel"]'));
  const stim = obs.filter((o) => o.creator === "stimulus");
  const row = { condition, rep, app, mode, panelPresent, stimUrl, stimulusObservers: stim.length, stimulusRecords: stim.reduce((a, o) => a + o.records, 0), stimulusCallbacks: stim.reduce((a, o) => a + o.callbacks, 0), observers: obs };
  out.push(row);
  console.log(JSON.stringify({ condition, rep, app, mode, panelPresent, stimulusObservers: row.stimulusObservers, stimulusRecords: row.stimulusRecords, stimulusCallbacks: row.stimulusCallbacks, perObserver: stim.map((o) => ({ target: o.target, opts: o.opts, records: o.records })) }));
  await context.close();
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(`${outDir}/mutation-records-${condition}.json`, JSON.stringify(out, null, 2));
await browser.close();
