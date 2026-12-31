# React vs Hotwire on a Figma-style canvas: round two

## 1. The question

At Kaigi on Rails, I argued that most complex UIs do not need React. I hold that claim, so this write-up has to be read with that in mind. Round one tested a Linear-style board. Round two builds the same Figma-style canvas twice on one Rails backend, once in React and once in Hotwire, and measures both against one shared suite and scorecard.

React wins the frame-timing row at 50 and 500 selected shapes, and the derived drag wall-time table shows Hotwire taking about twice as long per scripted drag at 500 shapes (Hotwire 1410.85 ms / React 713.595 ms at cpu=1; Hotwire 5749.9 ms / React 2721.97 ms at cpu=4). React also wins undo: median 12.75 ms against Hotwire's 61.5499267578125 ms. Hotwire wins the shipped JS and CSS bundle (54411 gzip bytes against React's 77554) and state-logic lines (1852 against 2122). Pointer-up to saved, drag-move one shape, and commit a property edit are within noise. Both apps pass 17/17 suite scenarios.

The undo gap and the frame-timing / drag wall-time gaps are not round trips. Inside those windows both apps stay on the client: neither waits on a server response, a Turbo stream, or a template HTML swap before the harness stops. The cost is React's reconciler skipping unchanged memoized `ShapeNode`s, against Stimulus controllers that hand-write DOM sync and, in this build, took the simple full-sync / per-shape-write path. That is not the claim that Hotwire is inherently about 5x slower. Pointer-up to saved is the row that includes a save round trip, on both apps, and that row is within noise. All requests went to `127.0.0.1` on the same VM, so network latency was effectively zero. A design that waits on a round trip inside an interval is understated relative to a real network. Pure-client intervals are not. Real-network numbers are not measured.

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

Neither side waits on a round trip before the harness end. Both restore locally, paint, and enqueue the inverse save without awaiting it. The undo interval ends on optimistic `prop-x` paint.

On React, `onUndo` in `frontend/canvas/CanvasPage.tsx` calls `undoChange` in `frontend/canvas/saveState.ts`, then `applySave`. `undoChange` pops one undo entry, restores `entry.before.shapes` and selection in memory, and enqueues the inverse save. `applySave` updates React state with `flushSync`. `ShapeNode` and `ShapeLayer` are memoized, so shapes whose props did not change skip DOM work on the next render. That skip-if-unchanged path comes with React's reconciler.

On Hotwire, `undo()` in `app/javascript/controllers/canvas/selection_controller.js` calls `session.undo()` in `app/javascript/controllers/canvas/document_session.js`, then `applyShapes(result.shapes, result.selection)`. Stimulus has no renderer, so the controller hand-writes DOM sync. This build's `applyShapes` takes the simple full-sync path: it walks the full restored shape list, removes missing nodes, creates missing ones, writes geometry attributes on every remaining shape through `applyShapeGeometry` in `app/javascript/controllers/canvas/geometry.js`, reorders z-index, then calls `paint()`. `paint()` walks every `[data-testid="shape"]` for `data-selected`, syncs the layers outlet, syncs the properties panel, and paints resize handles.

So the gap is React's renderer doing diffing that Stimulus leaves to hand-written code, and this hand-written code took the simple full-sync path. It is not "Hotwire is inherently about 5x slower." Hypothesis: most of the 61.5499267578125 ms is that full sync on the latency document (200 shapes), not the undo-stack arithmetic. A dirty-shape patch that only rewrites nodes that `document_session` already knows changed would be ordinary Stimulus work. That path was not built. Numbers for it are not measured.

### Frame timing at 50 and 500 selected shapes: React wins

Neither side touches the network during the drag. Saves run on pointer-up, after this window.

During a multi-shape drag, Hotwire's `pointerMove` schedules one `requestAnimationFrame` flush. `applyMove` loops `gesture.targets` (one entry per selected shape from `snapshotSelection`) and calls `applyShapeGeometry` on each element: dataset writes plus SVG attribute writes. Handle sync runs after that. Cost per move scales with selection size in the DOM. The camera uses a CSS transform on the scene (`camera_controller.js`). The drag itself does not wrap the selection in a single SVG `<g transform>`.

