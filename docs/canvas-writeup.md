# React vs Hotwire on a Figma-style canvas: round two

## 1. The question

At Kaigi on Rails, I argued that most complex UIs do not need React. I hold that claim, so this write-up has to be read with that in mind. Round one tested a Linear-style board. Round two builds the same Figma-style canvas twice on one Rails backend, once in React and once in Hotwire, and measures both against one shared suite and scorecard.

React wins the frame-timing row at 50 and 500 selected shapes, and the derived drag wall-time table shows Hotwire taking about twice as long per scripted drag at 500 shapes (Hotwire 1410.85 ms / React 713.595 ms at cpu=1; Hotwire 5749.9 ms / React 2721.97 ms at cpu=4). React also wins undo: median 12.75 ms against Hotwire's 61.5499267578125 ms. Hotwire wins the shipped JS and CSS bundle (54411 gzip bytes against React's 77554) and state-logic lines (1852 against 2122). Pointer-up to saved, drag-move one shape, and commit a property edit are within noise. Both apps pass 17/17 suite scenarios.

The numbers come from [`docs/results-canvas.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-canvas.md). Anything that file did not measure is marked "not measured".

## 2. Setup

- **Spec:** both apps implement [`docs/plan-canvas.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/plan-canvas.md): SVG shapes, pan and zoom, click and marquee selection, move and resize, layers and properties, z-order, duplicate, delete, undo and redo, optimistic batched save with rollback.
- **Backend:** one Rails app. React lives at `/react/canvas/:document_id` and talks JSON. Hotwire lives at `/hotwire/canvas/:document_id` and talks HTML.
- **Judge:** one Playwright suite under `e2e/canvas/` with 17 scenarios (1 to 11, 12a, 12b, 13 to 16).
- **Measured commit:** `0851652ae68a4c24cbcc7417195bc83c21e93ca0` (`0851652`). Interval definitions are in [`docs/scorecard-canvas-intervals.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/scorecard-canvas-intervals.md).
- **Machine:** one 8-CPU Linux VM (Debian 13, Intel Xeon, KVM, 15 GiB), Google Chrome for Testing 159.0.8154.6, Playwright 1.65.2, Node 22.24.0, Ruby 3.3.14. Host `grok-bot-vm-414746930`. Details are in [`docs/results/canvas/raw/machine.txt`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results/canvas/raw/machine.txt).
- **Runs:** latency and frames used 20 runs each. Apps interleaved react then hotwire. Requests went to `127.0.0.1` on the same VM. Frame timing used CPU throttle rates 1 and 4. Latency used throttle rate 1.
- **Line counting:** the rule was written before counting. The printed rule and every counted file are in the state-lines raw files under `docs/results/canvas/raw/`.

## 3. How we kept it fair

Each React slice and its Hotwire twin was built by separate agents that never read each other's code. Both sides were sent back during review when fairness slipped.

Examples that landed before measurement:

- A Hotwire controller had grown to about 1,140 lines. Review split it into selection, tools, layers, and properties controllers, with markup taken from ERB `<template>` partials.
- React had a synchronous `/up` probe on every save, added as a workaround for a suite race. The race was fixed in the suite instead, and the probe was removed.
- A Hotwire save path used a JSON API. The plan rules out JSON for Hotwire, so that path was rewritten to HTML and `head` responses.
- The state-lines rule was made symmetric before the final count: React JSX paint lines were excluded the same way Hotwire DOM paint lines are excluded.
- A harness bug started the drag-move timer on the selection click. That was fixed before measuring.

## 4. Results

Source: [`docs/results-canvas.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-canvas.md). Latency values keep the scorecard's printed precision.

| Measure | React | Hotwire | Scorecard call |
| --- | --- | --- | --- |
| Suite, 17 scenarios | 17 pass | 17 pass | Neither wins |
| JS and CSS, gzip bytes | 77554 | 54411 | Hotwire |
| Frame timing during drag | see below | see below | React |
| Pointer-up to saved (median ms) | 30.39990234375 | 29.5 | Within noise |
| Drag-move one shape (median ms) | 13.8499755859375 | 12.9998779296875 | Within noise |
| Undo one step (median ms) | 12.75 | 61.5499267578125 | React |
| Commit a property edit (median ms) | 4.2999267578125 | 3.300048828125 | Within noise |
| State-logic lines | 2122 | 1852 | Hotwire |

