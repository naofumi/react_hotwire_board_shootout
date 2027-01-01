# Properties round scorecard

Definitions for each row are in [`docs/plan-properties.md`](plan-properties.md) (rubric) and [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md). This file only records measured numbers and calls.

These numbers were measured in one session on commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`, Node 22.24.0, Ruby 3.3.14, Playwright 1.65.2 / Chrome for Testing 159.0.8154.6, on 2027-01-01 21:36–22:05 JST. Apps interleaved react then hotwire per config. Every scorecard command ran on a clean worktree. `run-log.tsv` lists 52 commands, every `exit_code` 0. Every latency and frames command printed `failures: 0` / `frame failures: 0`. Raw transcripts are in `docs/results/properties/raw/`. The run log is `docs/results/properties/raw/run-log.tsv`.

A diagnostics follow-up on the same machine and commit ran 2027-01-01 22:06–22:31 JST. Those outputs are under `docs/results/properties/raw/diagnostics/`. Diagnostic frame scripts in `diagnostics/scripts/` are uncommitted variants used only for that investigation; they are not scorecard results.

Every main-run table below uses that commit. The scorecard machine line on every command was `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Host, OS, kernel, CPU model, and browser are in the machine section. They come from `docs/results/properties/raw/machine.txt`.

## Scorecard

| Row | React | Hotwire | Winner |
| --- | --- | --- | --- |
| Bundle panel JS gzip bytes | 2507 | 3802 | React |
| Drag panel fan-out | see section | see section | within noise |
| Select-all to panel settled | see section | see section | within noise |
| Field edit to canvas+panel settled | see section | see section | within noise |
| Frame timing during drag (as-run, includes page framework overhead) | see section | see section | React |
| State lines | 414 | 387 | Hotwire |
| Edge-case coverage | 14/14 pass | 14/14 pass | tie |

Shared JS, page CSS, vendor JS, other JS, and `panel_code_lines` are reported in their sections. They do not decide the bundle or state-lines rows.

### Call rules

**Latency (drag-fanout, select-all, field-edit).** Same post-hoc spread rule as [`docs/results-canvas.md`](results-canvas.md) / [`docs/results.md`](results.md): an interval is within noise when the absolute difference of the two medians is smaller than the wider sample range. A sample range is the largest printed sample minus the smallest printed sample for that app and that interval. Otherwise the lower median wins. The range rule is crude with 20 runs and an outlier; the sample-overlap lines under each latency cell show how many React samples sit below the Hotwire minimum and how many Hotwire samples sit above the React maximum so readers can see the separation.