React's `onPointerMove` in `frontend/canvas/CanvasViewport.tsx` updates one `transform` state with a new delta. Render derives `displayShapes` through `shapesWithGesture` then `translateShapes` in `frontend/canvas/geometry.ts`, which maps the shape array and allocates new objects only for selected ids. Unselected shape object identities stay stable. Memoized `ShapeLayer` / `ShapeNode` skip unchanged nodes. The scene has one `<g transform={cameraTransform(camera)}>` for the camera only. Selected shapes still move by updating each shape's `x` / `y` props, not by a selection-group transform.

That matches the frames row: tie at 1 selected shape, React ahead at 50 and 500. The derived per-drag wall times at 500 shapes are about 2x (1410.85 / 713.595 at cpu=1; 5749.9 / 2721.97 at cpu=4). Same split as undo: React's reconciler gives per-node skip-if-unchanged; Stimulus leaves DOM writes to the controller, and this controller wrote attributes per selected target. Hypothesis: those per-target SVG attribute writes dominate once hundreds of shapes move every frame. I did not profile main-thread stacks on the scorecard machine, so that cost split stays a hypothesis. A single SVG `<g transform="translate(...)">` around the selection during the drag would be ordinary DOM work in Stimulus. Neither app built that. Numbers for it are not measured.

### Bundle: Hotwire wins

React 77554 gzip bytes, Hotwire 54411. Difference 77554 - 54411 = 23143 bytes. Source: [`docs/results-canvas.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-canvas.md) and the bundle raw files.

React's printed assets are the canvas entry (8819), canvas CSS (1014), and `jsx-runtime-B--JYP1f.js` (67721). That last file is not "the JSX runtime alone." Vite names the shared vendor chunk after its first module (`jsx-runtime` in the manifest). The chunk is the shared React vendor bundle: `react`, `react-dom`, and `react/jsx-runtime` pulled out because the board and canvas entries both import React. It is most of React's 77554 total. Hotwire's total is Stimulus, Turbo, the canvas controllers, and CSS. Turbo alone is 28710 gzip bytes in the Hotwire raw file; Stimulus is 11072. Hotwire still ships less overall because it does not ship that React vendor chunk.

Caveat, same as round one: React's bundle is a mostly one-time cached cost. Hotwire's per-interaction HTML for these saves is empty-body gzip (20 bytes). React JSON bytes per interaction are not measured, so total session bytes are not measured.

### State lines: Hotwire wins

React 2122, Hotwire 1852. Difference 2122 - 1852 = 270. The counting rule excludes paint-only JSX and paint-only DOM writes on both sides. Counted file lists are in the results file.

React's extra counted lines include `frontend/canvas/api.ts` (147) for JSON parse and fetch, and more server JSON builder lines on the shared models (`document.rb` 18 and `shape.rb` 16 on the React count, versus 7 and 3 on Hotwire, because `as_api_json` counts only for React). Hotwire's largest counted file is `selection_controller.js` at 985 lines. React spreads the matching work across `CanvasViewport.tsx` (583), `saveState.ts` (328), `CanvasPage.tsx` (252), and `documentOps.ts` (218). The gap is real under the written rule. It is still a line count, not a claim about which structure is easier to change.

## 6. Framework cost or round trip?

Readers will ask whether a gap comes from the frontend framework itself or from choosing a server round trip over client work. Interval start and end points are in [`docs/scorecard-canvas-intervals.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/scorecard-canvas-intervals.md). Every request in this scorecard went to `127.0.0.1` on the same VM, so network latency was effectively zero. Any design that waits on a round trip inside a measured window is understated relative to a real network. Pure-client windows are not. Real-network numbers are not measured.

I use three labels: (a) client cost that is not a round trip, (b) architecture choice (round trip versus client), (c) unclear. For (a) I split what the framework supplies from what this implementation wrote by hand. I do not invent numbers for code that was not built.

### Pointer-up to saved (within noise)

**Window:** start at `pointerup` that ends a one-shape drag. End at the first animation frame after a successful save `fetch` response body is fully available to the page (empty body for Hotwire, JSON for React).

**React:** `commitTransform` path ends the drag through `onShapesCommit` then `commitDocument` then `applySave` in `frontend/canvas/CanvasPage.tsx`, which calls `postShapes` in `frontend/canvas/api.ts`. The harness end waits on that response.

