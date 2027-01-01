
const fs = require("fs");
const dir = "/workspace/shootout-properties-results/diagnostics";
for (const f of fs.readdirSync(dir).filter((f) => f.startsWith("trace-") && f.endsWith(".json") && f !== "trace-runs.json").sort()) {
  const ev = JSON.parse(fs.readFileSync(dir + "/" + f)).traceEvents;
  // find renderer main thread
  const threads = {};
  for (const e of ev) if (e.name === "thread_name") threads[e.pid + ":" + e.tid] = e.args.name;
  const mainKey = Object.keys(threads).find((k) => threads[k] === "CrRendererMain");
  const [pid, tid] = mainKey.split(":").map(Number);
  const main = ev.filter((e) => e.pid === pid && e.tid === tid && e.ph === "X" && e.dur != null).sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  // window: from first mouse event to last
  const inputs = main.filter((e) => e.name === "EventDispatch" && /mouse|pointer/i.test(e.args?.data?.type || ""));
  const t0 = inputs.length ? inputs[0].ts : main[0].ts;
  const t1 = inputs.length ? inputs[inputs.length - 1].ts + inputs[inputs.length - 1].dur : main[main.length - 1].ts;
  const inWin = main.filter((e) => e.ts >= t0 && e.ts + e.dur <= t1 + 1);
  // self time
  const stack = [];
  const self = {}; const total = {}; const count = {};
  for (const e of inWin) {
    while (stack.length && stack[stack.length - 1].ts + stack[stack.length - 1].dur <= e.ts) stack.pop();
    if (stack.length) stack[stack.length - 1].childDur = (stack[stack.length - 1].childDur || 0) + e.dur;
    stack.push(e);
  }
  for (const e of inWin) { self[e.name] = (self[e.name] || 0) + (e.dur - (e.childDur || 0)); total[e.name] = (total[e.name] || 0) + e.dur; count[e.name] = (count[e.name] || 0) + 1; }
  const top = Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k}=${(v / 1000).toFixed(1)}ms(n=${count[k]})`);
  // JS function self time
  const fn = {};
  for (const e of inWin) if (e.name === "FunctionCall" || e.name === "v8.callFunction") { const d = e.args?.data || {}; const key = `${d.functionName || "(anon)"}@${(d.url || "").split("/").slice(-1)[0]}:${d.lineNumber}`; fn[key] = (fn[key] || 0) + (e.dur - (e.childDur || 0)); }
  const topfn = Object.entries(fn).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k}=${(v / 1000).toFixed(1)}`);
  const busy = inWin.filter((e) => !stack.includes(e));
  const roots = inWin.filter((e) => e.name === "RunTask" || e.name === "ThreadControllerImpl::RunTask");
  const rootDur = roots.reduce((s, e) => s + e.dur, 0);
  console.log(`== ${f} window=${((t1 - t0) / 1000).toFixed(1)}ms mainThreadTask=${(rootDur / 1000).toFixed(1)}ms`);
  console.log("  self: " + top.join(", "));
  console.log("  js: " + topfn.join(", "));
}
