# Properties variants scorecard

Definitions for each row are in [`docs/plan-properties.md`](plan-properties.md), [`docs/plan-properties-actions.md`](plan-properties-actions.md), and [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md). This file only records measured numbers and calls for two properties-panel variants against the baseline apps. Interpretation belongs in a later write-up.

## What was measured

- **Variant A, `hotwire-actions` (PR 60):** Hotwire panel that wires DOM events with Stimulus `data-action` instead of `addEventListener` in `connect` / `disconnect`. Same explicit store as Hotwire.
- **Change B, scoped Stimulus (PR 61, commit `549ac30`):** on both Hotwire properties pages, Stimulus starts on the panel `<aside>` instead of the document, and the canvas boots from the entry, so Stimulus MutationObservers no longer see canvas attribute writes. With `--panel=unmounted` there is no Stimulus at all. React is unchanged.

## Runs

| Run | Commit | Window (JST) | Apps | Matrix |
| --- | --- | --- | --- | --- |
| Before | `5939974b05f84f8bcf2d21fee9aa4d01f8136152` (after PR 60, before PR 61) | 2027-01-02 08:48:55–09:37:34 | react / hotwire / hotwire-actions interleaved per step | 78 commands, `runs=20` |
| After | `549ac30e1bdb9f9197bf1006ef54bb0563ca45b1` | 2027-01-02 09:44:56–10:28:55 | same three apps interleaved | same 78-command matrix, `runs=20` |
| Before static re-run | `5939974b05f84f8bcf2d21fee9aa4d01f8136152` | 2027-01-02 10:30:12–10:31:16 | react / hotwire / hotwire-actions | bundle, state-lines, suite only (9 commands) |

Both full matrices ran on host `grok-bot-vm-414746930`. See `docs/results/properties-variants/raw/before-5939974/machine.txt` and `docs/results/properties-variants/raw/after-549ac30/machine.txt`. Raw transcripts are under `docs/results/properties-variants/raw/`. Source tarball sha256 `00f188b523f92b69abc80851afe8ff9e6ef74a51cc7fa54da4602703b0eaa4f0`. Large `.json` traces were not included in the delivered archive.

### Provenance incident

When the after run started, its queue briefly pointed at the before results folder and overwrote the before bundle, state-lines, and suite files with `549ac30` output, and appended rows to the before `run-log.tsv` (rows starting after `09:37:34` belong to that aborted start). Those polluted files are kept in `docs/results/properties-variants/raw/before-5939974/overwritten-by-549ac30/` (README inside). Before static numbers in the tables below come from `docs/results/properties-variants/raw/before-5939974/rerun-static-5939974/`, re-run at `5939974` at 10:30–10:31 JST in a separate worktree. Before latency and frames files in `before-5939974/` are untouched originals.

## Machine

| Fact | Value |
| --- | --- |
| Host | grok-bot-vm-414746930 |
| OS | Debian GNU/Linux 13 (trixie) |
| Kernel | Linux 6.12.115+ x86_64 |
| CPU model | Intel(R) Xeon(R) Processor |
| CPUs | 8 |
| Memory | 15Gi |
| Hypervisor vendor | KVM |
| Virtualization type | full |
| Browser | Google Chrome for Testing 159.0.8154.6 |
| Playwright | Version 1.65.2 |
| Node | v22.24.0 |
| Ruby | 3.3.14 |

Scorecard commands print `browser: chromium 159.0.8154.6`. `machine.txt` prints `Google Chrome for Testing 159.0.8154.6`.

## Call rules

**Latency (drag-fanout, select-all, field-edit).** Same post-hoc spread rule as [`docs/results-properties.md`](results-properties.md) / [`docs/results-canvas.md`](results-canvas.md) / [`docs/results.md`](results.md): an interval is within noise when the absolute difference of the two medians is smaller than the wider sample range. A sample range is the largest printed sample minus the smallest printed sample for that app and that interval. Otherwise the lower median wins. The range rule is crude with 20 runs and an outlier; the sample-overlap lines under each latency cell show separation in the direction of the median difference: count how many samples from the lower-median (faster) side sit below the higher-median (slower) side's minimum, and how many samples from the slower side sit above the faster side's maximum. When the two medians are equal, the listed order is used only as a tie-break for that wording. Sample-overlap lines do not change the spread-rule call.

**Frame timing.** Same rule as [`docs/results-properties.md`](results-properties.md): if at least one median is below 16.7 ms, the lower median wins. If both medians sit in 16.7–17.3 ms inclusive of the printed values in that band, compare p95 (lower wins); if the absolute p95 gap is under 1 ms and the absolute slow-count gap is under 10, call a tie; otherwise lower p95 wins, then lower slow count, then lower max. Printed medians of the form `16.6999…` are treated as the 16.7 ms clock edge (in band). This results file does not print sample-overlap lines for frames.

**Before/after tempering.** React did not change between commits. React before→after movement is the same-machine noise reference. Every before/after claim for Hotwire or Hotwire-actions is tempered by how far React moved on the same cell. If React wins a three-way row, that is stated plainly.

**Frames note.** Many frame p95 values cluster near ~35 ms or ~51 ms (frame-clock multiples), so p95 moves in steps. Slow counts carry more signal. React's own slow count also moved between runs; those moves are stated from the numbers below.

This file does **not** score `mounted − unmounted` as panel cost. Unmounted baselines are not equal across apps. As-run mounted and unmounted rows include page framework overhead.

## Scorecard snapshot

### Before (`5939974`)

| Row | React | Hotwire | Hotwire-actions |
| --- | --- | --- | --- |
| Bundle panel JS gzip bytes | 2507 | 3802 | 3165 |
| Drag panel fan-out | see section | see section | see section |
| Select-all to panel settled | see section | see section | see section |
| Field edit to canvas+panel settled | see section | see section | see section |
| Frame timing during drag (as-run) | see section | see section | see section |
| State lines | 414 | 387 | 313 |
| Panel code lines | 722 | 595 | 561 |
| Edge-case coverage | 14/14 pass | 14/14 pass | 14/14 pass |

### After (`549ac30`)

| Row | React | Hotwire | Hotwire-actions |
| --- | --- | --- | --- |
| Bundle panel JS gzip bytes | 2507 | 3984 | 3348 |
| Drag panel fan-out | see section | see section | see section |
| Select-all to panel settled | see section | see section | see section |
| Field edit to canvas+panel settled | see section | see section | see section |
| Frame timing during drag (as-run) | see section | see section | see section |
| State lines | 414 | 387 | 313 |
| Panel code lines | 722 | 595 | 561 |
| Edge-case coverage | 14/14 pass | 14/14 pass | 14/14 pass |

## Bundle

Command `bin/scorecard properties-bundle --app=react|hotwire|hotwire-actions`.

Both runs printed this gzip line.

`Zlib.gzip default compression of each shipped JS and CSS file; panel vs shared splits JS only (Vite source maps for React entry chunks, URL path rules for Hotwire); all page CSS is one total (no panel/shared CSS split)`

### Before (`5939974`, from `rerun-static-5939974/`)

| App | panel_js_gzip_bytes | shared_js_gzip_bytes | page_css_gzip_bytes | vendor_js_gzip_bytes | other_js_gzip_bytes |
| --- | --- | --- | --- | --- | --- |
| React | 2507 | 3854 | 1164 | 67721 | 0 |
| Hotwire | 3802 | 7866 | 933 | 39782 | 131 |
| Hotwire-actions | 3165 | 7866 | 933 | 39782 | 131 |

Hotwire vs Hotwire-actions panel JS at `5939974`: 3802 vs 3165 (Hotwire-actions lower by 637). React panel JS 2507.

### After (`549ac30`)

| App | panel_js_gzip_bytes | shared_js_gzip_bytes | page_css_gzip_bytes | vendor_js_gzip_bytes | other_js_gzip_bytes |
| --- | --- | --- | --- | --- | --- |
| React | 2507 | 3854 | 1164 | 67721 | 0 |
| Hotwire | 3984 | 7653 | 933 | 39782 | 0 |
| Hotwire-actions | 3348 | 7653 | 933 | 39782 | 0 |

