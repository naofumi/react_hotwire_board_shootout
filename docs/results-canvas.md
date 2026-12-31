# Canvas round scorecard

Definitions for each row are in [`docs/plan-canvas.md`](plan-canvas.md) (rubric) and [`docs/scorecard-canvas-intervals.md`](scorecard-canvas-intervals.md). This file only records measured numbers and calls.

These numbers were measured in one session on commit `0851652ae68a4c24cbcc7417195bc83c21e93ca0`, Node 22.24.0, Ruby 3.3.14, Playwright 1.65.2 / Chrome for Testing 159.0.8154.6, on 2026-12-31 23:37–23:59 JST. Apps interleaved react then hotwire per config. Every scorecard command ran on a clean worktree. Stderr was empty for every command. Raw transcripts are in `docs/results/canvas/raw/`. The run log is `docs/results/canvas/raw/run-log.md`.

Every table below uses that commit. The scorecard machine line on every command was `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Host, OS, kernel, CPU model, and browser are in the machine section. They come from `docs/results/canvas/raw/machine.txt`.

## Scorecard

| Row | React | Hotwire | Winner |
| --- | --- | --- | --- |
| Bundle JS and CSS gzip bytes | 77554 | 54411 | Hotwire |
| Frame timing during drag | see section | see section | React |
| Pointer-up to saved | median 30.39990234375 ms | median 29.5 ms | within noise |
| Drag-move one shape | median 13.8499755859375 ms | median 12.9998779296875 ms | within noise |
| Undo one step | median 12.75 ms | median 61.5499267578125 ms | React |
| Commit a property edit | median 4.2999267578125 ms | median 3.300048828125 ms | within noise |
| State lines | 2122 | 1852 | Hotwire |
| Edge-case coverage | 17/17 pass | 17/17 pass | tie |

### Call rules

**Latency (pointer-up and named intervals).** Same post-hoc spread rule as [`docs/results.md`](results.md): an interval is within noise when the absolute difference of the two medians is smaller than the wider sample range. A sample range is the largest printed sample minus the smallest printed sample for that app and that interval. Otherwise the lower median wins.

**Frame timing.** The archived `canvas-frames-*.txt` files omit per-sample lines, so the latency spread rule cannot apply. Chromium was launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync`, yet many medians still sit near 16.7–17.3 ms, so median frame time largely reflects the frame clock and the p95 / max / slow-frame columns carry the differences. Call rule used here: if at least one median is below 16.7 ms, the lower median wins. If both medians sit in 16.7–17.3 ms inclusive of the printed values in that band, compare p95 (lower wins); if the absolute p95 gap is under 1 ms and the absolute slow-count gap is under 10, call a tie; otherwise lower p95 wins, then lower slow count, then lower max.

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

The browser row is Playwright's Chromium. The scorecard commands do not print a browser version. `machine.txt` lists Playwright chromium packages `chromium-1255` / `chromium_headless_shell-1255` and prints `Google Chrome for Testing 159.0.8154.6`. System `google-chrome` on that box was `Google Chrome 157.0.8103.78`. The scorecard did not launch that binary.

A first full pass on system Node v24.24.0 was superseded. Reported numbers are the Node 22 pass. Bundle and state-line totals were identical between the two passes. See `run-log.md`.

## Bundle

Command `bin/scorecard canvas-bundle --app=react` and command `bin/scorecard canvas-bundle --app=hotwire`.

Both commands printed this gzip line.

`Zlib.gzip default compression of each shipped JS and CSS file, summed`

| App | JS and CSS gzip bytes |
| --- | --- |
| React | 77554 |
| Hotwire | 54411 |

Hotwire wins this row. Difference React − Hotwire = 77554 − 54411 = 23143 bytes.

The printed total equals the sum of the asset rows in that command's raw file.

Hotwire HTML is a separate number for each interaction. The React command does not print HTML for these interactions. Those React cells are not measured.