**Frame timing.** Same rule as the canvas round in [`docs/results-canvas.md`](results-canvas.md). Chromium was launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync`, yet many medians still sit near 16.7–17.3 ms, so median frame time largely reflects the frame clock and the p95 / max / slow-frame columns carry the differences. Call rule: if at least one median is below 16.7 ms, the lower median wins. If both medians sit in 16.7–17.3 ms inclusive of the printed values in that band, compare p95 (lower wins); if the absolute p95 gap is under 1 ms and the absolute slow-count gap is under 10, call a tie; otherwise lower p95 wins, then lower slow count, then lower max. Printed medians of the form `16.6999…` are treated as the 16.7 ms clock edge (in band).

This results file does **not** score `mounted − unmounted` as panel cost. Unmounted baselines are not equal across apps (see Frame timing). As-run mounted and unmounted rows are labelled as including page framework overhead.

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

The browser row is Playwright's Chromium. Scorecard commands print `browser: chromium 159.0.8154.6`. `machine.txt` prints `Google Chrome for Testing 159.0.8154.6`.

## Bundle

Command `bin/scorecard properties-bundle --app=react` and command `bin/scorecard properties-bundle --app=hotwire`.

Commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

Both commands printed this gzip line.

`Zlib.gzip default compression of each shipped JS and CSS file; panel vs shared splits JS only (Vite source maps for React entry chunks, URL path rules for Hotwire); all page CSS is one total (no panel/shared CSS split)`

| App | panel_js_gzip_bytes | shared_js_gzip_bytes | page_css_gzip_bytes | vendor_js_gzip_bytes | other_js_gzip_bytes |
| --- | --- | --- | --- | --- | --- |
| React | 2507 | 3854 | 1164 | 67721 | 0 |
| Hotwire | 3802 | 7866 | 933 | 39782 | 131 |

The panel row uses `panel_js_gzip_bytes` only. React wins. Difference Hotwire − React = 3802 − 2507 = 1295 bytes.

`shared_js_gzip_bytes`, `page_css_gzip_bytes`, `vendor_js_gzip_bytes`, and `other_js_gzip_bytes` do not decide the row. Per-asset lines are in `docs/results/properties/raw/properties-bundle-react.txt` and `properties-bundle-hotwire.txt`.

## Drag panel fan-out

Commands were `bin/scorecard properties-latency --app=react|hotwire --interval=drag-fanout --shapes=1|50|500 --cpu=1|4 --runs=20`, react then hotwire at each shapes×cpu setting. Interval definition: [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md).

Commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

Every command printed `rails_env: test`, `assets: bin/vite build`, `drag-fanout failures: 0`, and `runs: 20`.

| shapes | cpu | React median ms | React p95 ms | React min ms | React max ms | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire min ms | Hotwire max ms | Hotwire samples | Call |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2.300048828125 | 3.300048828125 | 1.699951171875 | 8.300048828125 | 493 | 2.199951171875 | 3.199951171875 | 1.7998046875 | 5.0 | 491 | within noise |
| 1 | 4 | 8.0 | 10.7998046875 | 5.10009765625 | 13.10009765625 | 480 | 7.800048828125 | 10.800048828125 | 5.800048828125 | 23.400146484375 | 480 | within noise |
| 50 | 1 | 3.5 | 4.400146484375 | 2.699951171875 | 8.60009765625 | 419 | 3.39990234375 | 4.599853515625 | 2.699951171875 | 8.7998046875 | 396 | within noise |
| 50 | 4 | 12.0 | 18.5 | 8.60009765625 | 24.39990234375 | 478 | 11.300048828125 | 15.10009765625 | 8.300048828125 | 29.599853515625 | 473 | within noise |
| 500 | 1 | 7.5499267578125 | 12.900146484375 | 5.7001953125 | 14.5 | 68 | 7.699951171875 | 9.89990234375 | 4.900146484375 | 15.0 | 125 | within noise |
| 500 | 4 | 24.25 | 35.0 | 9.2001953125 | 49.10009765625 | 480 | 24.9500732421875 | 33.10009765625 | 18.699951171875 | 49.800048828125 | 480 | within noise |

Shapes=500 cpu=1 has fewer samples than the other drag-fanout configs (React 68, Hotwire 125). [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md) defines one sample per geometry write observed during the drag, pooled across completed runs. It does not say why that config observes fewer writes. Other shapes×cpu cells are near 400–493 samples (480 at several cpu=4 settings).

Worked calls (absolute median gap vs wider sample range):

- shapes=1 cpu=1: gap 0.10009765625; wider React range 8.300048828125 − 1.699951171875 = 6.60009765625; within noise. Sample overlap: React below Hotwire min 1.7998046875 = 2/493; Hotwire above React max 8.300048828125 = 0/491.
- shapes=1 cpu=4: gap 0.199951171875; wider Hotwire range 23.400146484375 − 5.800048828125 = 17.60009765625; within noise. Sample overlap: React below Hotwire min 5.800048828125 = 4/480; Hotwire above React max 13.10009765625 = 5/480.
- shapes=50 cpu=1: gap 0.10009765625; wider Hotwire range 8.7998046875 − 2.699951171875 = 6.099853515625; within noise. Sample overlap: React below Hotwire min 2.699951171875 = 0/419; Hotwire above React max 8.60009765625 = 1/396.
- shapes=50 cpu=4: gap 0.699951171875; wider Hotwire range 29.599853515625 − 8.300048828125 = 21.2998046875; within noise. Sample overlap: React below Hotwire min 8.300048828125 = 0/478; Hotwire above React max 24.39990234375 = 1/473.
- shapes=500 cpu=1: gap 0.1500244140625; wider Hotwire range 15.0 − 4.900146484375 = 10.099853515625; within noise. Sample overlap: React below Hotwire min 4.900146484375 = 0/68; Hotwire above React max 14.5 = 1/125.
- shapes=500 cpu=4: gap 0.7000732421875; wider React range 49.10009765625 − 9.2001953125 = 39.89990234375; within noise. Sample overlap: React below Hotwire min 18.699951171875 = 1/480; Hotwire above React max 49.10009765625 = 1/480.

This rubric row has no winner under the spread rule.

`properties-latency-drag-fanout-s1-cpu4-hotwire.txt` notes waited 15 s for 1-min load to drop to ≤1.5 before start.

## Select-all to panel settled

Commands were `bin/scorecard properties-latency --app=react|hotwire --interval=select-all --cpu=1|4 --runs=20`, react then hotwire. Interval definition: [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md).

Commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

Both cpu settings printed `select-all failures: 0`, `select-all samples: 20`, and `runs: 20`.

| cpu | React median ms | React p95 ms | React min ms | React max ms | Hotwire median ms | Hotwire p95 ms | Hotwire min ms | Hotwire max ms | Call |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6.5 | 17.099853515625 | 4.300048828125 | 17.10009765625 | 13.4998779296875 | 17.0 | 7.60009765625 | 17.300048828125 | within noise |
| 4 | 20.3499755859375 | 25.89990234375 | 18.0 | 32.2001953125 | 49.349853515625 | 62.400146484375 | 31.89990234375 | 68.699951171875 | within noise |

cpu=1: gap 6.9998779296875; wider React range 17.10009765625 − 4.300048828125 = 12.800048828125; within noise. Sample overlap: React below Hotwire min 7.60009765625 = 13/20; Hotwire above React max 17.10009765625 = 1/20.

cpu=4: gap 28.9998779296875; wider Hotwire range 68.699951171875 − 31.89990234375 = 36.800048828125; within noise. Sample overlap: React below Hotwire min 31.89990234375 = 19/20; Hotwire above React max 32.2001953125 = 19/20.

With only 20 runs, a single high outlier pulls p95 next to max (p95 is the second-largest sample in each of these files).

This rubric row has no winner under the spread rule.

## Field edit to canvas+panel settled

Commands were `bin/scorecard properties-latency --app=react|hotwire --interval=field-edit --shapes=1|50|500 --cpu=1 --runs=20`, react then hotwire. Interval definition: [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md).

Commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

Every command printed `field-edit failures: 0`, `field-edit samples: 20`, `cpu_throttle_rate: 1`, and `runs: 20`.

| shapes | React median ms | React p95 ms | React min ms | React max ms | Hotwire median ms | Hotwire p95 ms | Hotwire min ms | Hotwire max ms | Call |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2.5001220703125 | 15.89990234375 | 2.099853515625 | 17.2998046875 | 2.7999267578125 | 14.900146484375 | 1.800048828125 | 16.89990234375 | within noise |
| 50 | 3.5499267578125 | 16.400146484375 | 2.5 | 17.0 | 3.5 | 6.10009765625 | 3.0 | 14.7001953125 | within noise |
| 500 | 8.5 | 14.900146484375 | 7.400146484375 | 16.699951171875 | 13.199951171875 | 18.7998046875 | 11.599853515625 | 19.2998046875 | within noise |

shapes=1: gap 0.2998046875; wider React range 17.2998046875 − 2.099853515625 = 15.199951171875; within noise. Sample overlap: React below Hotwire min 1.800048828125 = 0/20; Hotwire above React max 17.2998046875 = 0/20.

shapes=50: gap 0.0499267578125; wider React range 17.0 − 2.5 = 14.5; within noise. Sample overlap: React below Hotwire min 3.0 = 3/20; Hotwire above React max 17.0 = 0/20.

shapes=500: gap 4.699951171875; wider React range 16.699951171875 − 7.400146484375 = 9.2998046875; within noise. Sample overlap: React below Hotwire min 11.599853515625 = 18/20; Hotwire above React max 16.699951171875 = 3/20.

Same 20-run note as select-all: p95 sits on the second-largest sample, close to max when an outlier is present.

`properties-latency-field-edit-s500-cpu1-react.txt` notes waited 15 s for load; `properties-latency-field-edit-s500-cpu1-hotwire.txt` notes waited 30 s.

This rubric row has no winner under the spread rule.

## Frame timing during drag

Commands were `bin/scorecard properties-frames --app=react|hotwire --shapes=1|50|500 --cpu=1|4 --runs=20 --panel=mounted|unmounted`, react then hotwire at each shapes×cpu×panel setting. Interval definition: [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md).

Commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

Every command printed `rails_env: test`, `assets: bin/vite build`, `frame failures: 0`, and `frame runs completed: 20`.

As-run numbers below include page framework overhead on each app (Hotwire loads Stimulus/Turbo on the page; React loads the React runtime). They are not a panel-only cost.

### As-run (scorecard)

| shapes | cpu | panel | React median ms | React p95 ms | React max ms | React slow (>20ms) | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire max ms | Hotwire slow (>20ms) | Hotwire samples | Call |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | mounted | 16.699999999999932 | 17.700000000000045 | 17.90000000000009 | 0 | 1596 | 16.699999999999818 | 17.700000000000045 | 20.799999999999955 | 1 | 1596 | tie |
| 1 | 1 | unmounted | 16.59999999999991 | 17.700000000000045 | 18.0 | 0 | 1601 | 16.699999999999818 | 17.700000000000045 | 20.0 | 0 | 1599 | React wins |
| 1 | 4 | mounted | 16.799999999999955 | 17.700000000000045 | 17.90000000000009 | 0 | 1620 | 16.799999999999955 | 17.699999999999932 | 18.100000000000136 | 0 | 1606 | tie |
| 1 | 4 | unmounted | 16.700000000000045 | 17.700000000000045 | 19.799999999999955 | 0 | 1589 | 16.799999999999955 | 17.700000000000045 | 18.800000000000182 | 0 | 1593 | tie |
| 50 | 1 | mounted | 5.30000000000001125 | 17.700000000000045 | 18.199999999999932 | 0 | 1466 | 6.2999999999999545 | 17.700000000000045 | 20.0 | 0 | 1465 | React wins |
| 50 | 1 | unmounted | 4.5 | 17.700000000000045 | 18.299999999999955 | 0 | 1421 | 4.7999999999999545 | 17.700000000000045 | 18.0 | 0 | 1360 | React wins |
| 50 | 4 | mounted | 16.899999999999977 | 17.699999999999932 | 34.5 | 2 | 1865 | 16.90000000000009 | 17.699999999999818 | 18.0 | 0 | 1990 | tie |
| 50 | 4 | unmounted | 16.700000000000045 | 17.700000000000045 | 17.90000000000009 | 0 | 1593 | 16.799999999999955 | 17.699999999999818 | 17.800000000000182 | 0 | 1647 | tie |
| 500 | 1 | mounted | 9.799999999999955 | 17.399999999999977 | 17.800000000000068 | 0 | 880 | 14.099999999999909 | 17.59999999999991 | 21.399999999999977 | 1 | 1012 | React wins |
| 500 | 1 | unmounted | 8.5 | 17.09999999999991 | 17.800000000000068 | 0 | 850 | 12.700000000000045 | 17.5 | 19.899999999999977 | 0 | 959 | React wins |
| 500 | 4 | mounted | 17.199999999999818 | 34.80000000000007 | 69.29999999999973 | 595 | 2480 | 17.200000000000273 | 52.299999999999955 | 104.10000000000014 | 781 | 2408 | React wins |
| 500 | 4 | unmounted | 17.09999999999991 | 34.0 | 69.0 | 133 | 2268 | 17.299999999999955 | 51.90000000000009 | 86.10000000000036 | 780 | 2335 | React wins |

At shapes=500 cpu=4 unmounted, React slow-frame count is 133 and Hotwire is 780, even though both apps use the same shared canvas renderer. React wins that cell on p95 (34.0 vs 51.90000000000009) and slow count. React wins this rubric row on the as-run numbers (including page framework overhead).

React's unmounted slow count at shapes=500 cpu=4 varied between runs of the same config: 133 (as-run), 320 (`diag-baseline-repeat`), 303 (`diag-stimulus-stopped` React; same page since `Stimulus.stop()` is a no-op there), 326 (`diag-mo-disconnected`). Hotwire stayed 780–782 across as-run (780), `diag-baseline-repeat` (781), `diag-stimulus-stopped` (782), and `diag-equal-viewport` retry2 (780). The 133 vs 780 as-run cell overstates the gap versus the repeats; the React win stands on p95 and every repeat.

`mounted − unmounted` is not presented as panel cost here. The unmounted baselines already differ across apps, so subtracting them would not isolate panel work.

### Diagnostics (not scorecard results)

Same host and commit. Commands used the diagnostic script copies under `docs/results/properties/raw/diagnostics/scripts/` (see `diag-run-log.tsv`). Labelled diagnostic variants only.

`docs/results/properties/raw/diagnostics/mutation-observers-unmounted.txt` reports React unmounted observers: 1 (Playwright `#document` childList) and Hotwire unmounted observers: 5 (four Stimulus observers on `HTML`/`DIV` plus the Playwright `#document` observer). Panel field present: false on both.

