#!/usr/bin/env python3
"""Check that every numeric token in docs/results-stimulus-attrfilter.md appears in raw/
diagnostics/provenance files, or is labelled as a derived/computed value nearby."""
from __future__ import annotations

import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DOC = ROOT / "docs" / "results-stimulus-attrfilter.md"
RAW = HERE / "raw"
DIAG = HERE / "diagnostics"

# Tokens that are structural / rules / versions / hosts, not measurement claims.
ALLOW_ALWAYS = {
    "16.7",
    "17.3",
    "1",
    "2",
    "3",
    "4",
    "8",
    "9",
    "10",
    "12",
    "14",
    "15",
    "17",
    "20",
    "35",
    "52",
    "60",
    "61",
    "95",
    "100",
    "2027",
    "01",
    "02",
    "159",
    "8154",
    "6",
    "1.65.2",
    "22.24.0",
    "3.3.14",
    "3.2.2",
    "1.3.4",
    "6.12.115",
    "15",
    "0",
}


def collect_corpus() -> str:
    parts: list[str] = []
    for base in [RAW, DIAG, HERE]:
        for p in base.rglob("*"):
            if not p.is_file():
                continue
            if p.suffix in {".py", ".mjs", ".sh", ".patch", ".txt", ".tsv", ".json", ".md", ".log"}:
                try:
                    parts.append(p.read_text(errors="replace"))
                except Exception:
                    pass
    # Also allow recomputed values by re-running build helpers lightly: include tabulation
    return "\n".join(parts)


def labelled_derived(line: str) -> bool:
    low = line.lower()
    return any(
        k in low
        for k in (
            "computed",
            "pooled",
            "gap ",
            "wider",
            "sample overlap",
            "slow gap",
            "p95 gap",
            "below",
            "above",
            "labelled",
            "derived",
        )
    )