Hotwire's per-interaction HTML is 20-byte empty-body saves (no HTML pulled for drag / undo / edit). Undo printed two such responses, so its gzip total is 40.

| Interaction | HTML gzip bytes | Responses | Failures |
| --- | --- | --- | --- |
| drag-move one shape | 20 | 1 | 0 |
| drag-move fifty selected shapes | 20 | 1 | 0 |
| resize one shape | 20 | 1 | 0 |
| undo one step | 40 | 2 | 0 |
| commit a property edit | 20 | 1 | 0 |

Each URL was `http://127.0.0.1:3971/hotwire/canvas/1/shapes`. Per-URL sizes are in `docs/results/canvas/raw/canvas-bundle-hotwire.txt`.

## Frame timing during drag

Commands were `bin/scorecard canvas-frames --app=react|hotwire --shapes=1|50|500 --cpu=1|4 --runs=20`, react then hotwire at each shapes×cpu setting. Interval definition: [`docs/scorecard-canvas-intervals.md`](scorecard-canvas-intervals.md).

Every command printed `rails_env: test`, `assets: bin/vite build`, `frame failures: 0`, and `frame runs completed: 20`.

Only `canvas-frames-s50-cpu1-react` waited for load (15 s) before start. See `run-log.md`.

| shapes | cpu | React median ms | React p95 ms | React max ms | React slow (>20ms) | React samples | Hotwire median ms | Hotwire p95 ms | Hotwire max ms | Hotwire slow (>20ms) | Hotwire samples | Call |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 16.799999999999955 | 17.600000000000023 | 18.700000000000045 | 0 | 1577 | 16.799999999999955 | 17.699999999999818 | 17.90000000000009 | 0 | 1603 | tie |
| 1 | 4 | 17.09999999999991 | 17.700000000000273 | 68.5 | 35 | 2290 | 17.0 | 17.700000000000273 | 51.5 | 38 | 2367 | tie |
| 50 | 1 | 9.4500000000000455 | 17.699999999999818 | 17.800000000000182 | 0 | 1506 | 16.799999999999727 | 17.700000000000045 | 35.09999999999991 | 1 | 1597 | React wins |
| 50 | 4 | 17.0 | 17.700000000000273 | 68.90000000000009 | 26 | 2353 | 17.199999999999818 | 34.80000000000018 | 69.10000000000036 | 573 | 2457 | React wins |
| 500 | 1 | 9.200000000000045 | 17.59999999999991 | 17.800000000000182 | 0 | 1223 | 16.90000000000009 | 17.799999999999727 | 51.600000000000364 | 55 | 1924 | React wins |
| 500 | 4 | 17.299999999999727 | 51.5 | 85.59999999999991 | 721 | 2551 | 17.30000000000109 | 137.10000000000036 | 413.40000000000055 | 802 | 2430 | React wins |

At shapes=1 both cpu settings, both medians sit on the frame clock and the p95 / slow gaps fall under the tie thresholds above. At shapes=50 and 500, React wins every cell: lower median when React drops below the clock band at cpu=1, and lower p95 plus fewer slow frames at cpu=4.

React wins this rubric row.

### Time to process the scripted 40-step drag (derived)

Not a rubric row. Not counted in the scorecard winner column.

The frames harness drags with Playwright `page.mouse.move(..., { steps: 40 })` in `script/scorecard/canvas_frames.mjs`. Each step waits for the page to take the input, so drag wall time is not fixed: it grows with how long the app spends per pointer move. The sum of all frame deltas in a file is the total wall time of its 20 drags. The experimenter computed the figures below from the archived full (untrimmed) files with:

`grep -E "^frame sample" FILE | awk -F': ' '{s+=$2;n++} END{print s, n, s/20}'`

`samples` here includes one boundary line, so it is one greater than the printed `frame samples` summary in the trimmed in-repo files. `per-drag ms` is `sum_of_deltas_ms / 20`.