React bundle bytes are identical before and after (panel 2507, shared 3854, css 1164, vendor 67721, other 0). Hotwire panel JS 3802 → 3984; shared JS 7866 → 7653; other JS 131 → 0. Hotwire-actions panel JS 3165 → 3348; shared JS 7866 → 7653; other JS 131 → 0. Vendor and page CSS unchanged for both Hotwire apps (39782 / 933).

## Drag panel fan-out

Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=drag-fanout --shapes=1|50|500 --cpu=1|4 --runs=20`, apps interleaved. Interval definition: [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md).

Every command printed `drag-fanout failures: 0` and `runs: 20`.

### Before (`5939974`)

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| shapes | cpu | React median ms | React p95 ms | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2.60009765625 | 3.599853515625 | 487 | 2.400146484375 | 3.300048828125 | 490 | 2.39990234375 | 3.60009765625 | 488 |
| 1 | 4 | 9.199951171875 | 13.60009765625 | 479 | 9.7001953125 | 14.0 | 481 | 10.2001953125 | 13.800048828125 | 481 |
| 50 | 1 | 4.099853515625 | 5.199951171875 | 432 | 4.0 | 5.400146484375 | 425 | 3.800048828125 | 5.0 | 447 |
| 50 | 4 | 12.300048828125 | 16.0 | 477 | 12.2998046875 | 18.599853515625 | 478 | 12.300048828125 | 17.199951171875 | 479 |
| 500 | 1 | 7.800048828125 | 11.5 | 105 | 7.89990234375 | 10.300048828125 | 174 | 7.60009765625 | 10.199951171875 | 168 |
| 500 | 4 | 24.5499267578125 | 39.39990234375 | 480 | 26.0 | 36.400146484375 | 480 | 26.300048828125 | 35.300048828125 | 480 |

### After (`549ac30`)

Commit `549ac30e1bdb9f9197bf1006ef54bb0563ca45b1`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| shapes | cpu | React median ms | React p95 ms | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2.699951171875 | 3.699951171875 | 489 | 2.699951171875 | 3.7001953125 | 486 | 2.699951171875 | 3.800048828125 | 490 |
| 1 | 4 | 10.300048828125 | 14.60009765625 | 481 | 9.800048828125 | 13.5 | 480 | 9.699951171875 | 15.0 | 480 |
| 50 | 1 | 3.800048828125 | 5.199951171875 | 438 | 3.800048828125 | 5.2001953125 | 426 | 3.699951171875 | 5.0 | 404 |
| 50 | 4 | 12.300048828125 | 17.0 | 475 | 12.400146484375 | 16.60009765625 | 475 | 11.800048828125 | 15.699951171875 | 475 |
| 500 | 1 | 8.400146484375 | 13.800048828125 | 67 | 7.599853515625 | 11.300048828125 | 45 | 8.0 | 13.300048828125 | 86 |
| 500 | 4 | 25.300048828125 | 35.5 | 480 | 26.2998046875 | 44.300048828125 | 481 | 27.900146484375 | 41.5 | 481 |

### Calls

**(a) Hotwire vs Hotwire-actions at `5939974` (data-action question).**

- shapes=1 cpu=1: Hotwire median 2.400146484375, Hotwire-actions median 2.39990234375; gap 0.000244140625; wider Hotwire-actions range 5.599853515625 − 1.7998046875 = 3.800048828125; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 1.89990234375 = 12/488; Hotwire above Hotwire-actions max 5.599853515625 = 0/490.
- shapes=1 cpu=4: Hotwire median 9.7001953125, Hotwire-actions median 10.2001953125; gap 0.5; wider Hotwire range 24.0 − 2.10009765625 = 21.89990234375; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 6.7998046875 = 8/481; Hotwire-actions above Hotwire max 24.0 = 0/481.
- shapes=50 cpu=1: Hotwire median 4.0, Hotwire-actions median 3.800048828125; gap 0.199951171875; wider Hotwire range 11.0 − 2.89990234375 = 8.10009765625; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 2.89990234375 = 0/447; Hotwire above Hotwire-actions max 7.900146484375 = 3/425.
- shapes=50 cpu=4: Hotwire median 12.2998046875, Hotwire-actions median 12.300048828125; gap 0.000244140625; wider Hotwire range 25.89990234375 − 6.800048828125 = 19.099853515625; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 7.699951171875 = 1/478; Hotwire-actions above Hotwire max 25.89990234375 = 0/479.
- shapes=500 cpu=1: Hotwire median 7.89990234375, Hotwire-actions median 7.60009765625; gap 0.2998046875; wider Hotwire-actions range 16.0 − 5.0 = 11.0; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 5.0 = 0/168; Hotwire above Hotwire-actions max 16.0 = 0/174.
- shapes=500 cpu=4: Hotwire median 26.0, Hotwire-actions median 26.300048828125; gap 0.300048828125; wider Hotwire range 54.699951171875 − 18.0 = 36.699951171875; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 18.599853515625 = 1/480; Hotwire-actions above Hotwire max 54.699951171875 = 0/480.

All six drag-fanout cells are within noise under the spread rule.

**(b) Each Hotwire app before vs after (scoping question), tempered by React.**

- React median moves:
  - shapes=1 cpu=1: 2.60009765625 → 2.699951171875 (delta 0.099853515625); gap 0.099853515625; wider after range 7.89990234375 − 1.800048828125 = 6.099853515625; within noise. Sample overlap (toward lower median): before below after min 1.800048828125 = 0/487; after above before max 6.5 = 2/489.
  - shapes=1 cpu=4: 9.199951171875 → 10.300048828125 (delta 1.10009765625); gap 1.10009765625; wider after range 40.800048828125 − 6.199951171875 = 34.60009765625; within noise. Sample overlap (toward lower median): before below after min 6.199951171875 = 1/479; after above before max 18.60009765625 = 16/481.
  - shapes=50 cpu=1: 4.099853515625 → 3.800048828125 (delta -0.2998046875); gap 0.2998046875; wider before range 12.699951171875 − 3.0 = 9.699951171875; within noise. Sample overlap (toward lower median): after below before min 3.0 = 4/438; before above after max 8.599853515625 = 3/432.
  - shapes=50 cpu=4: 12.300048828125 → 12.300048828125 (delta 0.0); gap 0.0; wider after range 28.199951171875 − 8.699951171875 = 19.5; within noise. Sample overlap (toward lower median): before below after min 8.699951171875 = 1/477; after above before max 23.300048828125 = 1/475.
  - shapes=500 cpu=1: 7.800048828125 → 8.400146484375 (delta 0.60009765625); gap 0.60009765625; wider after range 18.10009765625 − 6.0 = 12.10009765625; within noise. Sample overlap (toward lower median): before below after min 6.0 = 0/105; after above before max 16.300048828125 = 2/67.
  - shapes=500 cpu=4: 24.5499267578125 → 25.300048828125 (delta 0.7501220703125); gap 0.7501220703125; wider before range 48.599853515625 − 11.39990234375 = 37.199951171875; within noise. Sample overlap (toward lower median): before below after min 19.099853515625 = 4/480; after above before max 48.599853515625 = 0/480.
- Hotwire median moves:
  - shapes=1 cpu=1: 2.400146484375 → 2.699951171875 (delta 0.2998046875); gap 0.2998046875; wider after range 9.300048828125 − 1.800048828125 = 7.5; within noise. Sample overlap (toward lower median): before below after min 1.800048828125 = 0/490; after above before max 4.300048828125 = 8/486.
  - shapes=1 cpu=4: 9.7001953125 → 9.800048828125 (delta 0.099853515625); gap 0.099853515625; wider before range 24.0 − 2.10009765625 = 21.89990234375; within noise. Sample overlap (toward lower median): before below after min 7.0 = 14/481; after above before max 24.0 = 0/480.
  - shapes=50 cpu=1: 4.0 → 3.800048828125 (delta -0.199951171875); gap 0.199951171875; wider before range 11.0 − 2.89990234375 = 8.10009765625; within noise. Sample overlap (toward lower median): after below before min 2.89990234375 = 0/426; before above after max 9.800048828125 = 1/425.
  - shapes=50 cpu=4: 12.2998046875 → 12.400146484375 (delta 0.100341796875); gap 0.100341796875; wider before range 25.89990234375 − 6.800048828125 = 19.099853515625; within noise. Sample overlap (toward lower median): before below after min 8.5 = 1/478; after above before max 25.89990234375 = 0/475.
  - shapes=500 cpu=1: 7.89990234375 → 7.599853515625 (delta -0.300048828125); gap 0.300048828125; wider before range 13.900146484375 − 5.0 = 8.900146484375; within noise. Sample overlap (toward lower median): after below before min 5.0 = 0/45; before above after max 12.7998046875 = 2/174.
  - shapes=500 cpu=4: 26.0 → 26.2998046875 (delta 0.2998046875); gap 0.2998046875; wider after range 82.0 − 13.400146484375 = 68.599853515625; within noise. Sample overlap (toward lower median): before below after min 13.400146484375 = 0/480; after above before max 54.699951171875 = 1/481.
- Hotwire-actions median moves:
  - shapes=1 cpu=1: 2.39990234375 → 2.699951171875 (delta 0.300048828125); gap 0.300048828125; wider after range 5.89990234375 − 1.89990234375 = 4.0; within noise. Sample overlap (toward lower median): before below after min 1.89990234375 = 12/488; after above before max 5.599853515625 = 2/490.
  - shapes=1 cpu=4: 10.2001953125 → 9.699951171875 (delta -0.500244140625); gap 0.500244140625; wider after range 23.5 − 5.89990234375 = 17.60009765625; within noise. Sample overlap (toward lower median): after below before min 6.7998046875 = 12/480; before above after max 23.5 = 0/481.
  - shapes=50 cpu=1: 3.800048828125 → 3.699951171875 (delta -0.10009765625); gap 0.10009765625; wider after range 13.099853515625 − 2.7998046875 = 10.300048828125; within noise. Sample overlap (toward lower median): after below before min 2.89990234375 = 4/404; before above after max 13.099853515625 = 0/447.
  - shapes=50 cpu=4: 12.300048828125 → 11.800048828125 (delta -0.5); gap 0.5; wider before range 23.800048828125 − 7.699951171875 = 16.10009765625; within noise. Sample overlap (toward lower median): after below before min 7.699951171875 = 0/475; before above after max 21.300048828125 = 3/479.
  - shapes=500 cpu=1: 7.60009765625 → 8.0 (delta 0.39990234375); gap 0.39990234375; wider before range 16.0 − 5.0 = 11.0; within noise. Sample overlap (toward lower median): before below after min 5.5 = 5/168; after above before max 16.0 = 1/86.
  - shapes=500 cpu=4: 26.300048828125 → 27.900146484375 (delta 1.60009765625); gap 1.60009765625; wider after range 53.7998046875 − 9.199951171875 = 44.599853515625; within noise. Sample overlap (toward lower median): before below after min 9.199951171875 = 0/480; after above before max 53.300048828125 = 1/481.

Every before→after drag-fanout pair for React, Hotwire, and Hotwire-actions is within noise. React median deltas on this interval range from 0.0 (shapes=50 cpu=4) to 1.10009765625 (shapes=1 cpu=4). Hotwire and Hotwire-actions moves sit in the same ballpark as that React noise band on most cells.

**(c) All three at `549ac30`.**

- shapes=1 cpu=1: React 2.699951171875, Hotwire 2.699951171875, Hotwire-actions 2.699951171875.
  - React vs Hotwire: gap 0.0; wider Hotwire range 9.300048828125 − 1.800048828125 = 7.5; within noise. Sample overlap (toward lower median): React below Hotwire min 1.800048828125 = 0/489; Hotwire above React max 7.89990234375 = 2/486.
  - React vs Hotwire-actions: gap 0.0; wider React range 7.89990234375 − 1.800048828125 = 6.099853515625; within noise. Sample overlap (toward lower median): React below Hotwire-actions min 1.89990234375 = 3/489; Hotwire-actions above React max 7.89990234375 = 0/490.
  - Hotwire vs Hotwire-actions: gap 0.0; wider Hotwire range 9.300048828125 − 1.800048828125 = 7.5; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 1.89990234375 = 2/486; Hotwire-actions above Hotwire max 9.300048828125 = 0/490.
- shapes=1 cpu=4: React 10.300048828125, Hotwire 9.800048828125, Hotwire-actions 9.699951171875.
  - React vs Hotwire: gap 0.5; wider React range 40.800048828125 − 6.199951171875 = 34.60009765625; within noise. Sample overlap (toward lower median): Hotwire below React min 6.199951171875 = 0/480; React above Hotwire max 20.2998046875 = 16/481.
  - React vs Hotwire-actions: gap 0.60009765625; wider React range 40.800048828125 − 6.199951171875 = 34.60009765625; within noise. Sample overlap (toward lower median): Hotwire-actions below React min 6.199951171875 = 1/480; React above Hotwire-actions max 23.5 = 15/481.
  - Hotwire vs Hotwire-actions: gap 0.10009765625; wider Hotwire-actions range 23.5 − 5.89990234375 = 17.60009765625; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 7.0 = 19/480; Hotwire above Hotwire-actions max 23.5 = 0/480.
- shapes=50 cpu=1: React 3.800048828125, Hotwire 3.800048828125, Hotwire-actions 3.699951171875.
  - React vs Hotwire: gap 0.0; wider Hotwire range 9.800048828125 − 2.900146484375 = 6.89990234375; within noise. Sample overlap (toward lower median): React below Hotwire min 2.900146484375 = 2/438; Hotwire above React max 8.599853515625 = 2/426.
  - React vs Hotwire-actions: gap 0.10009765625; wider Hotwire-actions range 13.099853515625 − 2.7998046875 = 10.300048828125; within noise. Sample overlap (toward lower median): Hotwire-actions below React min 2.800048828125 = 2/404; React above Hotwire-actions max 13.099853515625 = 0/438.
  - Hotwire vs Hotwire-actions: gap 0.10009765625; wider Hotwire-actions range 13.099853515625 − 2.7998046875 = 10.300048828125; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 2.900146484375 = 5/404; Hotwire above Hotwire-actions max 13.099853515625 = 0/426.
- shapes=50 cpu=4: React 12.300048828125, Hotwire 12.400146484375, Hotwire-actions 11.800048828125.
  - React vs Hotwire: gap 0.10009765625; wider React range 28.199951171875 − 8.699951171875 = 19.5; within noise. Sample overlap (toward lower median): React below Hotwire min 8.5 = 0/475; Hotwire above React max 28.199951171875 = 0/475.
  - React vs Hotwire-actions: gap 0.5; wider React range 28.199951171875 − 8.699951171875 = 19.5; within noise. Sample overlap (toward lower median): Hotwire-actions below React min 8.699951171875 = 1/475; React above Hotwire-actions max 21.300048828125 = 2/475.
  - Hotwire vs Hotwire-actions: gap 0.60009765625; wider Hotwire-actions range 21.300048828125 − 8.199951171875 = 13.10009765625; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 8.5 = 1/475; Hotwire above Hotwire-actions max 21.300048828125 = 1/475.
- shapes=500 cpu=1: React 8.400146484375, Hotwire 7.599853515625, Hotwire-actions 8.0.
  - React vs Hotwire: gap 0.80029296875; wider React range 18.10009765625 − 6.0 = 12.10009765625; within noise. Sample overlap (toward lower median): Hotwire below React min 6.0 = 0/45; React above Hotwire max 12.7998046875 = 9/67.
  - React vs Hotwire-actions: gap 0.400146484375; wider React range 18.10009765625 − 6.0 = 12.10009765625; within noise. Sample overlap (toward lower median): Hotwire-actions below React min 6.0 = 1/86; React above Hotwire-actions max 16.10009765625 = 2/67.
  - Hotwire vs Hotwire-actions: gap 0.400146484375; wider Hotwire-actions range 16.10009765625 − 5.5 = 10.60009765625; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 5.5 = 0/45; Hotwire-actions above Hotwire max 12.7998046875 = 5/86.
- shapes=500 cpu=4: React 25.300048828125, Hotwire 26.2998046875, Hotwire-actions 27.900146484375.
  - React vs Hotwire: gap 0.999755859375; wider Hotwire range 82.0 − 13.400146484375 = 68.599853515625; within noise. Sample overlap (toward lower median): React below Hotwire min 13.400146484375 = 0/480; Hotwire above React max 45.5 = 20/481.
  - React vs Hotwire-actions: gap 2.60009765625; wider Hotwire-actions range 53.7998046875 − 9.199951171875 = 44.599853515625; within noise. Sample overlap (toward lower median): React below Hotwire-actions min 9.199951171875 = 0/480; Hotwire-actions above React max 45.5 = 13/481.
  - Hotwire vs Hotwire-actions: gap 1.600341796875; wider Hotwire range 82.0 − 13.400146484375 = 68.599853515625; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 9.199951171875 = 0/481; Hotwire-actions above Hotwire max 82.0 = 0/481.

All drag-fanout three-way pairs at `549ac30` are within noise.

## Select-all to panel settled

Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=select-all --cpu=1|4 --runs=20`, apps interleaved.