`docs/results/properties/raw/diagnostics/inspect-unmounted.log` shows Hotwire unmounted `canvasHost` width 1280 and React unmounted `canvasHost` width 1000 with an empty 280-wide panel aside still in layout. Mounted inspect shows both hosts at width 1000.

| Diagnostic | panel | React median ms | React p95 ms | React max ms | React slow (>20ms) | Hotwire median ms | Hotwire p95 ms | Hotwire max ms | Hotwire slow (>20ms) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| as-run scorecard (repeat context) | unmounted | 17.09999999999991 | 34.0 | 69.0 | 133 | 17.299999999999955 | 51.90000000000009 | 86.10000000000036 | 780 |
| diag-baseline-repeat | unmounted | 17.100000000000136 | 34.59999999999991 | 52.5 | 320 | 17.100000000000136 | 52.700000000000045 | 257.99999999999955 | 781 |
| diag-stimulus-stopped | unmounted | 17.09999999999991 | 34.59999999999991 | 52.600000000000364 | 303 | 17.100000000000023 | 52.0 | 86.5 | 782 |
| diag-stimulus-stopped | mounted | not measured | not measured | not measured | not measured | 17.199999999999818 | 52.299999999999955 | 103.89999999999986 | 781 |
| diag-equal-viewport (retry2) | unmounted | not measured | not measured | not measured | not measured | 17.300000000000182 | 68.5 | 102.70000000000027 | 780 |
| diag-mo-disconnected | unmounted | 17.100000000000023 | 34.600000000000136 | 69.19999999999982 | 326 | 17.0 | 34.79999999999973 | 68.20000000000005 | 431 |
| diag-mo-disconnected | mounted | 17.199999999999818 | 35.399999999999864 | 69.39999999999998 | 708 | 17.09999999999991 | 35.0 | 69.5 | 741 |

