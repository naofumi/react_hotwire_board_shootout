# Properties scorecard intervals

How the properties harness detects each interval. Both apps are black boxes: the harness drives the browser, reads `data-testid` values, calls `window.setPropertiesSelectionForTest` / `window.getPropertiesStateForTest`, and watches animation frames. It does not add hooks to either panel.

## State-lines counting rule

Locked before the first count. Written here and emitted as the `rule:` row of `bin/scorecard properties-state-lines`.

Count non-blank, non-comment source lines in the compared panel code whose job is subscribing to the store, deriving mixed/enable/visibility display state, holding field drafts, or writing store actions from control events.

Scan only panel trees, symmetrically:

- React: `frontend/properties/**` excluding tests
- Hotwire: `app/javascript/controllers/properties/**` excluding tests, plus `app/views/hotwire/properties/**`, plus `app/helpers/hotwire/properties_helper.rb`

Do not count the shared store module, the shared canvas renderer, Rails seed/boot, CSS, tests, or route wiring. Do not count markup that only places `data-testid` hooks without conditional logic. Exclude `frontend/shared/properties/` entirely.

Each scanned source file is locked to the bytes this rule names. A whole-file include counts every code line in that file. A line include counts only the listed code lines. A line except skips listed paint/markup lines. If a scanned file is missing from this rule, or a locked file's bytes changed, `state_lines` is not measured. List every counted file and every borderline include/exclude decision in the raw output.

## Drag panel fan-out

Command: `bin/scorecard properties-latency --app=react|hotwire --interval=drag-fanout --shapes=1|50|500 --cpu=1|4 --runs=N`

- **Document:** Properties stress (`id=2`).
- **Prepare (before arm):** select `N` shapes via `setPropertiesSelectionForTest` (ids from the store). Setup must finish before the start mark.
- **Start:** each store geometry write during a scripted drag of the selection (harness stamps when `getPropertiesStateForTest` geometry for the selection bounds or single shape changes mid-drag).
- **End:** the first animation frame on which `prop-x`, `prop-y`, `prop-width`, and `prop-height` match the store's single-shape geometry or `selectionBounds`, and every other panel field still matches the store's mixed / concrete / enable / visibility state for that selection.
- **Sample:** one latency sample per geometry write observed during the drag (at least one write required). Run median/p95 over the pooled samples from completed runs when reporting per the Ruby layer; each run contributes its per-write samples.

## Select-all to panel settled

Command: `bin/scorecard properties-latency --app=react|hotwire --interval=select-all --cpu=1|4 --runs=N`

- **Document:** Properties stress (`id=2`).
- **Prepare (before arm):** page ready, empty selection.
- **Start:** call `setPropertiesSelectionForTest` with every stress shape id.
- **End:** first animation frame where panel bounds / mixed / concrete values and enable/visibility match the store.

## Field edit to canvas+panel settled

Command: `bin/scorecard properties-latency --app=react|hotwire --interval=field-edit --shapes=1|50|500 --cpu=1 --runs=N`

- **Document:** Properties stress (`id=2`).
- **Prepare (before arm):** select `N` shapes via `setPropertiesSelectionForTest`. Focus `prop-x` and type a new integer X.
- **Start:** `keydown` of Enter on `prop-x`.
- **End:** first animation frame where the store, canvas shape attributes, and panel `prop-x` (bounds `x` when `N > 1`) all show the committed landing value.

## Frame timing (mounted and unmounted)

Command: `bin/scorecard properties-frames --app=react|hotwire --shapes=1|50|500 --cpu=1|4 --runs=N --panel=mounted|unmounted`

While a drag of `N` selected shapes runs on the stress document, page script records `requestAnimationFrame` timestamps. Report median, p95, and max of consecutive-frame deltas pooled across completed runs, plus slow frames (`> 20` ms). CPU throttle uses CDP `Emulation.setCPUThrottlingRate`. Chromium launches with `--disable-frame-rate-limit` and `--disable-gpu-vsync`.

- **`--panel=mounted`:** normal page; during the drag the panel must keep geometry fields on bounds/single-shape and keep every other field consistent with the store (same honesty rule as drag-fanout).
- **`--panel=unmounted`:** harness strips the panel before measuring (Hotwire: omit the panel from the document response; React: rewrite the properties entry so `createRoot(...).render(...)` becomes `.render(null)`), leaving shared canvas + store only. This is the baseline that isolates panel cost from the shared canvas.
- Results runs report both modes and `mounted - unmounted` as the panel-attributed delta. Each command invocation measures one `--panel` value.

## Bundle

Command: `bin/scorecard properties-bundle --app=react|hotwire`

Production build. Report two gzip totals per app:

1. **panel** JS/CSS — React: `frontend/properties/**` attributed from the Vite entry source map / CSS split; Hotwire: properties controllers and panel Stimulus wiring (`properties` entry + `controllers/properties/**`).
2. **shared** JS/CSS — `frontend/shared/properties/**` plus shared canvas host boot, and the shared `properties` stylesheet. Does not decide the panel row.

Vendor frameworks (React runtime, Stimulus, Turbo) are listed separately and do not decide the row.