Every command printed `select-all failures: 0`, `select-all samples: 20`, and `runs: 20`.

### Before (`5939974`)

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| cpu | React median ms | React p95 ms | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 7.7999267578125 | 17.400146484375 | 20 | 10.800048828125 | 17.10009765625 | 20 | 13.3499755859375 | 16.7998046875 | 20 |
| 4 | 21.050048828125 | 35.7001953125 | 20 | 37.6500244140625 | 53.89990234375 | 20 | 40.800048828125 | 70.900146484375 | 20 |

### After (`549ac30`)

Commit `549ac30e1bdb9f9197bf1006ef54bb0563ca45b1`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| cpu | React median ms | React p95 ms | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 9.8499755859375 | 17.39990234375 | 20 | 9.89990234375 | 16.0 | 20 | 7.9000244140625 | 17.199951171875 | 20 |
| 4 | 22.0999755859375 | 36.10009765625 | 20 | 19.8499755859375 | 30.300048828125 | 20 | 20.0999755859375 | 28.800048828125 | 20 |

### Calls

**(a) Hotwire vs Hotwire-actions at `5939974`.**

- cpu=1: Hotwire median 10.800048828125, Hotwire-actions median 13.3499755859375; gap 2.5499267578125; wider Hotwire range 17.300048828125 − 7.7998046875 = 9.500244140625; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 8.5 = 4/20; Hotwire-actions above Hotwire max 17.300048828125 = 1/20.
- cpu=4: Hotwire median 37.6500244140625, Hotwire-actions median 40.800048828125; gap 3.1500244140625; wider Hotwire-actions range 79.89990234375 − 35.39990234375 = 44.5; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 35.39990234375 = 6/20; Hotwire-actions above Hotwire max 67.5 = 2/20.