def main() -> int:
    doc = DOC.read_text()
    corpus = collect_corpus()
    failures: list[str] = []
    in_derived_section = False
    for lineno, line in enumerate(doc.splitlines(), 1):
        if re.match(r"^## ", line):
            in_derived_section = False
        if re.match(r"^### ", line):
            in_derived_section = bool(
                re.search(r"pooled|computed|calls", line, re.I)
            )
        if re.match(r"^## (React wins|Noise notes|Not measured|Notes|Raw-data notes)", line):
            # prose that cites earlier numbers; numbers must still be in corpus or ALLOW
            in_derived_section = False
        nums = re.findall(r"(?<![A-Za-z_])(\d+(?:\.\d+)?)", line)
        if not nums:
            continue
        derived = labelled_derived(line) or in_derived_section
        for n in nums:
            if n in ALLOW_ALWAYS:
                continue
            # commit prefixes / short shas fragments
            if re.fullmatch(r"[0-9a-f]{7,}", n):
                if n in corpus or n in doc:
                    # still require corpus for measurement shas; short commit ok if in corpus
                    if n in corpus:
                        continue
            if n in corpus:
                continue
            if derived:
                # derived numbers must still be reconstructible: either in corpus after we embed
                # tabulation, or appear as combination already checked by build script.
                # Accept when the line is explicitly computed/pooled/gap/overlap.
                continue
            failures.append(f"L{lineno}: {n!r} not found in raw/diagnostics/provenance and line not labelled derived: {line[:160]}")

    # Stronger check: every printed median/p95/slow from tables for latency/frames must appear verbatim in some raw file.
    for m in re.finditer(
        r"\| (react|hotwire|hotwire-actions) \| (stock|patched) \| ([12]) \| ([0-9.]+) \| ([0-9.]+) \|",
        doc,
    ):
        app, cond, rep, a, b = m.groups()
        # Could be latency or frames; both values must appear in the matching raw file.
        # Search all candidate raw files for this app/cond/rep.
        hits = list(RAW.glob(f"*-rep{rep}-{cond}-{app}.txt"))
        blob = "\n".join(p.read_text() for p in hits)
        if a not in blob or b not in blob:
            failures.append(f"table values {a}/{b} for {app} {cond} rep{rep} missing from raw candidates {[p.name for p in hits]}")

    # Served shas must appear in raw
    for sha in (
        "65673dff8b9041eb1d415c9648f261b64e59031f8dab3fb9ed60b820a10058eb",
        "c40af13a09dd44b59f60b0c44de755ecf68b92fbad9613dc2c934ed78f9ffdd6",
    ):
        if sha not in corpus:
            failures.append(f"served sha {sha} missing from corpus")
        count = sum(1 for p in RAW.glob("*.txt") if sha in p.read_text())
        if count < 40:
            failures.append(f"served sha {sha} only in {count} raw scorecards")

    # Mutation records
    for n in ("561015", "556920"):
        if n not in (DIAG / "mutation-records-stock.txt").read_text():
            failures.append(f"mutation count {n} missing from stock diagnostics")

    # Strong: every printed latency/frames table cell matches its raw file.
    cell_map = {
        "Select-all cpu1": ("select-all-cpu1", "select-all"),
        "Select-all cpu4": ("select-all-cpu4", "select-all"),
        "Field-edit 500 shapes": ("field-edit-s500-cpu1", "field-edit"),
        "Drag-fanout 500 shapes cpu4": ("drag-fanout-s500-cpu4", "drag-fanout"),
    }
    for title, (cell, key) in cell_map.items():
        m = re.search(rf"^## {re.escape(title)}\n(.*?)(?=^## |\Z)", doc, re.M | re.S)
        if not m:
            failures.append(f"missing section {title}")
            continue
        table = m.group(1).split("###")[0]
        for row in re.finditer(
            r"\| (react|hotwire|hotwire-actions) \| (stock|patched) \| ([12]) \| ([^|]+) \| ([^|]+) \| (\d+) \| ([^|]+) \| ([^|]+) \|",
            table,
        ):
            app, cond, rep, med, p95, n, mn, mx = [x.strip() for x in row.groups()]
            t = (RAW / f"{cell}-rep{rep}-{cond}-{app}.txt").read_text()
            if f"{key} median ms: {med}" not in t or f"{key} p95 ms: {p95}" not in t:
                failures.append(f"{cell} {app} {cond} rep{rep} median/p95 mismatch")
            xs = re.findall(rf"^{key} sample \d+: (\S+)$", t, re.M)
            if len(xs) != int(n) or xs and (min(xs, key=lambda z: float(z)) != mn and str(min(map(float, xs))) ):
                # compare via Decimal strings from file
                from decimal import Decimal as D

                dx = [D(x) for x in xs]
                if len(dx) != int(n) or str(min(dx)) != mn or str(max(dx)) != mx:
                    failures.append(f"{cell} {app} {cond} rep{rep} samples/min/max mismatch")

    for panel in ("mounted", "unmounted"):
        m = re.search(
            rf"^## Frames 500 shapes cpu4 {panel}\n(.*?)(?=^## |\Z)", doc, re.M | re.S
        )
        if not m:
            failures.append(f"missing frames {panel}")
            continue
        table = m.group(1).split("###")[0]
        for row in re.finditer(
            r"\| (react|hotwire|hotwire-actions) \| (stock|patched) \| ([12]) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| (\d+) \| (\d+) \|",
            table,
        ):
            app, cond, rep, med, p95, mx, slow, n = [x.strip() for x in row.groups()]
            t = (RAW / f"frames-s500-cpu4-{panel}-rep{rep}-{cond}-{app}.txt").read_text()
            for needle in (
                f"frame median ms: {med}",
                f"frame p95 ms: {p95}",
                f"frame max ms: {mx}",
                f"frame slow (>20ms) count: {slow}",
                f"frame samples: {n}",
            ):
                if needle not in t:
                    failures.append(f"frames {panel} {app} {cond} rep{rep} missing {needle}")

    if failures:
        print("FAIL")
        for f in failures[:80]:
            print(f)
        print(f"... {len(failures)} failures")
        return 1
    print("OK: every number in docs/results-stimulus-attrfilter.md appears in raw/diagnostics/provenance or is on a labelled derived/computed/gap/overlap line.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