**Hotwire:** `commitTransform` in `selection_controller.js` calls `commitDocumentChange` then `enqueueSave` then `postSave` (`fetch` to `/hotwire/canvas/:id/shapes`). `Hotwire::Canvas::ShapesController#create` answers with `head` and save headers. No Turbo stream and no HTML body on success. `finishSave` reads headers and calls `session.accept`. The harness end still waits on that response.

**Classification:** (b) for what sits inside the window on both apps: the measured interval includes a save round trip by contract. The row is within noise (React median 30.39990234375 ms, Hotwire 29.5 ms), so there is no framework winner here. Because localhost hides WAN latency, this row understates a real network for both stacks the same way. How much is not measured.

### Drag-move one shape (within noise)

**Window:** start at drag `pointerup`. End at the first animation frame where `prop-x` shows the post-drag document X. Live SVG geometry during the drag does not move `prop-x`; the end marks local commit paint.

**React:** pointer-up commits through `translateShapes` and `onShapesCommit` then `commitDocument` then `applySave` (`flushSync` setState). `prop-x` comes from the React properties panel reading committed shapes. `postShapes` is fired from `applySave`, but the harness stops on `prop-x`, not on the response.

**Hotwire:** `commitTransform` calls `syncProperties` (writes `prop-x` via `properties_controller.js` `sync`) before `commitDocumentChange` / `enqueueSave`. The save `fetch` starts after `prop-x` is already updated. No HTML swap is required for that paint.

**Classification:** pure client work inside the measured window on both sides. The row is within noise (React 13.8499755859375 ms, Hotwire 12.9998779296875 ms). No gap to attribute. The concurrent save request is outside the harness end.

### Undo one step (React wins)

**Window:** start at click on `btn-undo`. End at the first animation frame where `prop-x` shows the pre-move geometry.

**React:** `onUndo` then `undoChange` (`saveState.ts`) then `applySave` (`flushSync`). Inverse save is enqueued and `postShapes` starts, but the harness end is optimistic `prop-x` from the state swap. No wait on the response.

**Hotwire:** `undo()` then `session.undo()` (`document_session.js`) then `applyShapes` then `paint` then `syncProperties` (sets `prop-x`). Then `enqueueSave` starts `postSave`. Successful saves still return `head` only. Nothing in this path waits for the fetch, a Turbo stream, or a server-rendered template before `prop-x` updates. The 61.5499267578125 ms median is client work: full-document DOM sync in `applyShapes` plus panel sync.

**Classification:** not a round trip. Both apps use the same save architecture for this interval: restore locally, paint, enqueue inverse save without awaiting it. The client cost is (a) with two parts: React's reconciler gives memoized `ShapeNode` / `ShapeLayer` skip-if-unchanged for free; Stimulus has no renderer, so this Hotwire build hand-writes DOM sync and `applyShapes` rewrites every node. The gap is that pairing, not an inherent Hotwire floor. A dirty-shape patch from `document_session` would be ordinary Stimulus code. It was not built. Numbers for it are not measured.

### Commit a property edit (within noise)

**Window:** start at Enter on `prop-x`. End at the first animation frame where the selected shape's SVG geometry reflects the new X.

**React:** `PropertiesPanel` `commit` then `onCommit` then `commitDocument` then `applySave`. Scene nodes re-render from state. Save fetch starts but is not the harness end.

**Hotwire:** `properties_controller.js` `commit` then `selection_controller.js` `applyProperty`, which calls `applyShapeGeometry` on selected elements, then `syncProperties` / `paintHandles`, then `commitDocumentChange` / `enqueueSave`. Scene attributes are written before the fetch returns.

**Classification:** pure client inside the window on both sides. Within noise (React 4.2999267578125 ms, Hotwire 3.300048828125 ms). No gap to attribute.

### Frame timing and derived drag wall time (React wins at 50 and 500)

**Window:** consecutive `requestAnimationFrame` deltas while a scripted drag of N selected shapes runs. Saves run on pointer-up, after this window.

**React:** each move updates `transform` state in `CanvasViewport.tsx`. Memoized nodes skip unchanged shapes. No `postShapes` during the drag. No selection-group `<g transform>` either; only the camera group uses a transform.