**(b) Before vs after, tempered by React.**

- React:
  - cpu=1: 7.7999267578125 → 9.8499755859375 (delta 2.050048828125); gap 2.050048828125; wider after range 20.099853515625 − 5.0 = 15.099853515625; within noise. Sample overlap (toward lower median): before below after min 5.0 = 3/20; after above before max 17.60009765625 = 1/20.
  - cpu=4: 21.050048828125 → 22.0999755859375 (delta 1.0499267578125); gap 1.0499267578125; wider after range 38.89990234375 − 18.2998046875 = 20.60009765625; within noise. Sample overlap (toward lower median): before below after min 18.2998046875 = 1/20; after above before max 36.60009765625 = 1/20.
- Hotwire:
  - cpu=1: 10.800048828125 → 9.89990234375 (delta -0.900146484375); gap 0.900146484375; wider after range 16.300048828125 − 4.0 = 12.300048828125; within noise. Sample overlap (toward lower median): after below before min 7.7998046875 = 9/20; before above after max 16.300048828125 = 4/20.
  - cpu=4: 37.6500244140625 → 19.8499755859375 (delta -17.800048828125); gap 17.800048828125; wider before range 67.5 − 32.300048828125 = 35.199951171875; within noise. Sample overlap (toward lower median): after below before min 32.300048828125 = 20/20; before above after max 32.10009765625 = 20/20.
- Hotwire-actions:
  - cpu=1: 13.3499755859375 → 7.9000244140625 (delta -5.449951171875); gap 5.449951171875; wider after range 17.39990234375 − 4.5 = 12.89990234375; within noise. Sample overlap (toward lower median): after below before min 8.5 = 11/20; before above after max 17.39990234375 = 0/20.
  - cpu=4: 40.800048828125 → 20.0999755859375 (delta -20.7000732421875); gap 20.7000732421875; wider before range 79.89990234375 − 35.39990234375 = 44.5; within noise. Sample overlap (toward lower median): after below before min 35.39990234375 = 20/20; before above after max 34.5 = 20/20.

Under the spread rule every before→after select-all pair is within noise, including Hotwire cpu=4 (37.6500244140625 → 19.8499755859375, delta -17.800048828125) and Hotwire-actions cpu=4 (40.800048828125 → 20.0999755859375, delta -20.7000732421875). React on the same cells moved 21.050048828125 → 22.0999755859375 (delta 1.0499267578125) and 7.7999267578125 → 9.8499755859375 (delta 2.050048828125). The Hotwire / Hotwire-actions median drops are larger than React's same-machine moves; the call stays within noise because the sample ranges are wide.

Sample-overlap (toward lower median) on those before→after cells: Hotwire cpu=4 fully separates (20/20 after samples below before min 32.300048828125; 20/20 before samples above after max 32.10009765625). Hotwire-actions cpu=4 also fully separates (20/20; 20/20). Hotwire cpu=1 is partial (9/20 after below before min; 4/20 before above after max). Hotwire-actions cpu=1 is partial on the faster side (11/20 after below before min; 0/20 before above after max). React's matching cells do not separate (3/20 and 1/20 at cpu=1; 1/20 and 1/20 at cpu=4).

**(c) All three at `549ac30`.**

- cpu=1: React 9.8499755859375, Hotwire 9.89990234375, Hotwire-actions 7.9000244140625.
  - React vs Hotwire: gap 0.0499267578125; wider React range 20.099853515625 − 5.0 = 15.099853515625; within noise. Sample overlap (toward lower median): React below Hotwire min 4.0 = 0/20; Hotwire above React max 20.099853515625 = 0/20.
  - React vs Hotwire-actions: gap 1.949951171875; wider React range 20.099853515625 − 5.0 = 15.099853515625; within noise. Sample overlap (toward lower median): Hotwire-actions below React min 5.0 = 4/20; React above Hotwire-actions max 17.39990234375 = 1/20.
  - Hotwire vs Hotwire-actions: gap 1.9998779296875; wider Hotwire-actions range 17.39990234375 − 4.5 = 12.89990234375; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 4.0 = 0/20; Hotwire above Hotwire-actions max 17.39990234375 = 0/20.
- cpu=4: React 22.0999755859375, Hotwire 19.8499755859375, Hotwire-actions 20.0999755859375.
  - React vs Hotwire: gap 2.25; wider React range 38.89990234375 − 18.2998046875 = 20.60009765625; within noise. Sample overlap (toward lower median): Hotwire below React min 18.2998046875 = 3/20; React above Hotwire max 32.10009765625 = 2/20.
  - React vs Hotwire-actions: gap 2.0; wider React range 38.89990234375 − 18.2998046875 = 20.60009765625; within noise. Sample overlap (toward lower median): Hotwire-actions below React min 18.2998046875 = 4/20; React above Hotwire-actions max 34.5 = 2/20.
  - Hotwire vs Hotwire-actions: gap 0.25; wider Hotwire-actions range 34.5 − 16.699951171875 = 17.800048828125; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 16.699951171875 = 0/20; Hotwire-actions above Hotwire max 32.10009765625 = 1/20.