| shapes | cpu | React sum of deltas ms | React samples | React per-drag ms | Hotwire sum of deltas ms | Hotwire samples | Hotwire per-drag ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 19161.1 | 1578 | 958.055 | 20443 | 1604 | 1022.15 |
| 1 | 4 | 34355.8 | 2291 | 1717.79 | 36541.2 | 2368 | 1827.06 |
| 50 | 1 | 18527.3 | 1507 | 926.365 | 23279.5 | 1598 | 1163.98 |
| 50 | 4 | 35877.4 | 2354 | 1793.87 | 48404.2 | 2458 | 2420.21 |
| 500 | 1 | 15494.9 | 1224 | 774.745 | 30140.9 | 1925 | 1507.05 |
| 500 | 4 | 56990.4 | 2552 | 2849.52 | 117428 | 2431 | 5871.4 |

At 50 and 500 shapes Hotwire takes longer per drag, which is consistent with the frames row going to React. The frame-delta medians alone understate that because both apps draw many short and ~17 ms frames.

## Pointer-up to saved

The React command ran first. The Hotwire command ran next, on the same machine.

`bin/scorecard canvas-latency --app=react --runs=20`

`bin/scorecard canvas-latency --app=hotwire --runs=20`

React printed `nproc: 8` and `uptime: 23:38:19 up  4:47,  0 users,  load average: 1.06, 1.25, 1.12`.

Hotwire printed `nproc: 8` and `uptime: 23:39:53 up  4:48,  0 users,  load average: 0.95, 1.22, 1.13`.

Both printed `rails_env: test`, `assets: bin/vite build`, `cpu_throttle_rate: 1`, and `runs: 20`.

Interval text is the same in both raw files. Definition: [`docs/scorecard-canvas-intervals.md`](scorecard-canvas-intervals.md).

Both printed `failures: 0` and `samples: 20`.

| Interval | React median ms | React p95 ms | Hotwire median ms | Hotwire p95 ms | Call |
| --- | --- | --- | --- | --- | --- |
| pointer-up to saved | 30.39990234375 | 30.800048828125 | 29.5 | 30.2001953125 | within noise |

| Interval | React min ms | React max ms | Hotwire min ms | Hotwire max ms |
| --- | --- | --- | --- | --- |
| pointer-up to saved | 29.099853515625 | 47.800048828125 | 26.7998046875 | 30.300048828125 |

Median difference Hotwire − React = 29.5 − 30.39990234375 = −0.89990234375. Wider sample range is React's 47.800048828125 − 29.099853515625 = 18.7001953125. Absolute median gap 0.89990234375 is smaller than that range, so within noise.

This rubric row has no winner under the spread rule.

## Named-interaction latency

Same commands and machine as pointer-up to saved. The same raw files print these intervals.

| Interaction | React median ms | React p95 ms | Hotwire median ms | Hotwire p95 ms | Call |
| --- | --- | --- | --- | --- | --- |
| drag-move one shape | 13.8499755859375 | 14.199951171875 | 12.9998779296875 | 13.5 | within noise |
| undo one step | 12.75 | 13.199951171875 | 61.5499267578125 | 75.60009765625 | React wins |
| commit a property edit | 4.2999267578125 | 11.800048828125 | 3.300048828125 | 12.199951171875 | within noise |

| Interaction | React min ms | React max ms | Hotwire min ms | Hotwire max ms |
| --- | --- | --- | --- | --- |
| drag-move one shape | 11.7001953125 | 14.300048828125 | 11.7001953125 | 13.599853515625 |
| undo one step | 9.5 | 13.2001953125 | 54.5 | 93.300048828125 |
| commit a property edit | 3.60009765625 | 14.400146484375 | 2.5 | 14.300048828125 |

Drag-move: absolute median gap 13.8499755859375 − 12.9998779296875 = 0.85009765625. Wider range is React's 14.300048828125 − 11.7001953125 = 2.599853515625. Within noise.

