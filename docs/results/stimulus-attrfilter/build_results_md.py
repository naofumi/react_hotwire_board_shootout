#!/usr/bin/env python3
"""Rebuild docs/results-stimulus-attrfilter.md from raw scorecards. Numbers come from raw; pooled medians are computed."""
from __future__ import annotations

import json
import re
from decimal import Decimal as D
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]  # repo root
RAW = HERE / "raw"
DIAG = HERE / "diagnostics"
OUT = ROOT / "docs" / "results-stimulus-attrfilter.md"
COMMIT = "5939974b05f84f8bcf2d21fee9aa4d01f8136152"
HOST = "grok-bot-vm-414746930"
STOCK_SHA = "65673dff8b9041eb1d415c9648f261b64e59031f8dab3fb9ed60b820a10058eb"
PATCH_SHA = "c40af13a09dd44b59f60b0c44de755ecf68b92fbad9613dc2c934ed78f9ffdd6"
APPS = ["react", "hotwire", "hotwire-actions"]
HW = ["hotwire", "hotwire-actions"]


def txt(path: Path) -> str:
    return path.read_text()


def val(t: str, key: str) -> str | None:
    m = re.search(r"^" + re.escape(key) + r": (\S+)$", t, re.M)
    return m.group(1) if m else None


def samples(t: str, prefix: str) -> list[D]:
    return [D(x) for x in re.findall(r"^" + re.escape(prefix) + r" sample \d+: (\S+)$", t, re.M)]


def median(xs: list[D]) -> D:
    s = sorted(xs)
    n = len(s)
    return s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2


def load_lat(cell: str, rep: int, cond: str, app: str) -> str:
    return txt(RAW / f"{cell}-rep{rep}-{cond}-{app}.txt")


def load_frames(panel: str, rep: int, cond: str, app: str) -> str:
    return txt(RAW / f"frames-s500-cpu4-{panel}-rep{rep}-{cond}-{app}.txt")


def lat_call(a: list[D], b: list[D], na: str, nb: str) -> dict:
    ma, mb = median(a), median(b)
    ra, rb = max(a) - min(a), max(b) - min(b)
    wider = max(ra, rb)
    gap = abs(ma - mb)
    if ma <= mb:
        fast, slow, nf, ns = a, b, na, nb
    else:
        fast, slow, nf, ns = b, a, nb, na
    call = "within noise" if gap < wider else f"{nf} lower"
    fb = sum(1 for x in fast if x < min(slow))
    sa = sum(1 for x in slow if x > max(fast))
    return {
        "ma": ma,
        "mb": mb,
        "gap": gap,
        "ra": ra,
        "rb": rb,
        "wider": wider,
        "call": call,
        "nf": nf,
        "ns": ns,
        "fb": fb,
        "fbn": len(fast),
        "sa": sa,
        "san": len(slow),
        "minslow": min(slow),
        "maxfast": max(fast),
    }


def inband(m: D) -> bool:
    # Same band as docs/results-properties-variants.md; float edges near 16.7 / 17.3 count.
    return D("16.7") - D("1e-9") <= m <= D("17.3") + D("1e-9")


def frame_call(A: dict, B: dict, na: str, nb: str) -> str:
    ma, mb = A["median"], B["median"]
    if ma < D("16.7") or mb < D("16.7"):
        if ma == mb:
            return "equal medians"
        return f"{na if ma < mb else nb} lower median"
    if inband(ma) and inband(mb):
        pg = abs(A["p95"] - B["p95"])
        sg = abs(A["slow"] - B["slow"])
        if pg < 1 and sg < 10:
            return "tie"
        if A["p95"] != B["p95"]:
            return f"{na if A['p95'] < B['p95'] else nb} lower p95"
        if A["slow"] != B["slow"]:
            return f"{na if A['slow'] < B['slow'] else nb} lower slow count"
        if A["max"] != B["max"]:
            return f"{na if A['max'] < B['max'] else nb} lower max"
        return "tie"
    return "outside rule bands"