`diag-equal-viewport-unmounted-hotwire.txt` and `…-retry.txt` exited 1 (`TypeError: Assignment to constant variable` in the diagnostic script). Only `…-retry2.txt` completed (exit 0). Equal viewport did not remove the Hotwire unmounted slow-frame pile (slow 780, p95 68.5).

`Stimulus.stop()` did not remove it (`diag-stimulus-stopped-unmounted-hotwire` p95 52.0, slow 782).

Disconnecting all MutationObservers (`diag-mo-disconnected-*`) brings unmounted p95 to 34.79999999999973 (Hotwire) vs 34.600000000000136 (React). That is a real cost of the Hotwire stack on an attribute-churning page: Stimulus document-wide MutationObservers plus the shared renderer rewriting attributes on every selected shape per drag move. React wins the as-run frames row for that reason among others.

Fact that remains unexplained from these numbers: after MutationObservers are disconnected, unmounted slow counts are still 431 (Hotwire) vs 326 (React), and mounted slow counts are still 741 vs 708. The p95 values are close; the slow counts are not equal.

#### Quoted diagnostics text (interpretation labelled)

Interpretation from `docs/results/properties/raw/diagnostics/cpuprofile-analysis.txt` (not a scorecard measurement): Hotwire unmounted profile lists `setAttribute` 738.1 ms and `processMutation@stimulus.min-4b1e420e.js` 192.4 ms in the sampled self-time table; React unmounted lists `setAttribute` 325.1 ms and no Stimulus `processMutation` row. Hotwire mounted lists `processMutation` 167.5 ms. After `Stimulus.stop()`, Hotwire unmounted still lists `processMutation` 149.3 ms.