Undo: absolute median gap 61.5499267578125 − 12.75 = 48.7999267578125. Wider range is Hotwire's 93.300048828125 − 54.5 = 38.800048828125. Gap exceeds that range. React wins.

Property edit: absolute median gap 4.2999267578125 − 3.300048828125 = 0.9998779296875. Wider range is Hotwire's 14.300048828125 − 2.5 = 11.800048828125. Within noise.

Undo one step: React wins. Drag-move one shape and commit a property edit are within noise.

## State lines

Command `bin/scorecard canvas-state-lines --app=react` and command `bin/scorecard canvas-state-lines --app=hotwire`.

| App | state_lines |
| --- | --- |
| React | 2122 |
| Hotwire | 1852 |

Hotwire wins this row. Difference React − Hotwire = 2122 − 1852 = 270 lines.

The counting rule is the same text in both commands. The printed rule is in each raw file. Counts follow that rule (React 2122 vs Hotwire 1852).

Counted lines for React. The number is the printed count.

```
counted app/controllers/api/canvas/documents_controller.rb: 10
counted app/controllers/api/canvas/shapes_controller.rb: 35
counted app/models/canvas/document.rb: 18
counted app/models/canvas/shape.rb: 16
counted app/models/canvas/update_shapes.rb: 153
counted frontend/canvas/CanvasPage.tsx: 252
counted frontend/canvas/CanvasViewport.tsx: 583
counted frontend/canvas/PropertiesPanel.tsx: 83
counted frontend/canvas/api.ts: 147
counted frontend/canvas/camera.ts: 36
counted frontend/canvas/documentOps.ts: 218
counted frontend/canvas/geometry.ts: 169
counted frontend/canvas/saveState.ts: 328
counted frontend/canvas/selection.ts: 74
```

Counted lines for Hotwire.

```
counted app/controllers/hotwire/canvas/documents_controller.rb: 10
counted app/controllers/hotwire/canvas/shapes_controller.rb: 50
counted app/javascript/controllers/canvas/camera_controller.js: 90
counted app/javascript/controllers/canvas/document_session.js: 224
counted app/javascript/controllers/canvas/geometry.js: 166
counted app/javascript/controllers/canvas/layers_controller.js: 65
counted app/javascript/controllers/canvas/properties_controller.js: 71
counted app/javascript/controllers/canvas/selection_controller.js: 985
counted app/javascript/controllers/canvas/tools_controller.js: 25
counted app/models/canvas/document.rb: 7
counted app/models/canvas/shape.rb: 3
counted app/models/canvas/update_shapes.rb: 153
counted app/views/hotwire/canvas/documents/show.html.erb: 3
```

The printed `state_lines` equals the sum of the counted rows for that app.

Borderline include/exclude lines are in `docs/results/canvas/raw/canvas-state-lines-react.txt` and `docs/results/canvas/raw/canvas-state-lines-hotwire.txt`.

## Edge-case coverage

Command `bin/scorecard canvas-suite --app=react` and command `bin/scorecard canvas-suite --app=hotwire`.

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
| 12a | pass | pass |
| 12b | pass | pass |
| 13 | pass | pass |
| 14 | pass | pass |
| 15 | pass | pass |
| 16 | pass | pass |

Both commands printed `playwright_exit: 0`.

Both apps pass every scenario (17/17). Neither app wins this row.

## Notes

- Headless Chromium was launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync`. Many frame medians still sit near 16.7–17.3 ms.
- Hotwire canvas saves return empty bodies; the bundle HTML totals are zlib-gzip of those empty bodies (20 bytes each).
- React latency and frames ran before Hotwire at each step. Apps were interleaved react then hotwire.
- Frame raw files in-repo omit per-sample `frame sample N:` lines; see `docs/results/canvas/raw/README.md`.
