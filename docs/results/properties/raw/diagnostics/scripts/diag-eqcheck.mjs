import { chromium } from "@playwright/test";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.route("**/*", async (route) => {
  const request = route.request(); const url = request.url();
  if (request.resourceType() === "document" && url.includes("/hotwire/properties/")) {
    const response = await route.fetch(); let html = await response.text();
    html = html.replace(/<aside\b[^>]*data-testid=["']properties-panel["'][\s\S]*?<\/aside>/i, "");
    html = html.replace(/<\/div>\s*<\/body>/, '<aside class="properties-panel-mount" data-diag="equal-viewport"></aside></div>\n</body>');
    await route.fulfill({ status: response.status(), headers: response.headers(), body: html, contentType: "text/html" }); return;
  }
  await route.continue();
});
await page.goto("http://127.0.0.1:3971/hotwire/properties/2", { waitUntil: "networkidle" });
console.log(JSON.stringify(await page.evaluate(() => { const c = document.querySelector('[data-testid="properties-canvas"]').getBoundingClientRect(); const a = document.querySelector('[data-diag="equal-viewport"]'); const ar = a && a.getBoundingClientRect(); const host = document.querySelector('[data-testid="properties-canvas"]').getBoundingClientRect(); let inside = 0; for (const s of document.querySelectorAll('[data-testid="shape"]')) { const b = s.getBoundingClientRect(); if (b.right > host.left && b.left < host.right && b.bottom > host.top && b.top < host.bottom) inside++; } return { canvas: [c.width, c.height], aside: ar && [ar.width, ar.height], inside, panel: !!document.querySelector('[data-testid="properties-panel"]'), controllers: [...document.querySelectorAll("[data-controller]")].map((e) => e.getAttribute("data-controller")) }; })));
await browser.close();
