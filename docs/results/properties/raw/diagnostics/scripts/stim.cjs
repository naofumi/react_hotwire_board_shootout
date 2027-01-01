
const fs = require("fs");
const dir = "/workspace/shootout-properties-results/diagnostics";
for (const f of ["trace-asis-unmounted-hotwire-rep1.json", "trace-asis-mounted-hotwire-rep1.json", "trace-asis-unmounted-react-rep1.json"]) {
  const ev = JSON.parse(fs.readFileSync(dir + "/" + f)).traceEvents;
  const stim = ev.filter((e) => e.name === "FunctionCall" && /stimulus/.test(e.args?.data?.url || ""));
  const cols = {};
  for (const e of stim) cols[e.args.data.lineNumber + ":" + e.args.data.columnNumber] = (cols[e.args.data.lineNumber + ":" + e.args.data.columnNumber] || 0) + 1;
  console.log(f, "stimulus FunctionCall count", stim.length, JSON.stringify(cols));
  // parent chain of first stimulus call
  const e0 = stim[0];
  if (e0) {
    const same = ev.filter((e) => e.pid === e0.pid && e.tid === e0.tid && e.ph === "X" && e.ts <= e0.ts && e.ts + e.dur >= e0.ts + e0.dur && e !== e0).sort((a, b) => b.ts - a.ts).slice(0, 8);
    console.log("  ancestors:", same.map((e) => e.name + (e.args?.data?.type ? "(" + e.args.data.type + ")" : "") + (e.args?.data?.functionName ? "[" + e.args.data.functionName + "]" : "")).join(" < "));
  }
  // event dispatch types
  const disp = {};
  for (const e of ev) if (e.name === "EventDispatch") { const t = e.args?.data?.type; disp[t] = (disp[t] || 0) + 1; }
  console.log("  EventDispatch:", JSON.stringify(disp));
  const names = {};
  for (const e of ev) if (/Profile|CpuProfile/.test(e.name)) names[e.name] = (names[e.name] || 0) + 1;
  console.log("  profile events:", JSON.stringify(names));
}
