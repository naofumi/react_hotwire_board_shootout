import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { chromium } from "@playwright/test";

const options = Object.fromEntries(
  process.argv.slice(2).map((argument) => {
    const [key, value] = argument.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const mode = options.mode;
const app = options.app;
const runs = Number(options.runs);
const baseURL = options["base-url"];
const reseed = options.reseed;
const boardPath = app === "react" ? "/react" : "/hotwire";

const definitions = {
  "drag a card across columns": {
    start: "pointerup or mouseup that drops Alpha on Doing",
    end: "the first DOM mutation or animation frame where Alpha is inside the Doing column",
    check: "cardInColumn",
    args: ["Alpha", "Doing"],
    startEvent: "pointerup",
  },
  "keyboard-move a card": {
    start: "keydown of ArrowRight while Control or Meta is held, after Alpha is focused",
    end: "the first DOM mutation or animation frame where Alpha is inside Doing and data-focused is true",
    check: "focusedInColumn",
    args: ["Alpha", "Doing"],
    startEvent: "move-key",
  },
  "bulk-select and move": {
    start: "keydown of ArrowRight while Control or Meta is held, after Alpha and Bravo are selected",
    end: "the first DOM mutation or animation frame where Alpha and Bravo are inside Doing and data-selected is true",
    check: "selectedInColumn",
    args: ["Alpha", "Doing", "Bravo"],
    startEvent: "move-key",
  },
  "open card detail": {
    start: "pointerdown or mousedown on Echo, whichever arrives first",
    end: "the first DOM mutation or animation frame where the card-detail title shows Echo",
    check: "detailOpen",
    args: ["Echo"],
    startEvent: "pointerdown",
  },
};

function readThrottle() {
  const raw = fs.readFileSync("scorecard/cpu_throttle_rate", "utf8");
  if (!/^([1-9][0-9]*)\n$/.test(raw)) {
    throw new Error("scorecard/cpu_throttle_rate must be one positive integer");
  }
  return Number(raw.trim());
}

async function reseedBoard(page) {
  if (reseed === "http") {
    const response = await page.request.post(`${baseURL}/test/board/reset`);
    if (!response.ok()) throw new Error(`reset status ${response.status()}`);
    return;
  }
  execFileSync("bin/rails", ["runner", "Board::Seed.call"], {
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function installWatcher(context) {
  await context.addInitScript(() => {
    const absoluteNow = () => performance.timeOrigin + performance.now();
    const titleOf = (card) => (card.innerText || "").trim().split("\n")[0].trim();
    const columnByName = (name) =>
      [...document.querySelectorAll("[data-testid=column]")].find((column) => {
        const heading = column.querySelector("h2");
        return heading && heading.textContent.trim() === name;
      });
    const cardInColumn = (cardTitle, columnName) => {
      const column = columnByName(columnName);
      if (!column) return false;
      return [...column.querySelectorAll("[data-testid=card]")].some((card) => titleOf(card) === cardTitle);
    };
    const markedInColumn = (cardTitle, columnName, attribute) => {
      const column = columnByName(columnName);
      if (!column) return false;
      return [...column.querySelectorAll("[data-testid=card]")].some((card) => {
        return titleOf(card) === cardTitle && card.getAttribute(attribute) === "true";
      });
    };
    const ready = () => {
      const check = sessionStorage.getItem("scorecard-check");
      if (!check) return false;
      const args = JSON.parse(sessionStorage.getItem("scorecard-args") || "[]");
      if (check === "cardInColumn") return cardInColumn(args[0], args[1]);
      if (check === "focusedInColumn") return markedInColumn(args[0], args[1], "data-focused");
      if (check === "selectedInColumn") {
        return markedInColumn(args[0], args[1], "data-selected") && markedInColumn(args[2], args[1], "data-selected");
      }
      if (check === "detailOpen") {
        const detail = document.querySelector("[data-testid=card-detail]");
        const heading = detail && detail.querySelector("[data-testid=card-detail-title]");
        return !!heading && heading.textContent.includes(args[0]);
      }
      return false;
    };
    window.__scorecardReady = ready;
    const tick = () => {
      const start = sessionStorage.getItem("scorecard-start");
      if (!start) return;
      const existing = sessionStorage.getItem("scorecard-end");
      if (existing && Number(existing) >= Number(start)) return;
      if (ready()) sessionStorage.setItem("scorecard-end", String(absoluteNow()));
    };
    const markStart = () => {
      sessionStorage.setItem("scorecard-start", String(absoluteNow()));
      sessionStorage.removeItem("scorecard-end");
      tick();
    };
    const mark = (event) => {
      if (sessionStorage.getItem("scorecard-start")) return;
      const wanted = sessionStorage.getItem("scorecard-start-event");
      if (wanted === "pointerup" && (event.type === "pointerup" || event.type === "mouseup")) markStart();
      else if (wanted === "pointerdown" && (event.type === "pointerdown" || event.type === "mousedown")) markStart();
      else if (
        wanted === "move-key" &&
        event.type === "keydown" &&
        event.key === "ArrowRight" &&
        (event.ctrlKey || event.metaKey)
      ) {
        markStart();
      }
    };
    document.addEventListener("pointerdown", mark, true);
    document.addEventListener("mousedown", mark, true);
    document.addEventListener("pointerup", mark, true);
    document.addEventListener("mouseup", mark, true);
    document.addEventListener("keydown", mark, true);
    const observe = () => {
      if (!document.documentElement || window.__scorecardObserving) return;
      window.__scorecardObserving = true;
      new MutationObserver(tick).observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });
    };
    observe();
    document.addEventListener("DOMContentLoaded", () => {
      observe();
      tick();
    });
    const loop = () => {
      if (sessionStorage.getItem("scorecard-active") === "1") tick();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

function startCapture(page) {
  const bodies = [];
  const pending = [];
  const onResponse = (response) => {
    const type = response.headers()["content-type"] || "";
    if (!type.includes("text/html") && !type.includes("turbo-stream")) return;
    pending.push(
      response
        .body()
        .then((body) => {
          bodies.push({
            url: response.url(),
            status: response.status(),
            body_base64: Buffer.from(body).toString("base64"),
          });
        })
        .catch(() => {}),
    );
  };
  page.on("response", onResponse);
  return {
    async finish() {
      await Promise.all(pending);
      page.off("response", onResponse);
      return bodies;
    },
  };
}

async function clearMarks(page) {
  await page.evaluate(() => {
    sessionStorage.removeItem("scorecard-active");
    sessionStorage.removeItem("scorecard-check");
    sessionStorage.removeItem("scorecard-args");
    sessionStorage.removeItem("scorecard-start-event");
    sessionStorage.removeItem("scorecard-start");
    sessionStorage.removeItem("scorecard-end");
  });
}

async function focusCard(page, title) {
  await page.getByTestId("card").filter({ hasText: title }).first().click();
  await page.getByTestId("card-detail").waitFor({ state: "visible", timeout: 5000 });
  await page.keyboard.press("Escape");
  await page.getByTestId("card-detail").waitFor({ state: "hidden", timeout: 5000 });
  return (await page.getByTestId("card").filter({ hasText: title }).first().getAttribute("data-focused")) === "true";
}

async function prepare(page, name) {
  if (name === "keyboard-move a card") return focusCard(page, "Alpha");
  if (name === "bulk-select and move") {
    if (!(await focusCard(page, "Alpha"))) return false;
    await page.keyboard.press("x");
    const alpha = await page.getByTestId("card").filter({ hasText: "Alpha" }).first().getAttribute("data-selected");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("x");
    const bravo = await page.getByTestId("card").filter({ hasText: "Bravo" }).first().getAttribute("data-selected");
    return alpha === "true" && bravo === "true";
  }
  return true;
}

async function arm(page, definition) {
  await page.evaluate((definition) => {
    sessionStorage.setItem("scorecard-active", "1");
    sessionStorage.setItem("scorecard-check", definition.check);
    sessionStorage.setItem("scorecard-args", JSON.stringify(definition.args));
    sessionStorage.setItem("scorecard-start-event", definition.startEvent);
    sessionStorage.removeItem("scorecard-start");
    sessionStorage.removeItem("scorecard-end");
  }, definition);
}

async function act(page, name) {
  if (name === "drag a card across columns") {
    const card = page.getByTestId("card").filter({ hasText: "Alpha" }).first();
    const column = page.getByTestId("column").filter({ hasText: "Doing" }).first();
    await card.dragTo(column);
    return;
  }
  if (name === "open card detail") {
    await page.getByTestId("card").filter({ hasText: "Echo" }).first().click();
    return;
  }
  await page.keyboard.press("ControlOrMeta+ArrowRight");
}

async function waitForEnd(page) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const ended = await page.evaluate(() => sessionStorage.getItem("scorecard-end")).catch(() => null);
    if (ended) return true;
    await page.waitForTimeout(50);
  }
  return false;
}

async function readSample(page) {
  return page.evaluate(() => {
    const start = sessionStorage.getItem("scorecard-start");
    const end = sessionStorage.getItem("scorecard-end");
    if (!start || !end || !window.__scorecardReady || !window.__scorecardReady()) return null;
    const value = Number(end) - Number(start);
    if (!Number.isFinite(value) || value < 0) return null;
    return String(value);
  });
}

async function attempt(page, name, rate) {
  await reseedBoard(page);
  if (mode === "latency") {
    const client = await page.context().newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate });
  }
  await page.goto(`${baseURL}${boardPath}`, { waitUntil: "networkidle" });
  await clearMarks(page);
  if (!(await prepare(page, name))) return { ok: false, ms: null, html: [] };
  const capture = startCapture(page);
  await arm(page, definitions[name]);
  const already = await page.evaluate(() => (window.__scorecardReady ? window.__scorecardReady() : false));
  if (already) {
    await capture.finish();
    return { ok: false, ms: null, html: [] };
  }
  await act(page, name);
  const ended = await waitForEnd(page);
  if (ended && mode === "html") {
    await page.waitForTimeout(100);
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  }
  const html = await capture.finish();
  if (!ended) return { ok: false, ms: null, html };
  const ms = await readSample(page);
  if (mode === "latency" && ms == null) return { ok: false, ms: null, html };
  return { ok: true, ms, html };
}

async function measure(page, name, rate) {
  const attempts = mode === "html" ? 1 : runs;
  const samples = [];
  let failures = 0;
  let html = [];
  for (let index = 0; index < attempts; index += 1) {
    let result;
    try {
      result = await attempt(page, name, rate);
    } catch (error) {
      console.error(error);
      failures += 1;
      break;
    }
    if (!result.ok) {
      failures += 1;
      break;
    }
    samples.push(result.ms);
    html = result.html;
  }
  const ok = failures === 0 && (mode === "html" ? true : samples.length === runs);
  return {
    ok,
    failures,
    samples_ms: mode === "latency" && ok ? samples : [],
    html: mode === "html" && ok ? html : [],
  };
}

const rate = mode === "latency" ? readThrottle() : null;
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ baseURL });
  await installWatcher(context);
  const page = await context.newPage();
  if (mode === "latency") {
    const client = await context.newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate });
  }
  const interactions = {};
  for (const name of Object.keys(definitions)) {
    interactions[name] = await measure(page, name, rate);
  }
  const payload = {
    definitions: Object.fromEntries(
      Object.entries(definitions).map(([name, definition]) => [
        name,
        { start: definition.start, end: definition.end },
      ]),
    ),
    interactions,
  };
  if (mode === "latency") payload.cpu_throttle_rate = rate;
  process.stdout.write(`${JSON.stringify(payload)}\n`);
} finally {
  await browser.close();
}