## Field edit to canvas+panel settled

Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=field-edit --shapes=1|50|500 --cpu=1 --runs=20`, apps interleaved.

Every command printed `field-edit failures: 0`, `field-edit samples: 20`, `cpu_throttle_rate: 1`, and `runs: 20`.

### Before (`5939974`)

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| shapes | React median ms | React p95 ms | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3.0001220703125 | 12.0 | 20 | 4.9000244140625 | 6.300048828125 | 20 | 3.949951171875 | 17.599853515625 | 20 |
| 50 | 3.9500732421875 | 12.5 | 20 | 3.949951171875 | 17.2001953125 | 20 | 4.0001220703125 | 13.300048828125 | 20 |
| 500 | 8.5 | 17.199951171875 | 20 | 14.2999267578125 | 18.0 | 20 | 14.5999755859375 | 19.699951171875 | 20 |

### After (`549ac30`)

Commit `549ac30e1bdb9f9197bf1006ef54bb0563ca45b1`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| shapes | React median ms | React p95 ms | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2.5999755859375 | 9.2998046875 | 20 | 3.4998779296875 | 14.800048828125 | 20 | 4.0999755859375 | 16.10009765625 | 20 |
| 50 | 3.300048828125 | 14.0 | 20 | 3.5 | 15.900146484375 | 20 | 3.449951171875 | 17.699951171875 | 20 |
| 500 | 8.7999267578125 | 18.0 | 20 | 9.7498779296875 | 15.199951171875 | 20 | 8.6500244140625 | 13.0 | 20 |

### Calls

**(a) Hotwire vs Hotwire-actions at `5939974`.**

- shapes=1: Hotwire median 4.9000244140625, Hotwire-actions median 3.949951171875; gap 0.9500732421875; wider Hotwire-actions range 17.7001953125 − 1.89990234375 = 15.80029296875; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 1.89990234375 = 0/20; Hotwire above Hotwire-actions max 17.7001953125 = 0/20.
- shapes=50: Hotwire median 3.949951171875, Hotwire-actions median 4.0001220703125; gap 0.0501708984375; wider Hotwire range 17.39990234375 − 3.300048828125 = 14.099853515625; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 3.5 = 6/20; Hotwire-actions above Hotwire max 17.39990234375 = 0/20.
- shapes=500: Hotwire median 14.2999267578125, Hotwire-actions median 14.5999755859375; gap 0.300048828125; wider Hotwire range 23.2001953125 − 12.5 = 10.7001953125; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 11.60009765625 = 0/20; Hotwire-actions above Hotwire max 23.2001953125 = 0/20.

**(b) Before vs after, tempered by React.**

- React:
  - shapes=1: 3.0001220703125 → 2.5999755859375 (delta -0.400146484375); gap 0.400146484375; wider before range 14.0 − 2.10009765625 = 11.89990234375; within noise. Sample overlap (toward lower median): after below before min 2.10009765625 = 1/20; before above after max 12.900146484375 = 1/20.
  - shapes=50: 3.9500732421875 → 3.300048828125 (delta -0.6500244140625); gap 0.6500244140625; wider after range 18.300048828125 − 2.7001953125 = 15.599853515625; within noise. Sample overlap (toward lower median): after below before min 2.800048828125 = 1/20; before above after max 18.300048828125 = 0/20.
  - shapes=500: 8.5 → 8.7999267578125 (delta 0.2999267578125); gap 0.2999267578125; wider before range 17.7998046875 − 7.0 = 10.7998046875; within noise. Sample overlap (toward lower median): before below after min 7.300048828125 = 1/20; after above before max 17.7998046875 = 2/20.
- Hotwire:
  - shapes=1: 4.9000244140625 → 3.4998779296875 (delta -1.400146484375); gap 1.400146484375; wider before range 16.199951171875 − 1.89990234375 = 14.300048828125; within noise. Sample overlap (toward lower median): after below before min 1.89990234375 = 0/20; before above after max 16.10009765625 = 1/20.
  - shapes=50: 3.949951171875 → 3.5 (delta -0.449951171875); gap 0.449951171875; wider before range 17.39990234375 − 3.300048828125 = 14.099853515625; within noise. Sample overlap (toward lower median): after below before min 3.300048828125 = 7/20; before above after max 16.60009765625 = 3/20.
  - shapes=500: 14.2999267578125 → 9.7498779296875 (delta -4.550048828125); gap 4.550048828125; wider before range 23.2001953125 − 12.5 = 10.7001953125; within noise. Sample overlap (toward lower median): after below before min 12.5 = 16/20; before above after max 17.199951171875 = 2/20.
- Hotwire-actions:
  - shapes=1: 3.949951171875 → 4.0999755859375 (delta 0.1500244140625); gap 0.1500244140625; wider before range 17.7001953125 − 1.89990234375 = 15.80029296875; within noise. Sample overlap (toward lower median): before below after min 2.60009765625 = 2/20; after above before max 17.7001953125 = 0/20.
  - shapes=50: 4.0001220703125 → 3.449951171875 (delta -0.5501708984375); gap 0.5501708984375; wider after range 17.89990234375 − 2.699951171875 = 15.199951171875; within noise. Sample overlap (toward lower median): after below before min 3.5 = 10/20; before above after max 17.89990234375 = 0/20.
  - shapes=500: 14.5999755859375 → 8.6500244140625 (delta -5.949951171875); gap 5.949951171875; wider before range 22.0 − 11.60009765625 = 10.39990234375; within noise. Sample overlap (toward lower median): after below before min 11.60009765625 = 16/20; before above after max 15.89990234375 = 7/20.

All before→after field-edit pairs are within noise. React deltas: shapes=1 -0.400146484375; shapes=50 -0.6500244140625; shapes=500 0.2999267578125. Hotwire shapes=500 moved 14.2999267578125 → 9.7498779296875 (delta -4.550048828125). Hotwire-actions shapes=500 moved 14.5999755859375 → 8.6500244140625 (delta -5.949951171875). Those Hotwire drops exceed React's move on the same cell; the spread rule still calls within noise.

Sample-overlap (toward lower median) on shapes=500 before→after: Hotwire mostly separates (16/20 after samples below before min 12.5; 2/20 before samples above after max 17.199951171875). Hotwire-actions mostly separates (16/20; 7/20). React on shapes=500 does not (1/20; 2/20).

**(c) All three at `549ac30`.**

- shapes=1: React 2.5999755859375, Hotwire 3.4998779296875, Hotwire-actions 4.0999755859375.
  - React vs Hotwire: gap 0.89990234375; wider Hotwire range 16.10009765625 − 2.0 = 14.10009765625; within noise. Sample overlap (toward lower median): React below Hotwire min 2.0 = 0/20; Hotwire above React max 12.900146484375 = 2/20.
  - React vs Hotwire-actions: gap 1.5; wider Hotwire-actions range 16.5 − 2.60009765625 = 13.89990234375; within noise. Sample overlap (toward lower median): React below Hotwire-actions min 2.60009765625 = 10/20; Hotwire-actions above React max 12.900146484375 = 3/20.
  - Hotwire vs Hotwire-actions: gap 0.60009765625; wider Hotwire range 16.10009765625 − 2.0 = 14.10009765625; within noise. Sample overlap (toward lower median): Hotwire below Hotwire-actions min 2.60009765625 = 4/20; Hotwire-actions above Hotwire max 16.10009765625 = 1/20.
- shapes=50: React 3.300048828125, Hotwire 3.5, Hotwire-actions 3.449951171875.
  - React vs Hotwire: gap 0.199951171875; wider React range 18.300048828125 − 2.7001953125 = 15.599853515625; within noise. Sample overlap (toward lower median): React below Hotwire min 2.7001953125 = 0/20; Hotwire above React max 18.300048828125 = 0/20.
  - React vs Hotwire-actions: gap 0.14990234375; wider React range 18.300048828125 − 2.7001953125 = 15.599853515625; within noise. Sample overlap (toward lower median): React below Hotwire-actions min 2.699951171875 = 0/20; Hotwire-actions above React max 18.300048828125 = 0/20.
  - Hotwire vs Hotwire-actions: gap 0.050048828125; wider Hotwire-actions range 17.89990234375 − 2.699951171875 = 15.199951171875; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 2.7001953125 = 1/20; Hotwire above Hotwire-actions max 17.89990234375 = 0/20.
- shapes=500: React 8.7999267578125, Hotwire 9.7498779296875, Hotwire-actions 8.6500244140625.
  - React vs Hotwire: gap 0.949951171875; wider React range 18.099853515625 − 7.300048828125 = 10.7998046875; within noise. Sample overlap (toward lower median): React below Hotwire min 8.199951171875 = 3/20; Hotwire above React max 18.099853515625 = 0/20.
  - React vs Hotwire-actions: gap 0.14990234375; wider React range 18.099853515625 − 7.300048828125 = 10.7998046875; within noise. Sample overlap (toward lower median): Hotwire-actions below React min 7.300048828125 = 0/20; React above Hotwire-actions max 15.89990234375 = 4/20.
  - Hotwire vs Hotwire-actions: gap 1.099853515625; wider Hotwire range 17.199951171875 − 8.199951171875 = 9.0; within noise. Sample overlap (toward lower median): Hotwire-actions below Hotwire min 8.199951171875 = 5/20; Hotwire above Hotwire-actions max 15.89990234375 = 1/20.

## Frame timing during drag

Commands `bin/scorecard properties-frames --app=react|hotwire|hotwire-actions --shapes=1|50|500 --cpu=1|4 --runs=20 --panel=mounted|unmounted`, apps interleaved.

Every command printed `frame failures: 0` and `frame runs completed: 20`.

As-run numbers include page framework overhead. They are not a panel-only cost.

### Before (`5939974`)

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| shapes | cpu | panel | React median ms | React p95 ms | React max ms | React slow (>20ms) | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire max ms | Hotwire slow (>20ms) | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions max ms | Hotwire-actions slow (>20ms) | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | mounted | 16.699999999999932 | 17.699999999999932 | 17.800000000000182 | 0 | 1597 | 16.699999999999818 | 17.700000000000045 | 17.899999999999864 | 0 | 1593 | 16.649999999999864 | 17.700000000000045 | 20.59999999999991 | 2 | 1596 |
| 1 | 1 | unmounted | 16.699999999999818 | 17.700000000000045 | 18.100000000000023 | 0 | 1599 | 16.699999999999932 | 17.699999999999932 | 17.90000000000009 | 0 | 1599 | 16.699999999999932 | 17.600000000000136 | 19.90000000000009 | 0 | 1593 |
| 1 | 4 | mounted | 16.800000000000068 | 17.700000000000045 | 18.199999999999818 | 0 | 1695 | 16.799999999999955 | 17.700000000000045 | 20.90000000000009 | 1 | 1634 | 16.799999999999955 | 17.700000000000045 | 18.5 | 0 | 1667 |
| 1 | 4 | unmounted | 16.700000000000045 | 17.699999999999818 | 19.100000000000136 | 0 | 1592 | 16.700000000000045 | 17.700000000000045 | 18.09999999999991 | 0 | 1593 | 16.799999999999955 | 17.700000000000045 | 19.600000000000136 | 0 | 1596 |
| 50 | 1 | mounted | 6.8500000000000795 | 17.700000000000045 | 19.09999999999991 | 0 | 1514 | 6.7999999999999545 | 17.700000000000045 | 17.899999999999977 | 0 | 1460 | 7.2999999999999545 | 17.700000000000045 | 17.90000000000009 | 0 | 1483 |
| 50 | 1 | unmounted | 4.5 | 17.700000000000045 | 19.0 | 0 | 1427 | 5.2000000000000455 | 17.700000000000045 | 22.799999999999955 | 1 | 1368 | 5.600000000000023 | 17.700000000000045 | 18.0 | 0 | 1386 |
| 50 | 4 | mounted | 16.90000000000009 | 17.700000000000045 | 18.59999999999991 | 0 | 1997 | 17.0 | 17.700000000000045 | 34.5 | 2 | 2228 | 17.0 | 17.700000000000045 | 23.0 | 1 | 2284 |
| 50 | 4 | unmounted | 16.799999999999955 | 17.700000000000045 | 27.299999999999955 | 1 | 1635 | 16.90000000000009 | 17.700000000000045 | 18.799999999999955 | 0 | 1829 | 16.899999999999864 | 17.700000000000045 | 18.0 | 0 | 1752 |
| 500 | 1 | mounted | 10.100000000000023 | 17.40000000000009 | 17.899999999999977 | 0 | 888 | 15.599999999999909 | 17.699999999999932 | 20.700000000000045 | 1 | 1195 | 15.699999999999818 | 17.600000000000023 | 18.5 | 0 | 1251 |
| 500 | 1 | unmounted | 9.5 | 17.40000000000009 | 17.90000000000009 | 0 | 931 | 13.799999999999955 | 17.59999999999991 | 20.5 | 1 | 1022 | 14.0 | 17.59999999999991 | 18.59999999999991 | 0 | 1009 |
| 500 | 4 | mounted | 17.100000000000364 | 35.0 | 71.59999999999991 | 719 | 2419 | 17.100000000000364 | 68.70000000000005 | 103.80000000000018 | 780 | 2410 | 17.199999999999818 | 68.59999999999991 | 119.79999999999973 | 781 | 2401 |
| 500 | 4 | unmounted | 17.100000000000023 | 34.40000000000009 | 52.200000000000045 | 224 | 2362 | 17.100000000000364 | 52.100000000000364 | 154.9000000000001 | 780 | 2429 | 17.100000000000364 | 52.59999999999991 | 120.70000000000027 | 780 | 2440 |

### After (`549ac30`)

Commit `549ac30e1bdb9f9197bf1006ef54bb0563ca45b1`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| shapes | cpu | panel | React median ms | React p95 ms | React max ms | React slow (>20ms) | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire max ms | Hotwire slow (>20ms) | Hotwire samples | Hotwire-actions median ms | Hotwire-actions p95 ms | Hotwire-actions max ms | Hotwire-actions slow (>20ms) | Hotwire-actions samples |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | mounted | 16.700000000000045 | 17.700000000000045 | 22.899999999999977 | 1 | 1591 | 16.700000000000045 | 17.700000000000045 | 18.399999999999977 | 0 | 1591 | 16.799999999999955 | 17.600000000000136 | 18.0 | 0 | 1586 |
| 1 | 1 | unmounted | 16.700000000000045 | 17.699999999999818 | 19.299999999999955 | 0 | 1594 | 16.799999999999955 | 17.699999999999818 | 18.000000000000114 | 0 | 1592 | 16.700000000000045 | 17.600000000000023 | 24.199999999999932 | 1 | 1591 |
| 1 | 4 | mounted | 16.90000000000009 | 17.700000000000045 | 35.09999999999991 | 4 | 1816 | 16.799999999999955 | 17.700000000000045 | 24.200000000000045 | 1 | 1674 | 16.800000000000182 | 17.700000000000045 | 18.100000000000136 | 0 | 1701 |
| 1 | 4 | unmounted | 16.799999999999955 | 17.700000000000045 | 18.100000000000023 | 0 | 1598 | 16.799999999999955 | 17.700000000000045 | 17.90000000000009 | 0 | 1591 | 16.75 | 17.700000000000045 | 18.59999999999991 | 0 | 1588 |
| 50 | 1 | mounted | 7.399999999999977 | 17.5 | 17.90000000000009 | 0 | 1501 | 7.100000000000023 | 17.40000000000009 | 17.800000000000182 | 0 | 1500 | 7.099999999999909 | 17.399999999999977 | 17.899999999999977 | 0 | 1468 |
| 50 | 1 | unmounted | 5.300000000000182 | 17.700000000000045 | 18.5 | 0 | 1484 | 4.7999999999999545 | 17.699999999999932 | 17.90000000000009 | 0 | 1344 | 4.300000000000068 | 17.700000000000045 | 18.299999999999955 | 0 | 1307 |
| 50 | 4 | mounted | 17.0 | 17.700000000000045 | 21.5 | 1 | 2114 | 16.950000000000045 | 17.699999999999932 | 34.59999999999991 | 2 | 2018 | 16.90000000000009 | 17.700000000000045 | 18.100000000000023 | 0 | 2062 |
| 50 | 4 | unmounted | 16.799999999999955 | 17.700000000000045 | 21.299999999999955 | 1 | 1619 | 16.800000000000068 | 17.700000000000045 | 24.699999999999932 | 3 | 1682 | 16.799999999999955 | 17.700000000000045 | 17.90000000000009 | 0 | 1605 |
| 500 | 1 | mounted | 9.800000000000068 | 17.40000000000009 | 17.799999999999955 | 0 | 890 | 11.0 | 17.399999999999977 | 18.0 | 0 | 893 | 10.5 | 17.299999999999955 | 17.800000000000068 | 0 | 876 |
| 500 | 1 | unmounted | 9.800000000000068 | 17.399999999999977 | 17.799999999999955 | 0 | 903 | 8.899999999999977 | 17.0 | 17.899999999999977 | 0 | 844 | 8.599999999999909 | 17.100000000000023 | 18.0 | 0 | 856 |
| 500 | 4 | mounted | 17.199999999999818 | 51.29999999999973 | 103.29999999999973 | 769 | 2405 | 17.09999999999991 | 51.59999999999991 | 86.79999999999973 | 749 | 2365 | 17.100000000000023 | 51.200000000000045 | 69.80000000000018 | 753 | 2354 |
| 500 | 4 | unmounted | 17.100000000000364 | 34.80000000000018 | 86.29999999999995 | 436 | 2517 | 17.000000000000227 | 51.499999999999886 | 69.30000000000018 | 446 | 2459 | 17.0 | 35.19999999999982 | 69.40000000000009 | 338 | 2368 |

### Frame p95 / slow-count notes

Printed p95 values in these two runs include 34.40000000000009, 34.80000000000018, 35.0, 35.19999999999982, 51.200000000000045, 51.29999999999973, 51.499999999999886, 51.59999999999991, 52.100000000000364, 52.59999999999991, 68.59999999999991, and 68.70000000000005. Those cluster near ~35 ms, ~51–52 ms, and ~68–69 ms (frame-clock multiples), so p95 moves in steps. Slow counts carry more signal on the heavy cells.

React's own slow count moved between runs on the heavy cells:

- shapes=500 cpu=4 mounted: React slow 719 → 769; p95 35.0 → 51.29999999999973
- shapes=500 cpu=4 unmounted: React slow 224 → 436; p95 34.40000000000009 → 34.80000000000018

### Calls

**(a) Hotwire vs Hotwire-actions frames at `5939974` (frame rule).**

- shapes=1 cpu=1 panel=mounted: Hotwire vs Hotwire-actions → Hotwire-actions (Hotwire median 16.699999999999818 treated as 16.7 band edge; Hotwire-actions median 16.649999999999864 below 16.7, so lower median wins; Hotwire p95 17.700000000000045 slow 0; Hotwire-actions p95 17.700000000000045 slow 2).
- shapes=1 cpu=1 panel=unmounted: Hotwire vs Hotwire-actions → tie (Hotwire p95 17.699999999999932 slow 0; Hotwire-actions p95 17.600000000000136 slow 0).
- shapes=1 cpu=4 panel=mounted: Hotwire vs Hotwire-actions → tie (Hotwire p95 17.700000000000045 slow 1; Hotwire-actions p95 17.700000000000045 slow 0).
- shapes=1 cpu=4 panel=unmounted: Hotwire vs Hotwire-actions → tie (Hotwire p95 17.700000000000045 slow 0; Hotwire-actions p95 17.700000000000045 slow 0).
- shapes=50 cpu=1 panel=mounted: Hotwire vs Hotwire-actions → Hotwire (Hotwire median 6.7999999999999545; Hotwire-actions median 7.2999999999999545; both below 16.7).
- shapes=50 cpu=1 panel=unmounted: Hotwire vs Hotwire-actions → Hotwire (Hotwire median 5.2000000000000455; Hotwire-actions median 5.600000000000023; both below 16.7).
- shapes=50 cpu=4 panel=mounted: Hotwire vs Hotwire-actions → tie (Hotwire p95 17.700000000000045 slow 2; Hotwire-actions p95 17.700000000000045 slow 1).
- shapes=50 cpu=4 panel=unmounted: Hotwire vs Hotwire-actions → tie (Hotwire p95 17.700000000000045 slow 0; Hotwire-actions p95 17.700000000000045 slow 0).
- shapes=500 cpu=1 panel=mounted: Hotwire vs Hotwire-actions → Hotwire (Hotwire median 15.599999999999909; Hotwire-actions median 15.699999999999818; both below 16.7).
- shapes=500 cpu=1 panel=unmounted: Hotwire vs Hotwire-actions → Hotwire (Hotwire median 13.799999999999955; Hotwire-actions median 14.0; both below 16.7).
- shapes=500 cpu=4 panel=mounted: Hotwire vs Hotwire-actions → tie (Hotwire p95 68.70000000000005 slow 780; Hotwire-actions p95 68.59999999999991 slow 781).
- shapes=500 cpu=4 panel=unmounted: Hotwire vs Hotwire-actions → tie (Hotwire p95 52.100000000000364 slow 780; Hotwire-actions p95 52.59999999999991 slow 780).

**(b) Hotwire / Hotwire-actions before vs after at shapes=500 cpu=4, tempered by React.**

- panel=mounted:
  - React: median 17.100000000000364 → 17.199999999999818; p95 35.0 → 51.29999999999973; max 71.59999999999991 → 103.29999999999973; slow 719 → 769; samples 2419 → 2405
  - Hotwire: median 17.100000000000364 → 17.09999999999991; p95 68.70000000000005 → 51.59999999999991; max 103.80000000000018 → 86.79999999999973; slow 780 → 749; samples 2410 → 2365
  - Hotwire-actions: median 17.199999999999818 → 17.100000000000023; p95 68.59999999999991 → 51.200000000000045; max 119.79999999999973 → 69.80000000000018; slow 781 → 753; samples 2401 → 2354
- panel=unmounted:
  - React: median 17.100000000000023 → 17.100000000000364; p95 34.40000000000009 → 34.80000000000018; max 52.200000000000045 → 86.29999999999995; slow 224 → 436; samples 2362 → 2517
  - Hotwire: median 17.100000000000364 → 17.000000000000227; p95 52.100000000000364 → 51.499999999999886; max 154.9000000000001 → 69.30000000000018; slow 780 → 446; samples 2429 → 2459
  - Hotwire-actions: median 17.100000000000364 → 17.0; p95 52.59999999999991 → 35.19999999999982; max 120.70000000000027 → 69.40000000000009; slow 780 → 338; samples 2440 → 2368

React mounted p95 stepped 35.0 → 51.29999999999973 and slow 719 → 769. Hotwire mounted p95 stepped 68.70000000000005 → 51.59999999999991 and slow 780 → 749. Hotwire-actions mounted p95 stepped 68.59999999999991 → 51.200000000000045 and slow 781 → 753. React unmounted slow 224 → 436 (p95 34.40000000000009 → 34.80000000000018). Hotwire unmounted slow 780 → 446 (p95 52.100000000000364 → 51.499999999999886). Hotwire-actions unmounted slow 780 → 338 (p95 52.59999999999991 → 35.19999999999982). Temper before/after Hotwire claims with that React movement: React's own mounted p95 took the same ~35 → ~51 step that Hotwire left, and React unmounted slow count nearly doubled.

**(c) Three-way frame calls at `549ac30` (frame rule).**

- shapes=1 cpu=1 panel=mounted: React vs Hotwire → tie; React vs Hotwire-actions → tie; Hotwire vs Hotwire-actions → tie.
- shapes=1 cpu=1 panel=unmounted: React vs Hotwire → tie; React vs Hotwire-actions → tie; Hotwire vs Hotwire-actions → tie.
- shapes=1 cpu=4 panel=mounted: React vs Hotwire → tie; React vs Hotwire-actions → tie; Hotwire vs Hotwire-actions → tie.
- shapes=1 cpu=4 panel=unmounted: React vs Hotwire → tie; React vs Hotwire-actions → tie; Hotwire vs Hotwire-actions → tie.
- shapes=50 cpu=1 panel=mounted: React vs Hotwire → Hotwire; React vs Hotwire-actions → Hotwire-actions; Hotwire vs Hotwire-actions → Hotwire-actions.
- shapes=50 cpu=1 panel=unmounted: React vs Hotwire → Hotwire; React vs Hotwire-actions → Hotwire-actions; Hotwire vs Hotwire-actions → Hotwire-actions.
- shapes=50 cpu=4 panel=mounted: React vs Hotwire → tie; React vs Hotwire-actions → tie; Hotwire vs Hotwire-actions → tie.
- shapes=50 cpu=4 panel=unmounted: React vs Hotwire → tie; React vs Hotwire-actions → tie; Hotwire vs Hotwire-actions → tie.
- shapes=500 cpu=1 panel=mounted: React vs Hotwire → React; React vs Hotwire-actions → React; Hotwire vs Hotwire-actions → Hotwire-actions.
- shapes=500 cpu=1 panel=unmounted: React vs Hotwire → Hotwire; React vs Hotwire-actions → Hotwire-actions; Hotwire vs Hotwire-actions → Hotwire-actions.
- shapes=500 cpu=4 panel=mounted: React vs Hotwire → React; React vs Hotwire-actions → Hotwire-actions; Hotwire vs Hotwire-actions → tie.
- shapes=500 cpu=4 panel=unmounted: React vs Hotwire → React; React vs Hotwire-actions → React; Hotwire vs Hotwire-actions → Hotwire-actions.

At shapes=500 cpu=4 mounted after scoping, React wins against Hotwire on p95 (51.29999999999973 vs 51.59999999999991) under the frame rule; Hotwire-actions wins against React on p95 (51.200000000000045 vs 51.29999999999973). At shapes=500 cpu=4 unmounted, React wins against both Hotwire apps on p95 (34.80000000000018 vs Hotwire 51.499999999999886 and vs Hotwire-actions 35.19999999999982).

## State lines

Command `bin/scorecard properties-state-lines --app=react|hotwire|hotwire-actions`.

Counting rule location: printed as the `rule:` row of each raw state-lines file; also locked in [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md).

```
Count non-blank, non-comment source lines in the compared panel code whose job is subscribing to the store, deriving mixed/enable/visibility display state, holding field drafts, or writing store actions from control events. Scan only panel trees, symmetrically: React frontend/properties/** excluding tests; Hotwire app/javascript/controllers/properties/** excluding tests, app/views/hotwire/properties/**, and app/helpers/hotwire/properties_helper.rb; Hotwire actions (hotwire-actions) app/javascript/controllers/properties_actions/** excluding tests, app/views/hotwire/actions/properties/**, and app/helpers/hotwire/actions/properties_helper.rb when present. Do not count the shared store module, the shared canvas renderer, Rails seed/boot, CSS, tests, or route wiring. Do not count markup that only places data-testid hooks without conditional logic. Exclude frontend/shared/properties/ entirely. Control-list constants that only describe which controls to render (align/distribute/constraint/text-align lists of test ids, labels, and option values) are excluded on both sides; they describe markup, not state. Key maps that translate field names to store keys (STORE_KEYS, CONSTRAINT_STORE_KEYS, and the like) still count as state wiring. React panel components use line excepts for JSX render markup and attribute bindings; Hotwire uses line excepts for the direct-equivalent DOM paint lines that set input.value/disabled/checked/indeterminate/hidden or aria-pressed from already-derived display state. Each scanned source file is locked to the bytes this rule names. A whole-file include counts every code line in that file. A line include counts only the listed code lines. A line except skips listed paint/markup lines. If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured.
```

### Before (`5939974`, from `rerun-static-5939974/`)

| App | state_lines | panel_code_lines |
| --- | --- | --- |
| React | 414 | 722 |
| Hotwire | 387 | 595 |
| Hotwire-actions | 313 | 561 |

### After (`549ac30`)

| App | state_lines | panel_code_lines |
| --- | --- | --- |
| React | 414 | 722 |
| Hotwire | 387 | 595 |
| Hotwire-actions | 313 | 561 |

State lines and panel code lines are identical before and after for every app. At both commits: Hotwire-actions state_lines 313 vs Hotwire 387 vs React 414; panel_code_lines Hotwire-actions 561 vs Hotwire 595 vs React 722.

## Edge-case coverage

Command `bin/scorecard properties-suite --app=react|hotwire|hotwire-actions`.

Pass rule printed by every command: `pass when every assertion attempt status is passed, otherwise fail`.

### Before (`5939974`, from `rerun-static-5939974/`)

| Scenario | React | Hotwire | Hotwire-actions |
| --- | --- | --- | --- |
| 1 | pass | pass | pass |
| 2 | pass | pass | pass |
| 3 | pass | pass | pass |
| 4 | pass | pass | pass |
| 5 | pass | pass | pass |
| 6 | pass | pass | pass |
| 7 | pass | pass | pass |
| 8 | pass | pass | pass |
| 9 | pass | pass | pass |
| 10 | pass | pass | pass |
| 11 | pass | pass | pass |
| 12 | pass | pass | pass |
| 13 | pass | pass | pass |
| 14 | pass | pass | pass |

All three apps 14/14. playwright_exit: React 0, Hotwire 0, Hotwire-actions 0.

### After (`549ac30`)

| Scenario | React | Hotwire | Hotwire-actions |
| --- | --- | --- | --- |
| 1 | pass | pass | pass |
| 2 | pass | pass | pass |
| 3 | pass | pass | pass |
| 4 | pass | pass | pass |
| 5 | pass | pass | pass |
| 6 | pass | pass | pass |
| 7 | pass | pass | pass |
| 8 | pass | pass | pass |
| 9 | pass | pass | pass |
| 10 | pass | pass | pass |
| 11 | pass | pass | pass |
| 12 | pass | pass | pass |
| 13 | pass | pass | pass |
| 14 | pass | pass | pass |

All three apps 14/14. playwright_exit: React 0, Hotwire 0, Hotwire-actions 0.

## Raw-data notes

Facts from the files, not calls:

- After shapes=500 cpu=4 unmounted, Hotwire p95 is 51.499999999999886 (slow 446) while Hotwire-actions p95 is 35.19999999999982 (slow 338) and React p95 is 34.80000000000018 (slow 436). Change B says `--panel=unmounted` has no Stimulus on either Hotwire page; the two Hotwire unmounted p95 values still sit on different frame-clock steps in this after run.
- React shapes=500 cpu=4 mounted p95 moved 35.0 → 51.29999999999973 between the before and after runs even though React code did not change.
- `before-5939974/overwritten-by-549ac30/properties-suite-hotwire.txt` and `properties-suite-hotwire-actions.txt` contain headers only (no scenario lines). The before suite numbers in this doc come from `rerun-static-5939974/`.
- `before-5939974/run-log.tsv` has 7 appended rows after `09:37:34` from the aborted after-run start; those rows are not part of the before matrix.

## Notes

- Headless Chromium was launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync`. Many frame medians still sit near 16.7–17.3 ms; p95 / max / slow carry the differences on heavy cells.
- Apps were interleaved react then hotwire then hotwire-actions per config step.
- Select-all and field-edit use 20 runs; with outliers, printed p95 is the second-largest sample and sits close to max.
- Drag-fanout at shapes=500 cpu=1 has fewer pooled samples than other drag-fanout configs in both runs (before React 105 / Hotwire 174 / Hotwire-actions 168; after React 67 / Hotwire 45 / Hotwire-actions 86). Samples are per observed geometry write.
- MO-disconnected diagnostics were not measured in these runs.
- Large `.json` traces were left out of the raw tree; see `docs/results/properties-variants/raw/README.md`.
- README end time for the static re-run window matches `rerun-static-5939974/run-log.tsv` (last end `2027-01-02 10:31:16 JST`).