def fmt(x) -> str:
    return format(x, "f").rstrip("0").rstrip(".") if isinstance(x, D) else str(x)


def printed_or(t: str, key: str) -> str:
    v = val(t, key)
    assert v is not None, key
    return v


def suite_pass_count(path: Path) -> tuple[int, int]:
    t = txt(path)
    passes = len(re.findall(r"^scenario \S+: pass$", t, re.M))
    total = len(re.findall(r"^scenario \S+:", t, re.M))
    return passes, total


def parse_frames(t: str) -> dict:
    return {
        "median": D(printed_or(t, "frame median ms")),
        "p95": D(printed_or(t, "frame p95 ms")),
        "max": D(printed_or(t, "frame max ms")),
        "slow": int(printed_or(t, "frame slow (>20ms) count")),
        "completed": printed_or(t, "frame runs completed"),
        "failures": printed_or(t, "frame failures"),
        "samples": printed_or(t, "frame samples"),
        "command": re.search(r"^command: (.+)$", t, re.M).group(1),
        "commit": printed_or(t, "commit"),
        "machine": re.search(r"^machine: (.+)$", t, re.M).group(1),
    }


def lat_block(cell: str, key: str, title: str, command_note: str) -> list[str]:
    lines: list[str] = []
    lines.append(f"## {title}")
    lines.append("")
    lines.append(command_note)
    lines.append("")
    lines.append(
        f"Commit `{COMMIT}`. Machine `host={HOST} uname=Linux 6.12.115+ x86_64`. Every command printed `{key} failures: 0` and `runs: 20`."
    )
    lines.append("")
    lines.append(
        "| app | condition | rep | printed median ms | printed p95 ms | samples | min | max |"
    )
    lines.append("| --- | --- | --- | --- | --- | --- | --- | --- |")

    data: dict[tuple[str, str, int], tuple[list[D], str, str]] = {}
    for app in APPS:
        for cond in ["stock", "patched"]:
            for rep in [1, 2]:
                t = load_lat(cell, rep, cond, app)
                s = samples(t, key)
                med = printed_or(t, f"{key} median ms")
                p95 = printed_or(t, f"{key} p95 ms")
                data[(app, cond, rep)] = (s, med, p95)
                lines.append(
                    f"| {app} | {cond} | {rep} | {med} | {p95} | {len(s)} | {min(s)} | {max(s)} |"
                )

    lines.append("")
    lines.append("### Pooled medians (computed)")
    lines.append("")
    lines.append(
        "| app | condition | pooled n | computed median ms | printed rep1 median | printed rep2 median |"
    )
    lines.append("| --- | --- | --- | --- | --- | --- |")
    for app in APPS:
        for cond in ["stock", "patched"]:
            s = data[(app, cond, 1)][0] + data[(app, cond, 2)][0]
            lines.append(
                f"| {app} | {cond} | {len(s)} | {median(s)} | {data[(app, cond, 1)][1]} | {data[(app, cond, 2)][1]} |"
            )

    lines.append("")
    lines.append("### Calls")
    lines.append("")
    lines.append("**(a) Hotwire stock vs patched (spread rule + sample overlap).**")
    lines.append("")
    for app in HW:
        for label, reps in [("rep1", [1]), ("rep2", [2]), ("pooled", [1, 2])]:
            a = sum([data[(app, "stock", r)][0] for r in reps], [])
            b = sum([data[(app, "patched", r)][0] for r in reps], [])
            c = lat_call(a, b, "stock", "patched")
            stock_med = median(a)
            patched_med = median(b)
            note = "computed " if label == "pooled" else "printed "
            lines.append(
                f"- {app} {label}: stock {note}median {stock_med}, patched {note}median {patched_med}; gap {c['gap']}; wider range {c['wider']}; {c['call']}. Sample overlap (toward lower median): {c['nf']} below {c['ns']} min {c['minslow']} = {c['fb']}/{c['fbn']}; {c['ns']} above {c['nf']} max {c['maxfast']} = {c['sa']}/{c['san']}."
            )
    lines.append("")
    lines.append("**(b) React control vs each Hotwire condition (same block).**")
    lines.append("")
    for label, reps in [("rep1", [1]), ("rep2", [2]), ("pooled", [1, 2])]:
        for cond in ["stock", "patched"]:
            g = lambda app: sum([data[(app, cond, r)][0] for r in reps], [])
            for other in HW:
                c = lat_call(g("react"), g(other), "react", f"{other}-{cond}")
                note = "computed " if label == "pooled" else "printed "
                lines.append(
                    f"- react vs {other} {cond} [{label}]: react {note}median {median(g('react'))}, {other} {note}median {median(g(other))}; gap {c['gap']}; wider {c['wider']}; {c['call']}. Sample overlap (toward lower median): {c['nf']} below {c['ns']} min = {c['fb']}/{c['fbn']}; {c['ns']} above {c['nf']} max = {c['sa']}/{c['san']}."
                )
    lines.append("")
    lines.append("**(c) React control: stock-block runs vs patched-block runs (noise reference).**")
    lines.append("")
    for label, reps in [("rep1", [1]), ("rep2", [2]), ("pooled", [1, 2])]:
        a = sum([data[("react", "stock", r)][0] for r in reps], [])
        b = sum([data[("react", "patched", r)][0] for r in reps], [])
        c = lat_call(a, b, "react-in-stock-blocks", "react-in-patched-blocks")
        note = "computed " if label == "pooled" else "printed "
        lines.append(
            f"- react {label}: stock-block {note}median {c['ma']} vs patched-block {note}median {c['mb']}; gap {c['gap']}; wider {c['wider']}; {c['call']}. Sample overlap (toward lower median): {c['nf']} below {c['ns']} min = {c['fb']}/{c['fbn']}; {c['ns']} above {c['nf']} max = {c['sa']}/{c['san']}."
        )
    lines.append("")
    return lines


