
const fs = require("fs");
const dir = "/workspace/shootout-properties-results/diagnostics";
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".cpuprofile")).sort()) {
  const p = JSON.parse(fs.readFileSync(dir + "/" + f));
  const nodes = new Map(p.nodes.map((n) => [n.id, n]));
  const self = {};
  const dt = {};
  for (let i = 0; i < p.samples.length; i++) { const id = p.samples[i]; dt[id] = (dt[id] || 0) + (p.timeDeltas[i] || 0); }
  for (const n of p.nodes) {
    const cf = n.callFrame; const url = (cf.url || "").split("/").slice(-1)[0];
    const key = `${cf.functionName || "(anonymous)"}@${url}:${cf.lineNumber + 1} [${n.hitCount ? "" : ""}]`;
    self[key] = (self[key] || 0) + (dt[n.id] || 0);
  }
  const total = p.timeDeltas.reduce((s, x) => s + x, 0);
  console.log("== " + f + " total sampled " + (total / 1000).toFixed(1) + " ms");
  for (const [k, v] of Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 22)) console.log("   " + (v / 1000).toFixed(1).padStart(8) + " ms  " + k);
}