**Frame timing.** React wins at shapes=50 and shapes=500. At shapes=1 both apps sit on the frame clock and the scorecard calls a tie. Full cells are in the results table. Chromium ran with `--disable-frame-rate-limit` and `--disable-gpu-vsync`, yet many medians still sit near 16.7 to 17.3 ms, so p95, max, and slow-frame counts carry more of the difference than the median alone.

**Derived drag wall time.** Not a rubric row. The frames harness uses Playwright `mouse.move` with 40 steps. Each step waits for the page, so wall time grows with work per pointer move. From the results derived table, per-drag ms at 500 shapes is React 713.595 vs Hotwire 1410.85 at cpu=1, and React 2721.97 vs Hotwire 5749.9 at cpu=4.

**Hotwire HTML over the wire.** React JSON per interaction is not measured. Hotwire's saves return empty bodies; each measured save response gzips to 20 bytes. Undo recorded two such responses (40 bytes).

**Noise rule.** Latency uses the same post-hoc spread rule as round one: within noise when the absolute median gap is smaller than the wider sample range. Frame timing uses the separate call rule printed in the results file, because archived frame raw files omit per-sample lines.

## 5. Why each gap exists

This section is a read of the code on `main` after the build finished. I state only what the files support. Where the code does not prove the cost, I label a hypothesis.

### Undo: React wins

Hotwire median 61.5499267578125 ms, React median 12.75 ms. Absolute gap 48.7999267578125 ms. That exceeds Hotwire's sample range (93.300048828125 - 54.5 = 38.800048828125), so React wins under the spread rule. Ratio of medians: 61.5499267578125 / 12.75 is about 4.83.

On React, `onUndo` in `frontend/canvas/CanvasPage.tsx` calls `undoChange` in `frontend/canvas/saveState.ts`, then `applySave`. `undoChange` pops one undo entry, restores `entry.before.shapes` and selection in memory, and enqueues the inverse save. `applySave` updates React state with `flushSync`. `ShapeNode` is memoized, so shapes whose props did not change skip DOM work on the next render.

On Hotwire, `undo()` in `app/javascript/controllers/canvas/selection_controller.js` calls `session.undo()` in `app/javascript/controllers/canvas/document_session.js`, then `applyShapes(result.shapes, result.selection)`. `document_session.undo` restores cloned `beforeShapes` and builds the inverse save. `applyShapes` walks the full restored shape list: it removes missing DOM nodes, creates missing ones, writes geometry attributes on every remaining shape through `applyShapeGeometry` in `app/javascript/controllers/canvas/geometry.js`, reorders z-index, then calls `paint()`. `paint()` walks every `[data-testid="shape"]` for `data-selected`, syncs the layers outlet, syncs the properties panel, and paints resize handles.

So Hotwire's undo path is a full document DOM sync. React's path is a state swap plus a render. Hypothesis: the roughly 5x gap is mostly that DOM sync on the latency document (200 shapes), not the undo-stack arithmetic itself. Both stacks enqueue a save. The undo interval ends on optimistic `prop-x` paint, before the save response.

### Frame timing at 50 and 500 selected shapes: React wins

During a multi-shape drag, Hotwire's `pointerMove` schedules one `requestAnimationFrame` flush. `applyMove` loops `gesture.targets` (one entry per selected shape from `snapshotSelection`) and calls `applyShapeGeometry` on each element: dataset writes plus SVG attribute writes. Handle sync runs after that. Cost per move scales with selection size in the DOM.

React's `onPointerMove` in `frontend/canvas/CanvasViewport.tsx` updates one `transform` state with a new delta. Render derives `displayShapes` through `shapesWithGesture` then `translateShapes` in `frontend/canvas/geometry.ts`, which maps the shape array and allocates new objects only for selected ids. Unselected shape object identities stay stable. `ShapeLayer` and `ShapeNode` are memoized, so unchanged nodes skip attribute updates.

That matches the frames row: tie at 1 selected shape, React ahead at 50 and 500. The derived per-drag wall times at 500 shapes are about 2x (1410.85 / 713.595 at cpu=1; 5749.9 / 2721.97 at cpu=4). Hypothesis: Hotwire's per-target SVG attribute writes dominate once hundreds of shapes move every frame. I did not profile main-thread stacks on the scorecard machine, so that cost split stays a hypothesis.