**Hotwire:** each move runs `applyMove` then `applyShapeGeometry` on each selected target. No `postSave` during the drag. The plan requires no server round trip until pointer-up, and the code matches. No selection-group `<g transform>` during the drag.

**Classification:** not a round trip. Nothing in the drag path at 500 shapes touches the network. The roughly 2x wall-time gap at 500 shapes (1410.85 / 713.595 at cpu=1; 5749.9 / 2721.97 at cpu=4) is (a) client work per pointer move: React reconciler skip-if-unchanged versus hand-written per-shape attribute writes in this Stimulus controller. A single SVG `<g transform>` around the selection during the drag would be ordinary DOM work in Stimulus. Neither app built that. Numbers for it are not measured.

### Bundle and state lines

**Bundle (Hotwire wins):** (a) shipping cost. React's total is dominated by `jsx-runtime-B--JYP1f.js` (67721 of 77554 gzip bytes), the Vite-shared vendor chunk that holds `react`, `react-dom`, and `react/jsx-runtime` (named after the first module). That is not a round-trip choice inside an interaction window.

**State lines (Hotwire wins):** (c) unclear as a runtime claim. It is a counting-rule result, including React-only JSON API lines. It is not evidence about round trips versus client work during the measured intervals.

## 7. What it means

Round one's write-up concluded that the board result was mostly about the spec and developer skill, not React versus Hotwire. Both boards met the suite. Hotwire shipped less JS and fewer state lines. Move latency was a tie. React's clear win was opening card detail by reusing client data. That card-detail gap was an architecture choice: client data versus a server fetch.

This canvas round complicates that reading. A canvas with hundreds of selected shapes and 60 fps drag is close to the class of UI where React's update model is supposed to help, and the measurements partly show that. The runtime wins that matter here (frame timing at 50 and 500, drag wall time at 500, undo) are not Hotwire waiting on the server inside those windows. They are client costs: React's reconciler skipping unchanged memoized nodes, against Stimulus controllers that hand-wrote DOM sync and took the simple full-sync / per-shape-write path in this build. That is not an inherent Hotwire floor. Hotwire still ships less JS and counts fewer state lines, and the single-shape interactions that look like round one's moves stay within noise, including the one row that does wait on a save round trip.

So the claim that most complex UIs do not need React is not killed by this round, and it is not strengthened either. For board-like optimistic CRUD, round one still stands. For pointer-heavy document editing at hundreds of selected nodes, this React build showed a measurable client-update advantage over this Hotwire build's hand-written sync. Whether that advantage is worth the React vendor chunk, or whether a dirty-shape patch or a selection-group transform in Hotwire would close it, is not answered here. Numbers for those alternatives are not measured.

Both apps still met the full contract. Capability is not the gap. Cost under load is.

## 8. Limits of this round

- **One shared VM, one browser.** Host `grok-bot-vm-414746930`, headless Chromium via Playwright, localhost only. Network throttling is not stated in the scorecard. I treat it as not applied. Round-trip intervals are understated versus a real network. How much is not measured.
- **Frame-clock medians.** Many frame medians sit near 16.7 to 17.3 ms even with frame-rate limit and vsync disabled. The scorecard leans on p95, max, and slow counts when both medians sit in that band.
- **Scripted Playwright input.** Drags are `mouse.move` with a fixed step count. That is not a human wrist.
- **Trimmed frame samples in repo.** In-repo `canvas-frames-*.txt` files omit per-sample lines. Derived wall-time sums came from the experimenter's archived untrimmed files, as stated in the results doc. I did not remeasure.
- **React JSON bytes per interaction.** Not measured. Total session bytes are not measured.
- **Initial load and time to interactive.** Not measured.
- **Implementation effort.** Not measured.
- **Accessibility.** Not measured.
- **Run order.** React ran before Hotwire at each step. They were not interleaved with a reversed pass.
- **Plan decisions.** Product choices from the canvas plan are recorded as resolved in [`docs/plan-canvas.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/plan-canvas.md) section 8 ("Decisions taken during the build", [#43](https://github.com/naofumi/react_hotwire_board_shootout/pull/43)). The two apps differ only on text hit bounds: React uses a fixed per-character estimate in `frontend/canvas/selection.ts`; Hotwire uses SVG `getBBox()` in `app/javascript/controllers/canvas/geometry.js`.