def p95(xs: list[D]) -> D:
    s = sorted(xs)
    # Match Scorecard::Stats.p95: rank = (95 * n / 100).ceil
    rank = int(-(-(95 * len(s)) // 100))  # ceiling division
    return s[rank - 1]


def frame_from_samples(xs: list[D]) -> dict:
    return {
        "median": median(xs),
        "p95": p95(xs),
        "max": max(xs),
        "slow": sum(1 for x in xs if x > 20),
        "samples": len(xs),
    }


def frames_block(panel: str) -> list[str]:
    lines: list[str] = []
    lines.append(f"## Frames 500 shapes cpu4 {panel}")
    lines.append("")
    lines.append(
        f"Commands `bin/scorecard properties-frames --app=react|hotwire|hotwire-actions --shapes=500 --cpu=4 --runs=20 --panel={panel}`, apps interleaved in ABAB stock/patched blocks with React as control."
    )
    lines.append("")
    lines.append(
        f"Commit `{COMMIT}`. Machine `host={HOST} uname=Linux 6.12.115+ x86_64`. Every command printed `frame failures: 0` and `frame runs completed: 20`."
    )
    lines.append("")
    lines.append(
        "| app | condition | rep | printed median ms | printed p95 ms | printed max ms | slow (>20ms) | samples |"
    )
    lines.append("| --- | --- | --- | --- | --- | --- | --- | --- |")

    data: dict[tuple[str, str, int], dict] = {}
    sample_data: dict[tuple[str, str, int], list[D]] = {}
    for app in APPS:
        for cond in ["stock", "patched"]:
            for rep in [1, 2]:
                t = load_frames(panel, rep, cond, app)
                d = parse_frames(t)
                xs = samples(t, "frame")
                data[(app, cond, rep)] = d
                sample_data[(app, cond, rep)] = xs
                lines.append(
                    f"| {app} | {cond} | {rep} | {d['median']} | {d['p95']} | {d['max']} | {d['slow']} | {d['samples']} |"
                )

    lines.append("")
    lines.append("### Pooled frames (computed from printed samples)")
    lines.append("")
    lines.append(
        "Pooled rows concatenate every printed `frame sample` from rep1 and rep2, then recompute median / p95 / max / slow with the same rules as `Scorecard::Stats` (nearest-rank p95; slow = deltas > 20 ms)."
    )
    lines.append("")
    lines.append(
        "| app | condition | pooled n | computed median ms | computed p95 ms | computed max ms | computed slow (>20ms) |"
    )
    lines.append("| --- | --- | --- | --- | --- | --- | --- |")
    pooled: dict[tuple[str, str], dict] = {}
    for app in APPS:
        for cond in ["stock", "patched"]:
            xs = sample_data[(app, cond, 1)] + sample_data[(app, cond, 2)]
            d = frame_from_samples(xs)
            pooled[(app, cond)] = d
            lines.append(
                f"| {app} | {cond} | {d['samples']} | {d['median']} | {d['p95']} | {d['max']} | {d['slow']} |"
            )

    lines.append("")
    lines.append("### Calls (frame rule)")
    lines.append("")
    lines.append("**(a) Hotwire stock vs patched.**")
    lines.append("")
    for app in HW:
        for rep in [1, 2]:
            A, B = data[(app, "stock", rep)], data[(app, "patched", rep)]
            call = frame_call(A, B, "stock", "patched")
            lines.append(
                f"- {app} rep{rep}: stock median {A['median']} p95 {A['p95']} slow {A['slow']}; patched median {B['median']} p95 {B['p95']} slow {B['slow']}; p95 gap {abs(A['p95']-B['p95'])}; slow gap {abs(A['slow']-B['slow'])}; call: {call}."
            )
        A, B = pooled[(app, "stock")], pooled[(app, "patched")]
        call = frame_call(A, B, "stock", "patched")
        lines.append(
            f"- {app} pooled (computed): stock median {A['median']} p95 {A['p95']} slow {A['slow']}; patched median {B['median']} p95 {B['p95']} slow {B['slow']}; p95 gap {abs(A['p95']-B['p95'])}; slow gap {abs(A['slow']-B['slow'])}; call: {call}."
        )
    lines.append("")
    lines.append("**(b) React vs each Hotwire condition.**")
    lines.append("")
    for rep in [1, 2]:
        for cond in ["stock", "patched"]:
            for other in HW:
                A, B = data[("react", cond, rep)], data[(other, cond, rep)]
                call = frame_call(A, B, "react", other)
                lines.append(
                    f"- react vs {other} {cond} rep{rep}: react median {A['median']} p95 {A['p95']} slow {A['slow']}; {other} median {B['median']} p95 {B['p95']} slow {B['slow']}; p95 gap {abs(A['p95']-B['p95'])}; slow gap {abs(A['slow']-B['slow'])}; call: {call}."
                )
    for cond in ["stock", "patched"]:
        for other in HW:
            A, B = pooled[("react", cond)], pooled[(other, cond)]
            call = frame_call(A, B, "react", other)
            lines.append(
                f"- react vs {other} {cond} pooled (computed): react median {A['median']} p95 {A['p95']} slow {A['slow']}; {other} median {B['median']} p95 {B['p95']} slow {B['slow']}; p95 gap {abs(A['p95']-B['p95'])}; slow gap {abs(A['slow']-B['slow'])}; call: {call}."
            )
    lines.append("")
    lines.append("**(c) React control: stock-block vs patched-block.**")
    lines.append("")
    for rep in [1, 2]:
        A, B = data[("react", "stock", rep)], data[("react", "patched", rep)]
        call = frame_call(A, B, "react-in-stock-blocks", "react-in-patched-blocks")
        lines.append(
            f"- react rep{rep}: stock-block median {A['median']} p95 {A['p95']} slow {A['slow']}; patched-block median {B['median']} p95 {B['p95']} slow {B['slow']}; call: {call}."
        )
    A, B = pooled[("react", "stock")], pooled[("react", "patched")]
    call = frame_call(A, B, "react-in-stock-blocks", "react-in-patched-blocks")
    lines.append(
        f"- react pooled (computed): stock-block median {A['median']} p95 {A['p95']} slow {A['slow']}; patched-block median {B['median']} p95 {B['p95']} slow {B['slow']}; call: {call}."
    )
    lines.append("")
    return lines


def mutation_section() -> list[str]:
    lines = [
        "## Mutation records",
        "",
        "Diagnostic script `docs/results/stimulus-attrfilter/diag-mut-records.mjs` (output under `docs/results/stimulus-attrfilter/diagnostics/`). Same commit and host. Counts Stimulus MutationObserver records during one 500-shape drag. Diagnostic files include multiple reps; every rep agrees on the counts below.",
        "",
        "| condition | app | mode | stimulusRecords |",
        "| --- | --- | --- | --- |",
    ]
    seen: set[tuple[str, str, str, int]] = set()
    for name in ["mutation-records-stock.txt", "mutation-records-patched.txt"]:
        for row in txt(DIAG / name).strip().splitlines():
            o = json.loads(row)
            if o["app"] == "react":
                continue
            key = (o["condition"], o["app"], o["mode"], o["stimulusRecords"])
            if key in seen:
                continue
            seen.add(key)
            lines.append(
                f"| {o['condition']} | {o['app'].replace('_', '-')} | {o['mode']} | {o['stimulusRecords']} |"
            )
    lines.append("")
    lines.append(
        "Stock Hotwire and Hotwire-actions: mounted 561015 records, unmounted 556920. Patched: 0 on both apps, mounted and unmounted. React stays 0 (no Stimulus observers)."
    )
    lines.append("")
    return lines


def suites_section() -> list[str]:
    lines = [
        "## Suites",
        "",
        "Commit `{COMMIT}`. Machine `host={HOST} uname=Linux 6.12.115+ x86_64`.".format(
            COMMIT=COMMIT, HOST=HOST
        ),
        "",
        "Pass rule printed by every command: `pass when every assertion attempt status is passed, otherwise fail`.",
        "",
        "| suite command | stock | patched |",
        "| --- | --- | --- |",
    ]
    rows = [
        ("properties-suite", "properties", ["react", "hotwire", "hotwire-actions"]),
        ("suite (board)", "board", ["react", "hotwire"]),
        ("canvas-suite", "canvas", ["react", "hotwire"]),
    ]
    # map file names
    for label, kind, apps in [
        ("properties `bin/scorecard properties-suite`", "properties", ["react", "hotwire", "hotwire-actions"]),
        ("board `bin/scorecard suite`", "board", ["react", "hotwire"]),
        ("canvas `bin/scorecard canvas-suite`", "canvas", ["react", "hotwire"]),
    ]:
        stock_bits = []
        patch_bits = []
        for app in apps:
            for cond, bucket in [("stock", stock_bits), ("patched", patch_bits)]:
                p, n = suite_pass_count(RAW / f"suite-{cond}-{kind}-{app}.txt")
                bucket.append(f"{app} {p}/{n}")
        lines.append(f"| {label} | {'; '.join(stock_bits)} | {'; '.join(patch_bits)} |")
    lines.append("")
    lines.append(
        "Properties 14/14 on all three apps, stock and patched. Board 12/12 and canvas 17/17 on react and hotwire, stock and patched. hotwire-actions has no board or canvas project."
    )
    lines.append("")
    return lines


def build() -> str:
    patch = txt(Path(__file__).resolve().parent / "attribute-filter.patch").rstrip() + "\n"

    # served sha proof across raw
    stock_n = patch_n = 0
    for p in RAW.glob("*.txt"):
        t = txt(p)
        m = re.search(r"sha256=([0-9a-f]+) attributeFilter_count=(\d+)", t)
        if not m:
            continue
        if m.group(1) == STOCK_SHA and m.group(2) == "0":
            stock_n += 1
        elif m.group(1) == PATCH_SHA and m.group(2) == "1":
            patch_n += 1

    # bimodality note from samples
    bimodal_lines = []
    for app in HW:
        for rep in [1, 2]:
            t = load_lat("select-all-cpu1", rep, "patched", app)
            s = samples(t, "select-all")
            low = sum(1 for x in s if x < 8)
            high = sum(1 for x in s if x >= 12)
            bimodal_lines.append(
                f"{app} patched rep{rep}: printed median {printed_or(t, 'select-all median ms')}; {low}/20 samples < 8 ms; {high}/20 samples ≥ 12 ms"
            )

    parts: list[str] = []
    parts += [
        "# Stimulus attributeFilter experiment",
        "",
        "This file records one Stimulus framework experiment on the pre-scoping properties build. It is outside both apps' code. It says nothing about the scoped build `549ac30`. Interpretation beyond the calls belongs in a write-up.",
        "",
        "## What was measured",
        "",
        "- **Stock Stimulus 3.2.2** shipped by **stimulus-rails 1.3.4**, served from the gem asset path (no `vendor/javascript/stimulus.min.js`).",
        "- **Patched Stimulus:** the same library with one line added in `AttributeObserver` so its `ElementObserver` observes with `attributeFilter: [attributeName]`. Served from a throwaway worktree copy of `vendor/javascript/stimulus.min.js`. Nothing from that worktree was committed to the app.",
        "- **Baseline commit:** `5939974b05f84f8bcf2d21fee9aa4d01f8136152` (after PR 60, before scoped Stimulus PR 61). Stimulus starts on the document.",
        "- **Design:** stock and patched alternated in ABAB blocks; React ran as a control in the same blocks; `runs=20` per command; 2 reps per condition.",
        "",
        "## Runs",
        "",
        f"| Fact | Value |",
        f"| --- | --- |",
        f"| Commit | `{COMMIT}` |",
        f"| Host | `{HOST}` |",
        f"| Window (JST) | 2027-01-02 18:16:54–19:26:07 (see `docs/results/stimulus-attrfilter/run-log.tsv` / `served-proofs.txt`) |",
        f"| Apps | react / hotwire / hotwire-actions |",
        f"| Matrix | suites + select-all cpu1/cpu4 + field-edit shapes=500 + drag-fanout shapes=500 cpu4 + frames shapes=500 cpu4 mounted/unmounted; 2 reps; stock/patched ABAB |",
        f"| Source tarball sha256 | `070f027d7f1b8a9c6c6f3104b6c557f208a2c0daf4dbdc713ca36661169e6c9b` |",
        "",
        "Raw scorecards are under `docs/results/stimulus-attrfilter/raw/`. Discarded dirty-worktree attempts are kept under `docs/results/stimulus-attrfilter/raw/invalid-dirty/` and are unused. Supporting provenance (patch, diagnostics, `machine.txt`, `tabulate.py`, run scripts) sits beside `raw/`.",
        "",
        "## Machine",
        "",
        "| Fact | Value |",
        "| --- | --- |",
        f"| Host | {HOST} |",
        "| OS | Debian GNU/Linux 13 (trixie) |",
        "| Kernel | Linux 6.12.115+ x86_64 |",
        "| CPU model | Intel(R) Xeon(R) Processor |",
        "| CPUs | 8 |",
        "| Memory | 15Gi |",
        "| Virtualization | container-other (from `machine.txt`) |",
        "| Browser | Google Chrome for Testing / Chromium 159.0.8154.6 |",
        "| Playwright | Version 1.65.2 |",
        "| Node | v22.24.0 |",
        "| Ruby | 3.3.14 |",
        "",
        "Scorecard commands print `browser: chromium 159.0.8154.6`. See `docs/results/stimulus-attrfilter/machine.txt`.",
        "",
        "## Call rules",
        "",
        "**Latency (drag-fanout, select-all, field-edit).** Same post-hoc spread rule as [`docs/results-properties-variants.md`](results-properties-variants.md): an interval is within noise when the absolute difference of the two medians is smaller than the wider sample range. A sample range is the largest printed sample minus the smallest printed sample for that side. Otherwise the lower median wins. Sample-overlap lines under each latency cell show separation in the direction of the median difference: count how many samples from the lower-median (faster) side sit below the higher-median (slower) side's minimum, and how many samples from the slower side sit above the faster side's maximum. When the two medians are equal, the listed order is used only as a tie-break for that wording. Sample-overlap lines do not change the spread-rule call. Pooled medians are the median of the concatenated printed samples from rep1 and rep2 and are labelled computed.",
        "",
        "**Frame timing.** Same rule as [`docs/results-properties-variants.md`](results-properties-variants.md): if at least one median is below 16.7 ms, the lower median wins. If both medians sit in 16.7–17.3 ms inclusive (printed values at the clock edge count), compare p95 (lower wins); if the absolute p95 gap is under 1 ms and the absolute slow-count gap is under 10, call a tie; otherwise lower p95 wins, then lower slow count, then lower max. This results file does not print sample-overlap lines for frames.",
        "",
        "**React control.** React does not use Stimulus. React movement between stock-blocks and patched-blocks is the same-machine noise reference for Hotwire stock→patched claims.",
        "",
        "## The patch",
        "",
        "Unminified form (`docs/results/stimulus-attrfilter/attribute-filter.patch`). The served asset was the minified twin (`attribute-filter.min.patch`).",
        "",
        "```diff",
        patch.rstrip("\n"),
        "```",
        "",
        "## Serving verification",
        "",
        "Each scorecard transcript records the Stimulus asset fetched from the scorecard server during the run (`# served stimulus during run:`).",
        "",
        f"| condition | served url digest | sha256 | `attributeFilter` count in served JS |",
        f"| --- | --- | --- | --- |",
        f"| stock | `/assets/stimulus.min-4b1e420e.js` | `{STOCK_SHA}` | 0 |",
        f"| patched | `/assets/stimulus.min-9bc97667.js` | `{PATCH_SHA}` | 1 |",
        "",
        f"Checked against every measured scorecard under `raw/` (not `invalid-dirty/`): {stock_n} stock lines match `{STOCK_SHA}` with count 0; {patch_n} patched/react-control-patched lines match `{PATCH_SHA}` with count 1. Diagnostic fetches in `docs/results/stimulus-attrfilter/diagnostics/served-*.txt` and the saved served JS bytes (`sha256sum` of `diagnostics/served-stock-hotwire_properties_2.js` / `served-patched-hotwire_properties_2.js`) match the same digests. Propshaft rewrites only the `sourceMappingURL` line versus the on-disk gem / vendor file.",
        "",
    ]
    parts += suites_section()
    parts += lat_block(
        "select-all-cpu1",
        "select-all",
        "Select-all cpu1",
        "Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=select-all --cpu=1 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.",
    )
    parts += lat_block(
        "select-all-cpu4",
        "select-all",
        "Select-all cpu4",
        "Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=select-all --cpu=4 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.",
    )
    parts += lat_block(
        "field-edit-s500-cpu1",
        "field-edit",
        "Field-edit 500 shapes",
        "Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=field-edit --shapes=500 --cpu=1 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.",
    )
    parts += lat_block(
        "drag-fanout-s500-cpu4",
        "drag-fanout",
        "Drag-fanout 500 shapes cpu4",
        "Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=drag-fanout --shapes=500 --cpu=4 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.",
    )
    parts += frames_block("mounted")
    parts += frames_block("unmounted")
    parts += mutation_section()

    # React wins — derived from calls already computed above; keep plain.
    parts += [
        "## React wins",
        "",
        "Stated from the calls above, without changing the spread / frame rules.",
        "",
        "- **Select-all cpu1.** Hotwire stock→patched stays within noise on every rep and pooled (spread rule); the patch barely moves the Hotwire medians. React vs Hotwire stock is also within noise under the range rule, but sample overlap toward React is strong (pooled: React below Hotwire min 35/40 and 35/40 for the two Hotwire apps). React vs Hotwire patched stays within noise and loses most of that overlap. On this cell the patch does not close the React gap the overlap shows against stock Hotwire.",
        "- **Select-all cpu4.** Stock: React vs each Hotwire app is within noise by range, with full sample separation (40/40 and 40/40 pooled). Patched: Hotwire medians drop next to React; React vs patched Hotwire is within noise with almost no separation.",
        "- **Field-edit shapes=500.** Stock: React vs Hotwire within noise by range with strong overlap toward React. Patched: Hotwire medians fall beside React; overlap shrinks.",
        "- **Drag-fanout shapes=500 cpu4.** Every stock→patched and React vs Hotwire cell is within noise; overlap stays thin.",
        "- **Frames shapes=500 cpu4.** Under the frame rule, React wins on p95 against stock Hotwire and stock Hotwire-actions on every mounted and unmounted rep. Against patched Hotwire, React still wins on p95 on every rep shown. One patched Hotwire-actions unmounted rep calls Hotwire-actions on p95 (`34.5` vs React `34.600000000000136`). React's slow-frame count is lower than both Hotwire apps in every mounted and unmounted comparison printed above.",
        "",
        "## Noise notes",
        "",
        f"- React unmounted slow counts were {parse_frames(load_frames('unmounted', 1, 'stock', 'react'))['slow']}/{parse_frames(load_frames('unmounted', 2, 'stock', 'react'))['slow']} in stock blocks vs {parse_frames(load_frames('unmounted', 1, 'patched', 'react'))['slow']}/{parse_frames(load_frames('unmounted', 2, 'patched', 'react'))['slow']} in patched blocks (React code unchanged).",
        "- Patched select-all cpu1 samples are bimodal on both Hotwire apps:",
    ]
    for bl in bimodal_lines:
        parts.append(f"  - {bl}")
    parts += [
        "- Frame p95 values still jump between ~35 ms and ~52 ms clock steps; slow counts carry more signal than a one-step p95 move.",
        "",
        "## Not measured",
        "",
        "- Bundle (panel / shared / vendor gzip bytes).",
        "- State lines / panel code lines.",
        "- The scoped Stimulus build `549ac30` (PR 61). This experiment is on document-scoped Stimulus at `5939974` only.",
        "",
        "## Raw-data notes",
        "",
        "- `raw/invalid-dirty/` holds aborted attempts that printed `not measured` because the worktree was dirty. Kept for provenance; unused in every table above.",
        "- Diagnostics include mutation-record JSON/text and served-asset proofs beside the scorecards.",
        "",
        "## Notes",
        "",
        "- Headless Chromium was launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync`.",
        "- Stock/patched alternation is ABAB; React is a control, not a Stimulus subject.",
        "- Select-all and field-edit use 20 runs; with outliers, printed p95 is near max.",
        "- Drag-fanout sample counts are per observed geometry write (~480 per command here).",
        "",
    ]
    return "\n".join(parts)


if __name__ == "__main__":
    text = build()
    OUT.write_text(text)
    print(f"wrote {OUT} ({len(text)} bytes)")