Interpretation from `docs/results/properties/raw/diagnostics/trace-analysis.txt`: as-is unmounted Hotwire reps show main-thread JS `onPointerMove@renderer-…` ≈1089–1122 ms and `(anon)@stimulus.min-…` ≈264–288 ms inside the drag window; as-is unmounted React reps show `D@react-…` ≈440–483 ms and no Stimulus row.

Large `.json` traces and `.cpuprofile` files are archived off-repo by the experimenter; only these text summaries are in-repo.

## State lines

Command `bin/scorecard properties-state-lines --app=react` and command `bin/scorecard properties-state-lines --app=hotwire`.

Commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

| App | state_lines | panel_code_lines |
| --- | --- | --- |
| React | 414 | 722 |
| Hotwire | 387 | 595 |

Hotwire wins the `state_lines` row. Difference React − Hotwire = 414 − 387 = 27 lines. `panel_code_lines` does not decide the row.

Counting rule (same text in both raw files; also locked in [`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md)):

```
Count non-blank, non-comment source lines in the compared panel code whose job is subscribing to the store, deriving mixed/enable/visibility display state, holding field drafts, or writing store actions from control events. Scan only panel trees, symmetrically: React frontend/properties/** excluding tests; Hotwire app/javascript/controllers/properties/** excluding tests, app/views/hotwire/properties/**, and app/helpers/hotwire/properties_helper.rb. Do not count the shared store module, the shared canvas renderer, Rails seed/boot, CSS, tests, or route wiring. Do not count markup that only places data-testid hooks without conditional logic. Exclude frontend/shared/properties/ entirely. Control-list constants that only describe which controls to render (align/distribute/constraint/text-align lists of test ids, labels, and option values) are excluded on both sides; they describe markup, not state. Key maps that translate field names to store keys (STORE_KEYS, CONSTRAINT_STORE_KEYS, and the like) still count as state wiring. React panel components use line excepts for JSX render markup and attribute bindings; Hotwire uses line excepts for the direct-equivalent DOM paint lines that set input.value/disabled/checked/indeterminate/hidden or aria-pressed from already-derived display state. Each scanned source file is locked to the bytes this rule names. A whole-file include counts every code line in that file. A line include counts only the listed code lines. A line except skips listed paint/markup lines. If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured.
```

`panel_code_lines` is every non-blank, non-comment line in the panel trees with no per-line classification (tree boundaries in the intervals doc / raw output).

Counted lines for React.

```
counted frontend/properties/ConstraintToggle.tsx: 39
counted frontend/properties/FontWeightField.tsx: 44
counted frontend/properties/PropertiesPanel.tsx: 23
counted frontend/properties/PropertyField.tsx: 76
counted frontend/properties/selectionView.ts: 219
counted frontend/properties/usePropertiesStore.ts: 13
```

Counted lines for Hotwire.

```
counted app/javascript/controllers/properties/display.js: 146
counted app/javascript/controllers/properties/fields_controller.js: 241
```

Borderline include/exclude decisions are in `docs/results/properties/raw/properties-state-lines-react.txt` and `properties-state-lines-hotwire.txt`.

## Edge-case coverage

Command `bin/scorecard properties-suite --app=react` and command `bin/scorecard properties-suite --app=hotwire`.

Commit `272de89c8b9b3ca94114d6483cdb43957517d7ec`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

Both commands printed this pass rule.

`pass when every assertion attempt status is passed, otherwise fail`

| Scenario | React | Hotwire |
| --- | --- | --- |
| 1 | pass | pass |
| 2 | pass | pass |
| 3 | pass | pass |
| 4 | pass | pass |
| 5 | pass | pass |
| 6 | pass | pass |
| 7 | pass | pass |
| 8 | pass | pass |
| 9 | pass | pass |
| 10 | pass | pass |
| 11 | pass | pass |
| 12 | pass | pass |
| 13 | pass | pass |
| 14 | pass | pass |

Both commands printed `playwright_exit: 0`.

Both apps pass every scenario (14/14). Neither app wins this row.

## Notes

- Headless Chromium was launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync`. Many frame medians still sit near 16.7–17.3 ms; p95 / max / slow carry the differences.
- React latency and frames ran before Hotwire at each step. Apps were interleaved react then hotwire.
- Drag-fanout at 500 shapes cpu=1 has fewer pooled samples (React 68, Hotwire 125) than other drag-fanout configs; samples are per observed geometry write ([`docs/scorecard-properties-intervals.md`](scorecard-properties-intervals.md)).
- Select-all and field-edit use 20 runs; with outliers, printed p95 is the second-largest sample and sits close to max.
- Diagnostics are not scorecard rows. `mutation-counts.json` was not in the delivered archive (not measured here).
- Large diagnostic `.json` traces and `.cpuprofile` files are archived off-repo by the experimenter; see `docs/results/properties/raw/README.md`.
