import { chromium } from "@playwright/test";
import fs from "node:fs";
const baseURL = "http://127.0.0.1:3971";
const mode = process.argv[2]; // mounted | unmounted
const outDir = process.argv[3];
const browser = await chromium.launch({ headless: true, args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"] });
const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const rewrites = [];
if (mode === "unmounted") {
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (request.resourceType() === "document" && url.includes("/hotwire/properties/")) {
      const response = await route.fetch();
      const html = await response.text();
      const stripped = html.replace(/<aside\b[^>]*data-testid=["']properties-panel["'][\s\S]*?<\/aside>/i, "");
      rewrites.push({ url, kind: "hotwire-doc", changed: stripped !== html });
      await route.fulfill({ status: response.status(), headers: response.headers(), body: stripped, contentType: "text/html" });
      return;
    }
    if (/\/(?:vite(?:-test)?\/)?assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url) || /\/assets\/react-[^/?#]+\.js(?:\?|#|$)/.test(url)) {
      const response = await route.fetch();
      const body = await response.text();
      const next = body.replace(/\.render\(\(0,[A-Za-z]\.jsx\)\([A-Za-z]\.StrictMode,\{children:\(0,[A-Za-z]\.jsx\)\([A-Za-z]+,\{\}\)\}\)\)/, ".render(null)");
      rewrites.push({ url, kind: "react-js", changed: next !== body });
      await route.fulfill({ status: response.status(), headers: response.headers(), body: next, contentType: "application/javascript" });
      return;
    }
    await route.continue();
  });
}
const report = {};
for (const app of ["react", "hotwire"]) {
  const reqs = [];
  const onResp = async (resp) => { try { const b = await resp.body(); reqs.push({ url: resp.url(), type: resp.request().resourceType(), bytes: b.length }); } catch {} };
  page.on("response", onResp);
  await page.goto(`${baseURL}/${app}/properties/2`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.getPropertiesStateForTest && window.getPropertiesStateForTest().shapes.length >= 500);
  const info = await page.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { w: b.width, h: b.height, x: b.x, y: b.y }; };
    const svg = document.querySelector('[data-testid="properties-canvas"] svg');
    const shapes = [...document.querySelectorAll('[data-testid="shape"]')];
    const host = document.querySelector('[data-testid="properties-canvas"]').getBoundingClientRect();
    let inside = 0;
    for (const s of shapes) { const b = s.getBoundingClientRect(); if (b.right > host.left && b.left < host.right && b.bottom > host.top && b.top < host.bottom) inside++; }
    const panel = document.querySelector('[data-testid="properties-panel"]');
    return {
      viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
      root: r('[data-testid="properties-root"]'),
      canvasHost: r('[data-testid="properties-canvas"]'),
      svg: svg ? { rect: r('[data-testid="properties-canvas"] svg'), viewBox: svg.getAttribute("viewBox"), width: svg.getAttribute("width"), height: svg.getAttribute("height"), preserveAspectRatio: svg.getAttribute("preserveAspectRatio") } : null,
      panelAside: panel ? { rect: r('[data-testid="properties-panel"]'), children: panel.children.length, innerHTMLLen: panel.innerHTML.length, controllers: panel.getAttribute("data-controller") } : null,
      shapeCount: shapes.length,
      shapesIntersectingHost: inside,
      domNodes: document.getElementsByTagName("*").length,
      bodyClass: document.body.className,
      stylesheets: [...document.styleSheets].map((s) => s.href),
      scripts: [...document.scripts].map((s) => s.src || "(inline)").filter(Boolean),
      rootController: document.querySelector('[data-testid="properties-root"]').getAttribute("data-controller"),
      stimulusControllers: window.Stimulus ? [...document.querySelectorAll("[data-controller]")].map((e) => e.getAttribute("data-controller")) : null,
    };
  });
  // select 500 and inspect
  await page.evaluate(() => { const ids = window.getPropertiesStateForTest().shapes.map((s) => s.id).slice(0, 500); window.setPropertiesSelectionForTest(ids); });
  const sel = await page.evaluate(() => ({ selected: window.getPropertiesStateForTest().selectedIds.length, selectedAttr: document.querySelectorAll('[data-testid="shape"][data-selected="true"]').length }));
  page.off("response", onResp);
  report[app] = { info, sel, resources: reqs, rewrites: rewrites.slice() };
}
fs.writeFileSync(`${outDir}/inspect-${mode}.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
