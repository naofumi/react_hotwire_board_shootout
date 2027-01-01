import { chromium } from "@playwright/test";

const options = Object.fromEntries(
  process.argv.slice(2).map((argument) => {
    const [key, value] = argument.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const mode = options.mode; // latency
const app = options.app;
const interval = options.interval;
const runs = Number(options.runs);
const baseURL = options["base-url"];
const cpu = Number(options.cpu || "1");
const shapes = options.shapes ? Number(options.shapes) : null;
const STRESS_DOCUMENT_ID = "2";
const routeSegment = app === "hotwire-actions" ? "hotwire_actions" : app;
const pagePath = `/${routeSegment}/properties/${STRESS_DOCUMENT_ID}`;

const definitions = {
  "drag-fanout": {
    start: "each store geometry write during a drag of N selected stress shapes",
    end: "first animation frame where prop-x/y/width/height match store bounds or single-shape geometry and every other panel field matches mixed/concrete/enable/visibility",
  },
  "select-all": {
    start: "setPropertiesSelectionForTest selecting all stress shapes",
    end: "first animation frame where panel bounds/mixed/concrete values and enable/visibility match the store",
  },
  "field-edit": {
    start: "keydown of Enter on prop-x after typing a new X with N selected shapes",
    end: "first animation frame where store, canvas shape attributes, and panel prop-x (bounds x when N>1) show the committed landing value",
  },
};

async function installWatcher(context) {
  await context.addInitScript(() => {
    const absolute = () => performance.timeOrigin + performance.now();

    const selectionBounds = (state) => {
      if (!state.selectedIds.length) return null;
      const selected = new Set(state.selectedIds);
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let found = false;
      for (const shape of state.shapes) {
        if (!selected.has(shape.id)) continue;
        found = true;
        minX = Math.min(minX, shape.x);
        minY = Math.min(minY, shape.y);
        maxX = Math.max(maxX, shape.x + shape.width);
        maxY = Math.max(maxY, shape.y + shape.height);
      }
      if (!found) return null;
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    };

    const readProp = (name) => {
      const el = document.querySelector(`[data-testid="prop-${name}"]`);
      if (!el) return null;
      if (el instanceof HTMLInputElement && el.type === "checkbox") {
        if (el.getAttribute("data-mixed") === "true" || el.indeterminate) return "Mixed";
        return el.checked ? "true" : "false";
      }
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) return el.value;
      return (el.textContent || "").trim();
    };

    const mixedOrEqual = (values) => {
      if (!values.length) return "";
      const first = values[0];
      return values.every((value) => value === first) ? String(first) : "Mixed";
    };

    const expectedGeometry = (state) => {
      if (state.selectedIds.length === 0) {
        return { x: "", y: "", width: "", height: "" };
      }
      if (state.selectedIds.length === 1) {
        const shape = state.shapes.find((entry) => entry.id === state.selectedIds[0]);
        if (!shape) return null;
        return {
          x: String(shape.x),
          y: String(shape.y),
          width: String(shape.width),
          height: String(shape.height),
        };
      }
      const bounds = selectionBounds(state);
      if (!bounds) return null;
      return {
        x: String(bounds.x),
        y: String(bounds.y),
        width: String(bounds.width),
        height: String(bounds.height),
      };
    };

    const selectedShapes = (state) => {
      const selected = new Set(state.selectedIds);
      return state.shapes.filter((shape) => selected.has(shape.id));
    };

    const panelMatchesStore = (state) => {
      const geometry = expectedGeometry(state);
      if (!geometry) return false;
      if (readProp("x") !== geometry.x) return false;
      if (readProp("y") !== geometry.y) return false;
      if (readProp("width") !== geometry.width) return false;
      if (readProp("height") !== geometry.height) return false;

      const selected = selectedShapes(state);
      if (selected.length === 0) {
        return readProp("fill") === "" && readProp("opacity") === "";
      }

      if (readProp("fill") !== mixedOrEqual(selected.map((shape) => shape.fill))) return false;
      if (readProp("opacity") !== mixedOrEqual(selected.map((shape) => shape.opacity))) return false;
      if (readProp("rotation") !== mixedOrEqual(selected.map((shape) => shape.rotation))) return false;

      const widthInput = document.querySelector('[data-testid="prop-width"]');
      const heightInput = document.querySelector('[data-testid="prop-height"]');
      if (!(widthInput instanceof HTMLInputElement) || !(heightInput instanceof HTMLInputElement)) {
        return false;
      }
      if (selected.length >= 2) {
        if (!widthInput.disabled || !heightInput.disabled) return false;
      } else if (widthInput.disabled || heightInput.disabled) {
        return false;
      }

      const allRectangles = selected.every((shape) => shape.type === "rectangle");
      const corner = document.querySelector('[data-testid="prop-corner-radius"]');
      if (corner) {
        const cornerVisible = !(corner.hidden || corner.closest("[hidden]"));
        if (allRectangles !== cornerVisible) return false;
        if (allRectangles && readProp("corner-radius") !== mixedOrEqual(selected.map((s) => s.cornerRadius))) {
          return false;
        }
      }

      const textSection = document.querySelector('[data-testid="section-text"]');
      if (textSection) {
        const allText = selected.every((shape) => shape.type === "text");
        const visible = !(textSection.hidden || textSection.getAttribute("hidden") !== null);
        if (allText !== visible) return false;
      }

      const alignLeft = document.querySelector('[data-testid="btn-align-left"]');
      if (alignLeft instanceof HTMLButtonElement) {
        if (alignLeft.disabled !== selected.length < 2) return false;
      }

      const constraint = document.querySelector('[data-testid="prop-constraint-left"]');
      if (constraint instanceof HTMLInputElement) {
        const sameType = selected.every((shape) => shape.type === selected[0].type);
        if (constraint.disabled !== !sameType) return false;
      }

      return true;
    };

    const shapeDocumentX = (id) => {
      const el = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`);
      if (!el) return null;
      const type = el.getAttribute("data-shape-type");
      if (type === "ellipse") {
        const cx = Number(el.getAttribute("cx"));
        const rx = Number(el.getAttribute("rx"));
        if (!Number.isFinite(cx) || !Number.isFinite(rx)) return null;
        return cx - rx;
      }
      const x = Number(el.getAttribute("x"));
      return Number.isFinite(x) ? x : null;
    };

    const fieldEditSettled = (args) => {
      if (typeof window.getPropertiesStateForTest !== "function") return false;
      const state = window.getPropertiesStateForTest();
      const bounds = selectionBounds(state);
      const expectedX = Number(args.x);
      if (!Number.isFinite(expectedX)) return false;
      if (state.selectedIds.length >= 2) {
        if (!bounds || bounds.x !== expectedX) return false;
      } else if (state.selectedIds.length === 1) {
        const shape = state.shapes.find((entry) => entry.id === state.selectedIds[0]);
        if (!shape || shape.x !== expectedX) return false;
        if (shapeDocumentX(shape.id) !== expectedX) return false;
      } else {
        return false;
      }
      return readProp("x") === String(expectedX);
    };

    const ready = () => {
      const check = sessionStorage.getItem("scorecard-check");
      if (!check || typeof window.getPropertiesStateForTest !== "function") return false;
      const args = JSON.parse(sessionStorage.getItem("scorecard-args") || "{}");
      const state = window.getPropertiesStateForTest();
      if (check === "panelSettled") {
        const expected = Number(args.selectedCount || 0);
        if (!expected || state.selectedIds.length !== expected) return false;
        return panelMatchesStore(state);
      }
      if (check === "fieldEdit") return fieldEditSettled(args);
      if (check === "dragFanout") {
        const pending = sessionStorage.getItem("scorecard-pending-start");
        if (!pending) return false;
        return panelMatchesStore(state);
      }
      return false;
    };
    window.__scorecardReady = ready;
    window.__scorecardPanelMatchesStore = () => {
      if (typeof window.getPropertiesStateForTest !== "function") return false;
      return panelMatchesStore(window.getPropertiesStateForTest());
    };

    const stampIfReady = (fromRaf) => {
      const start = sessionStorage.getItem("scorecard-start");
      if (!start) return;
      const existing = sessionStorage.getItem("scorecard-end");
      if (existing && Number(existing) >= Number(start)) return;
      if (!ready()) return;
      if (fromRaf) sessionStorage.setItem("scorecard-end", String(absolute()));
    };

    const markStart = () => {
      sessionStorage.setItem("scorecard-start", String(absolute()));
      sessionStorage.removeItem("scorecard-end");
      stampIfReady(false);
    };

    const mark = (event) => {
      if (sessionStorage.getItem("scorecard-start")) return;
      const wanted = sessionStorage.getItem("scorecard-start-event");
      if (
        wanted === "prop-enter" &&
        event.type === "keydown" &&
        event.key === "Enter" &&
        event.target &&
        event.target.getAttribute &&
        event.target.getAttribute("data-testid") === "prop-x"
      ) {
        markStart();
      }
    };

    document.addEventListener("keydown", mark, true);

    // Bubble after the shared canvas pointer handlers so getPropertiesStateForTest
    // already reflects the store write for this move.
    document.addEventListener(
      "pointermove",
      () => {
        if (sessionStorage.getItem("scorecard-drag-armed") !== "1") return;
        if (sessionStorage.getItem("scorecard-check") !== "dragFanout") return;
        if (typeof window.getPropertiesStateForTest !== "function") return;
        const state = window.getPropertiesStateForTest();
        const geometry = expectedGeometry(state);
        if (!geometry) return;
        const fingerprint = `${geometry.x}:${geometry.y}:${geometry.width}:${geometry.height}:${state.selectedIds.join(",")}`;
        const previous = sessionStorage.getItem("scorecard-geometry-fp");
        if (!fingerprint || fingerprint === previous) return;
        sessionStorage.setItem("scorecard-geometry-fp", fingerprint);
        const pending = JSON.parse(sessionStorage.getItem("scorecard-pending") || "[]");
        // armed=false until the next animation frame so a sync panel update in this
        // turn cannot end the sample before the first post-write rAF.
        pending.push({ start: absolute(), expected: geometry, armed: false });
        sessionStorage.setItem("scorecard-pending", JSON.stringify(pending));
      },
      false,
    );

    const loop = () => {
      if (sessionStorage.getItem("scorecard-active") === "1") {
        if (sessionStorage.getItem("scorecard-check") === "dragFanout") {
          const pending = JSON.parse(sessionStorage.getItem("scorecard-pending") || "[]");
          if (pending.length && typeof window.getPropertiesStateForTest === "function") {
            const state = window.getPropertiesStateForTest();
            const current = expectedGeometry(state);
            const samples = JSON.parse(sessionStorage.getItem("scorecard-samples") || "[]");
            const now = absolute();
            const next = [];
            for (const item of pending) {
              if (!item.armed) {
                next.push({ ...item, armed: true });
                continue;
              }
              const matched =
                panelMatchesStore(state) &&
                current &&
                item.expected.x === current.x &&
                item.expected.y === current.y &&
                item.expected.width === current.width &&
                item.expected.height === current.height;
              if (matched) {
                const value = now - Number(item.start);
                if (Number.isFinite(value) && value >= 0) samples.push(String(value));
                continue;
              }
              // Superseded by a later store write before an armed rAF could match.
              if (
                current &&
                (item.expected.x !== current.x ||
                  item.expected.y !== current.y ||
                  item.expected.width !== current.width ||
                  item.expected.height !== current.height)
              ) {
                continue;
              }
              next.push(item);
            }
            sessionStorage.setItem("scorecard-pending", JSON.stringify(next));
            sessionStorage.setItem("scorecard-samples", JSON.stringify(samples));
          }
        } else {
          stampIfReady(true);
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

async function clearMarks(page) {
  await page.evaluate(() => {
    for (const key of [
      "scorecard-active",
      "scorecard-check",
      "scorecard-args",
      "scorecard-start-event",
      "scorecard-start",
      "scorecard-end",
      "scorecard-geometry-fp",
      "scorecard-pending",
      "scorecard-drag-armed",
      "scorecard-samples",
    ]) {
      sessionStorage.removeItem(key);
    }
  });
}

async function waitForMark(page, key) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const value = await page.evaluate((mark) => sessionStorage.getItem(mark), key).catch(() => null);
    if (value) return true;
    await page.waitForTimeout(20);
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
    return { ms: String(value) };
  });
}

async function stressIds(page, count) {
  return page.evaluate((n) => {
    if (typeof window.getPropertiesStateForTest !== "function") throw new Error("missing getPropertiesStateForTest");
    const ids = window.getPropertiesStateForTest().shapes.map((shape) => shape.id);
    if (ids.length < n) throw new Error(`expected >= ${n} shapes, got ${ids.length}`);
    return n >= ids.length ? ids : ids.slice(0, n);
  }, count);
}

async function selectIds(page, ids) {
  await page.evaluate((selectedIds) => {
    if (typeof window.setPropertiesSelectionForTest !== "function") {
      throw new Error("missing setPropertiesSelectionForTest");
    }
    window.setPropertiesSelectionForTest(selectedIds);
  }, ids);
  await page.waitForFunction(
    (n) =>
      typeof window.getPropertiesStateForTest === "function" &&
      window.getPropertiesStateForTest().selectedIds.length === n,
    ids.length,
    { timeout: 10000 },
  );
}

async function shapeHitPoint(page, shapeId) {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="shape"][data-shape-id="${id}"]`);
    if (!(el instanceof Element)) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }, shapeId);
}

async function prepare(page) {
  await page.waitForFunction(
    () =>
      typeof window.getPropertiesStateForTest === "function" &&
      window.getPropertiesStateForTest().shapes.length >= 500,
    null,
    { timeout: 30000 },
  );
  await page.getByTestId("properties-root").waitFor({ state: "visible", timeout: 15000 });
  await page.getByTestId("properties-panel").waitFor({ state: "visible", timeout: 15000 });

  if (interval === "select-all") {
    await selectIds(page, []);
    return { ids: await stressIds(page, 500) };
  }

  const count = interval === "drag-fanout" || interval === "field-edit" ? shapes : null;
  if (!count) throw new Error(`shapes required for ${interval}`);
  const ids = await stressIds(page, count);
  await selectIds(page, ids);
  await page.waitForFunction(() => window.__scorecardPanelMatchesStore && window.__scorecardPanelMatchesStore(), null, {
    timeout: 10000,
  });
  return { ids };
}

async function arm(page, args) {
  const check =
    interval === "drag-fanout" ? "dragFanout" : interval === "select-all" ? "panelSettled" : "fieldEdit";
  const startEvent = interval === "field-edit" ? "prop-enter" : "";
  await page.evaluate(
    ({ check, startEvent, args }) => {
      sessionStorage.setItem("scorecard-active", "1");
      sessionStorage.setItem("scorecard-check", check);
      sessionStorage.setItem("scorecard-args", JSON.stringify(args));
      sessionStorage.setItem("scorecard-start-event", startEvent);
      sessionStorage.removeItem("scorecard-start");
      sessionStorage.removeItem("scorecard-end");
      sessionStorage.removeItem("scorecard-geometry-fp");
      sessionStorage.removeItem("scorecard-pending");
      sessionStorage.setItem("scorecard-samples", "[]");
      sessionStorage.setItem("scorecard-drag-armed", "0");
    },
    { check, startEvent, args },
  );
}

async function act(page, prepared) {
  if (interval === "select-all") {
    await page.evaluate((ids) => {
      sessionStorage.setItem("scorecard-start", String(performance.timeOrigin + performance.now()));
      sessionStorage.removeItem("scorecard-end");
      window.setPropertiesSelectionForTest(ids);
    }, prepared.ids);
    return;
  }

  if (interval === "field-edit") {
    const field = page.getByTestId("prop-x");
    const current = await field.inputValue();
    const next = String(Number(current) + 25);
    await field.click();
    await field.fill(next);
    await page.evaluate((x) => {
      sessionStorage.setItem("scorecard-args", JSON.stringify({ x }));
    }, next);
    await field.press("Enter");
    return;
  }

  if (interval === "drag-fanout") {
    const anchorId = prepared.ids[0];
    const start = await shapeHitPoint(page, anchorId);
    if (!start) throw new Error("no drag start");
    await page.evaluate(() => {
      sessionStorage.setItem("scorecard-drag-armed", "1");
      sessionStorage.setItem("scorecard-samples", "[]");
    });
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 80, start.y + 40, { steps: 24 });
    await page.mouse.up();
    await page.evaluate(() => {
      sessionStorage.setItem("scorecard-drag-armed", "0");
    });
    await page.waitForFunction(
      () => JSON.parse(sessionStorage.getItem("scorecard-pending") || "[]").length === 0,
      null,
      { timeout: 5000 },
    ).catch(() => {});
    await page.waitForTimeout(50);
  }
}

async function attempt(page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await page.goto(`${baseURL}${pagePath}`, { waitUntil: "networkidle" });
  await clearMarks(page);
  const prepared = await prepare(page);
  const args =
    interval === "field-edit"
      ? { x: 0 }
      : interval === "select-all"
        ? { selectedCount: prepared.ids.length }
        : {};
  await arm(page, args);

  if (interval !== "drag-fanout") {
    const already = await page.evaluate(() => (window.__scorecardReady ? window.__scorecardReady() : false));
    if (already) return { ok: false, samples: [] };
  }

  await act(page, prepared);

  if (interval === "drag-fanout") {
    const samples = await page.evaluate(() => JSON.parse(sessionStorage.getItem("scorecard-samples") || "[]"));
    if (!Array.isArray(samples) || samples.length === 0) return { ok: false, samples: [] };
    return { ok: true, samples };
  }

  const ended = await waitForMark(page, "scorecard-end");
  if (!ended) return { ok: false, samples: [] };
  const sample = await readSample(page);
  if (sample == null) return { ok: false, samples: [] };
  return { ok: true, samples: [sample.ms] };
}

async function measure(page) {
  const samples = [];
  let failures = 0;
  for (let index = 0; index < runs; index += 1) {
    let result;
    try {
      result = await attempt(page);
    } catch (error) {
      console.error(error);
      failures += 1;
      break;
    }
    if (!result.ok) {
      failures += 1;
      break;
    }
    samples.push(...result.samples);
  }
  const ok = failures === 0 && samples.length > 0;
  return {
    ok,
    failures,
    samples_ms: ok ? samples : [],
    runs_completed: ok ? runs : 0,
  };
}

if (mode !== "latency") {
  console.error(`unsupported mode ${mode}`);
  process.exit(1);
}
if (!definitions[interval]) {
  console.error(`unsupported interval ${interval}`);
  process.exit(1);
}

const browser = await chromium.launch({
  headless: true,
  args: ["--disable-frame-rate-limit", "--disable-gpu-vsync"],
});
try {
  const context = await browser.newContext({ baseURL });
  await installWatcher(context);
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  const result = await measure(page);
  const payload = {
    definitions: {
      [interval]: definitions[interval],
    },
    interval,
    shapes,
    cpu_throttle_rate: cpu,
    interactions: {
      [interval]: result,
    },
  };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
} finally {
  await browser.close();
}