### Bundle: Hotwire wins

React 77554 gzip bytes, Hotwire 54411. Difference 77554 - 54411 = 23143 bytes. Source: [`docs/results-canvas.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-canvas.md) and the bundle raw files.

React's printed assets are the canvas entry (8819), canvas CSS (1014), and `jsx-runtime-B--JYP1f.js` (67721). That runtime file is most of React's total. Hotwire's total is Stimulus, Turbo, the canvas controllers, and CSS. Turbo alone is 28710 gzip bytes in the Hotwire raw file; Stimulus is 11072. Hotwire still ships less overall because it does not ship the React runtime.

Caveat, same as round one: React's bundle is a mostly one-time cached cost. Hotwire's per-interaction HTML for these saves is empty-body gzip (20 bytes). React JSON bytes per interaction are not measured, so total session bytes are not measured.

### State lines: Hotwire wins

React 2122, Hotwire 1852. Difference 2122 - 1852 = 270. The counting rule excludes paint-only JSX and paint-only DOM writes on both sides. Counted file lists are in the results file.

React's extra counted lines include `frontend/canvas/api.ts` (147) for JSON parse and fetch, and more server JSON builder lines on the shared models (`document.rb` 18 and `shape.rb` 16 on the React count, versus 7 and 3 on Hotwire, because `as_api_json` counts only for React). Hotwire's largest counted file is `selection_controller.js` at 985 lines. React spreads the matching work across `CanvasViewport.tsx` (583), `saveState.ts` (328), `CanvasPage.tsx` (252), and `documentOps.ts` (218). The gap is real under the written rule. It is still a line count, not a claim about which structure is easier to change.

## 6. What it means

Round one's write-up concluded that the board result was mostly about the spec and developer skill, not React versus Hotwire. Both boards met the suite. Hotwire shipped less JS and fewer state lines. Move latency was a tie. React's clear win was opening card detail by reusing client data.

This canvas round complicates that reading. A canvas with hundreds of selected shapes and 60 fps drag is close to the class of UI where React's update model is supposed to help, and the measurements partly show that. React is faster on the high-frequency path (frame timing at 50 and 500, roughly 2x drag wall time at 500) and on undo. Hotwire still ships less JS and counts fewer state lines, and the single-shape interactions that look like round one's moves stay within noise.

So the claim that most complex UIs do not need React is not killed by this round, and it is not strengthened either. For board-like optimistic CRUD, round one still stands. For pointer-heavy document editing at hundreds of selected nodes, React showed a measurable runtime advantage in this build. Whether that advantage is worth the React runtime bytes depends on the product. This scorecard does not answer that product question.

Both apps still met the full contract. Capability is not the gap. Cost under load is.

## 7. Limits of this round

- **One shared VM, one browser.** Host `grok-bot-vm-414746930`, headless Chromium via Playwright, localhost only. Network throttling is not stated in the scorecard. I treat it as not applied.
- **Frame-clock medians.** Many frame medians sit near 16.7 to 17.3 ms even with frame-rate limit and vsync disabled. The scorecard leans on p95, max, and slow counts when both medians sit in that band.
- **Scripted Playwright input.** Drags are `mouse.move` with a fixed step count. That is not a human wrist.
- **Trimmed frame samples in repo.** In-repo `canvas-frames-*.txt` files omit per-sample lines. Derived wall-time sums came from the experimenter's archived untrimmed files, as stated in the results doc. I did not remeasure.
- **No numbers from this agent VM.** This write-up copies scorecard figures only. Anything else is not measured.
- **React JSON bytes per interaction.** Not measured. Total session bytes are not measured.
- **Initial load and time to interactive.** Not measured.
- **Implementation effort.** Not measured.
- **Accessibility.** Not measured.
- **Run order.** React ran before Hotwire at each step. They were not interleaved with a reversed pass.
- **Ten open plan questions.** [`docs/plan-canvas.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/plan-canvas.md) section 8 still lists unresolved product choices (text bounds, marquee rule, multi-select resize, undo-after-save shape, camera persistence, wheel zoom modifier, stress scenario placement, scorecard command naming, default document URL, creation-tool scope). The apps were built under the draft answers in that plan. A different call could change code shape without changing the suite.
