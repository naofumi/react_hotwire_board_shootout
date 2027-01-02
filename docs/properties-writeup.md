# React vs Hotwire on a Figma-style properties panel: round three

## 1. The question

At Kaigi on Rails, I argued that most complex UIs do not need React. I hold that claim, so this write-up has to be read with that in mind. Round one was a Linear-style board. Round two was a Figma-style canvas. Round three isolates the properties panel: one shared document store and one shared SVG canvas, with only the panel built twice.

The question for this round is narrow. Does a Stimulus panel that keeps an explicit store (controllers subscribe; no `data-action` as the state bus) hold up against React when the panel has interdependent controls: fan-out to many selected shapes, mixed values, live drag updates, and derived enable / visibility?

Yes on capability and on drag fan-out latency. Both apps pass 14/14 suite scenarios. Drag panel fan-out is within noise at every shapes × cpu cell under the fixed spread rule. React wins as-run frame timing at 500 selected shapes with 4× CPU (including page framework overhead), panel JS gzip bytes, and shows a real sample separation on select-all and on field-edit at 500 shapes even though those rows stay "within noise" under the range rule. Hotwire wins `state_lines` (387 against 414), `panel_code_lines` (595 against 722), and vendor JS gzip bytes (39782 against 67721).

Both sides keep all state in the client after seed load. There are no server round trips inside any measured interval. Gaps here are not "Hotwire waited on HTML." They are framework cost (Stimulus document-wide MutationObservers on canvas attribute churn; React's re-render model; vendor and panel bundle sizes) and code-shape choices in each twin. Numbers for a different Stimulus binding style are not measured.

The numbers come from [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md). Anything that file did not measure is marked "not measured".

## 2. Setup

- **Spec:** both apps implement [`docs/plan-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/plan-properties.md): a right-hand properties panel over a shared store and shared SVG canvas. Mixed values, selection bounds for multi-select geometry, live updates during drag and resize, derived enable / visibility, align / distribute, constraints, and a text section.
- **Backend:** one Rails app. React lives at `/react/properties/:document_id`. Hotwire lives at `/hotwire/properties/:document_id`. Rails hydrates the seed only. No properties write API.
- **Shared plumbing:** `frontend/shared/properties/` (store, geometry, renderer, boot). Same store actions and same canvas on both pages. Not scored as a panel winner.
- **Judge:** one Playwright suite under `e2e/properties/` with 14 scenarios.
- **Measured commit:** `272de89c8b9b3ca94114d6483cdb43957517d7ec` (`272de89`). Interval definitions are in [`docs/scorecard-properties-intervals.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/scorecard-properties-intervals.md).
- **Machine:** one 8-CPU Linux VM (Debian 13, Intel Xeon, KVM, 15 GiB), Google Chrome for Testing 159.0.8154.6, Playwright 1.65.2, Node 22.24.0, Ruby 3.3.14. Host `grok-bot-vm-414746930`. Details are in [`docs/results/properties/raw/machine.txt`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results/properties/raw/machine.txt).
- **Runs:** latency and frames used 20 runs each. Apps interleaved react then hotwire. Requests went to `127.0.0.1` on the same VM. Frame timing used CPU throttle rates 1 and 4. Field-edit used throttle rate 1. Drag-fanout and select-all used 1 and 4.
- **Line counting:** the rule was written before counting. The printed rule and every counted file are in the state-lines raw files under `docs/results/properties/raw/`.

## 3. How we kept it fair

Each React slice and its Hotwire twin was built by separate agents that never read each other's code. The store and canvas are shared measurement plumbing, not a shared panel UI.

What this round removes on purpose:

- Server round trips after hydrate. Round one's card-detail gap and round two's save windows are out of scope here.
- Canvas product surface. The shared renderer is baseline plumbing. Frame rows are labelled as including page framework overhead; `mounted − unmounted` is not scored as panel cost because the unmounted baselines already differ across apps ([`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md) Frame timing).

Contract choices that shape both twins:

- React: context plus `useSyncExternalStore` over the shared store (`frontend/properties/usePropertiesStore.ts`).
- Hotwire: controllers subscribe in `connect` and update their own DOM. Store subscriptions carry state flow. No `data-action` / outlet chain as the state bus (`app/javascript/controllers/properties/fields_controller.js`).

## 4. Results

Source: [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md). Values keep the scorecard's printed precision.

| Measure | React | Hotwire | Scorecard call |
| --- | --- | --- | --- |
| Suite, 14 scenarios | 14 pass | 14 pass | Neither wins |
| Panel JS, gzip bytes | 2507 | 3802 | React |
| Vendor JS, gzip bytes (not the panel row) | 67721 | 39782 | Hotwire lower |
| Drag panel fan-out | see section | see section | Within noise |
| Select-all to panel settled | see section | see section | Within noise |
| Field edit to canvas+panel settled | see section | see section | Within noise |
| Frame timing during drag (as-run, includes page framework overhead) | see section | see section | React |
| State-logic lines | 414 | 387 | Hotwire |
| Panel code lines (not the state-lines row) | 722 | 595 | Hotwire lower |

**Bundle.** The scored panel row is `panel_js_gzip_bytes` only: React 2507, Hotwire 3802 (difference 1295). Source: Bundle section of [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md) and `docs/results/properties/raw/properties-bundle-{react,hotwire}.txt`. Vendor JS does not decide that row: React 67721 (`jsx-runtime-B--JYP1f.js`), Hotwire 39782 (Stimulus 11072 + Turbo 28710). Hotwire ships less vendor JS. Shared JS and page CSS are reported in the same files and do not decide the panel row.

**Drag panel fan-out.** Within noise at every shapes × cpu cell under the spread rule. Medians at shapes=500 cpu=4: React 24.25 ms, Hotwire 24.9500732421875 ms. Full cells and sample-overlap lines are in the Drag panel fan-out section of [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md).

**Select-all and field-edit.** Both rows are within noise under the fixed range rule. Sample-overlap lines show separation anyway:

- Select-all cpu=1: React median 6.5 ms, Hotwire 13.4998779296875 ms; React samples below Hotwire min = 13/20; Hotwire samples above React max = 1/20.
- Select-all cpu=4: React median 20.3499755859375 ms, Hotwire 49.349853515625 ms; React below Hotwire min = 19/20; Hotwire above React max = 19/20.
- Field-edit shapes=500: React median 8.5 ms, Hotwire 13.199951171875 ms; React below Hotwire min = 18/20; Hotwire above React max = 3/20.

The calls stay "within noise" because the absolute median gap is smaller than the wider sample range (select-all cpu=4 gap 28.9998779296875 vs Hotwire range 36.800048828125; field-edit 500 gap 4.699951171875 vs React range 9.2998046875). The overlap lines are the honest second view. Source: Select-all and Field edit sections of [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md).

**Frame timing.** React wins the as-run row. Headline cell shapes=500 cpu=4 mounted: React p95 34.80000000000007 ms and slow (>20ms) 595; Hotwire p95 52.299999999999955 ms and slow 781. At shapes=500 cpu=4 unmounted the shared canvas alone already differs: React p95 34.0 ms / slow 133; Hotwire p95 51.90000000000009 ms / slow 780. Source: Frame timing as-run table in [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md).

**State lines.** Hotwire 387, React 414 (difference 27). `panel_code_lines`: Hotwire 595, React 722. Source: State lines section of [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md) and `docs/results/properties/raw/properties-state-lines-{react,hotwire}.txt`.

**Noise rule.** Latency uses the same post-hoc spread rule as earlier rounds: within noise when the absolute median gap is smaller than the wider sample range. Frame timing uses the separate call rule printed in the results file.

## 5. Why each gap exists

This section is a read of the code on `main` after the build finished, plus the diagnostics already recorded in [`docs/results-properties.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties.md). I state only what the files support. Where a reading of a profile or trace is involved, I label it interpretation.

### Frame timing at 500 shapes, 4× CPU: React wins

As-run mounted numbers include page framework overhead. They are not a panel-only cost. Unmounted baselines already favor React at this load, so subtracting mounted − unmounted would not isolate the panel.

Diagnostics under `docs/results/properties/raw/diagnostics/` explain part of the Hotwire cost on an attribute-churning page:

- Unmounted observer inventory (`mutation-observers-unmounted.txt`): React 1 observer (Playwright `#document` childList); Hotwire 5 (four Stimulus observers on `HTML`/`DIV` plus the Playwright observer). Panel field present: false on both.
- `Stimulus.stop()` did not remove the Hotwire unmounted slow-frame pile: `diag-stimulus-stopped-unmounted-hotwire.txt` p95 52.0 ms, slow 782 (results Diagnostics table).
- Disconnecting all MutationObservers (`diag-mo-disconnected-*`) brings unmounted p95 to 34.79999999999973 (Hotwire) vs 34.600000000000136 (React). Slow counts remain 431 (Hotwire) vs 326 (React). Mounted slow counts after the same disconnect are 741 vs 708. The p95 values are close; the slow-count gap is unexplained from these numbers.

Interpretation from `docs/results/properties/raw/diagnostics/cpuprofile-analysis.txt` (not a scorecard measurement): Hotwire unmounted lists `setAttribute` 738.1 ms and `processMutation@stimulus.min-4b1e420e.js` 192.4 ms; React unmounted lists `setAttribute` 325.1 ms and no Stimulus `processMutation` row. After `Stimulus.stop()`, Hotwire unmounted still lists `processMutation` 149.3 ms.

Interpretation from `docs/results/properties/raw/diagnostics/trace-analysis.txt`: as-is unmounted Hotwire reps show main-thread JS `onPointerMove@renderer-…` ≈1089–1122 ms and `(anon)@stimulus.min-…` ≈264–288 ms inside the drag window; as-is unmounted React reps show `D@react-…` ≈440–483 ms and no Stimulus row.

Mechanism in plain terms: the shared renderer rewrites shape attributes on every drag move. Stimulus keeps document-wide MutationObservers for controller lifecycle. Those observers see that attribute churn even when the properties panel is unmounted. React has no equivalent observer tax on this page. That is framework cost on this stack, not a server round trip and not a choice unique to the Hotwire panel twin. I do not propose a fix as if it were measured. Numbers for a Stimulus build without those observers, or with a different observer scope, are not measured.

### Panel JS: React wins; vendor JS: Hotwire lower

Panel JS gzip: React 2507, Hotwire 3802. Hotwire's panel assets in `properties-bundle-hotwire.txt` are `display-40202a9d.js` 1606, `fields_controller-ac1fcdc2.js` 2033, and `properties-ccb95b4e.js` 163. React's panel chunk is 2507. That gap is panel code shape and packing, not the React vendor chunk.

Vendor JS gzip: React 67721, Hotwire 39782. Same pattern as round two: React's Vite-shared vendor chunk holds `react`, `react-dom`, and `react/jsx-runtime`. Hotwire ships Stimulus plus Turbo and still ships less vendor overall. Vendor is framework shipping cost. It does not decide the panel JS row.

### Select-all / field-edit separation: React lower samples, calls still within noise

Both intervals are pure client work: `setPropertiesSelectionForTest` or Enter on `prop-x`, then the first frame where panel (and for field-edit, store and canvas) match. No fetch sits inside the harness end.

Under the fixed spread rule the rows have no winner. The sample-overlap lines still show React's samples clustering lower, especially select-all at cpu=4 (19/20 React samples below Hotwire's minimum; 19/20 Hotwire samples above React's maximum) and field-edit at 500 shapes (18/20 React below Hotwire min). Report both views. Do not upgrade those rows to React wins without changing the call rule.

### Drag fan-out: within noise

From each store geometry write during a drag to the first frame where geometry fields and every other panel field match the store. Medians stay close across shapes and CPU settings. That is the latency row that most directly tests live interdependent fan-out. It is a tie under the written rule.

### State lines and panel code lines: Hotwire wins / lower

`state_lines`: Hotwire 387 (`display.js` 146 + `fields_controller.js` 241), React 414 (`selectionView.ts` 219, `PropertyField.tsx` 76, and the other counted files in the React raw). `panel_code_lines`: Hotwire 595, React 722. These are counting-rule results, not runtime proof. The gap is real under the written rule.

### Suite: tie

Both apps pass every scenario (14/14). Capability is not the gap.

## 6. Framework cost or design choice?

Readers will ask whether a gap comes from the frontend framework itself or from how each twin wrote its panel. After seed load, neither app waits on a server response, a Turbo stream, or a template HTML swap inside any measured window. Every request in this scorecard went to `127.0.0.1` on the same VM. There is no round-trip row here.

I use two labels: (a) framework cost, (b) code-shape choice in this twin. I do not invent numbers for code that was not built.

### As-run frames at 500 / cpu=4 (React wins)

**(a) Framework.** Stimulus document-wide MutationObservers react to shared-canvas attribute writes during drag. Diagnostics show that tax with the panel unmounted, that `Stimulus.stop()` did not clear it, and that disconnecting observers collapses p95 toward React while leaving an unexplained slow-count gap (431 vs 326 unmounted). React's page has no matching Stimulus observers. The as-run row also includes each page's framework overhead by label in the results file.

**(b) Not isolated.** `mounted − unmounted` is not scored as panel cost because unmounted baselines already differ. Panel update work during mounted drag is real on both sides (`fields_controller.js` `sync`, React `PropertiesPanel` + field components), but this round does not claim a measured panel-only delta.

### Drag fan-out (within noise)

Pure client on both sides. No framework winner under the spread rule. Both twins recompute derived display from the shared store on updates: React through `derive*View` in `selectionView.ts` and a re-render; Hotwire through `panelDisplay` / `actionsDisplay` in `display.js` and DOM writes in `sync()`.

### Select-all and field-edit (within noise; overlap favors React)

Pure client. Call rule says within noise. Overlap lines show separation. That separation is client update cost under load, not a round trip. Splitting how much is React's reconciler versus Hotwire's manual sync loop is not measured beyond the diagnostics already quoted for frames.

### Bundle

**Panel JS (React wins):** mostly (b) how each panel packed, with Hotwire splitting display helper and fields controller. **Vendor JS (Hotwire lower):** (a) shipping React's runtime versus Stimulus+Turbo.

### State lines / panel code lines (Hotwire)

**(b) and counting rule.** Not a runtime claim about frames or latency.

### Code shape without `data-action`

The Hotwire plan required store subscriptions instead of `data-action` as the state bus. In `app/javascript/controllers/properties/fields_controller.js`, `connect()` (lines 43–105) queries every control, attaches focus / blur / keydown / change / click listeners by hand, then `subscribe(() => this.sync())`. `disconnect()` (lines 107–145) tears those listeners down. React wires the same events as JSX props in `PropertyField.tsx`, `ConstraintToggle.tsx`, and `PropertiesPanel.tsx` without a mirrored connect/disconnect block.

That boilerplate is a code-shape cost of this Stimulus binding style. A `data-action` variant was not built. Numbers for it are not measured. It could be a later separate measured variant.

## 7. What it means

Round one concluded that a Linear-style board did not need React to stay manageable; React's clear win was opening card detail by reusing client data. Round two found React ahead on canvas frame timing and undo when Stimulus took a simple full-sync / per-shape-write path, with no server wait inside those windows.

Round three answers a tighter question. For a Figma-style properties panel with mixed values, live drag fan-out, and derived enable / visibility, a Stimulus panel on an explicit shared store holds up on the contract suite and on drag-fanout latency. React still wins the heavy as-run frames cell at 500 shapes with 4× CPU, and it ships less panel JS. Part of the frames gap is framework machinery Stimulus brings to an attribute-churning canvas page, visible even with the panel unmounted. Hotwire still ships less vendor JS and counts fewer state and panel lines.

So the claim that most complex UIs do not need React is not killed here. Interdependent panel controls did not require React for correctness or for drag-fanout latency under the written rule. The claim is also not a free pass on pointer-heavy pages that rewrite many DOM attributes every frame while Stimulus observers watch the tree. Whether a different Stimulus observer setup or a `data-action` panel would change the frames or line-count picture is not answered. Numbers for those alternatives are not measured.

Both apps still met the full contract. Capability is not the gap. Cost under load is, and on this round that cost is client-side.

## 8. Limits of this round

- **One shared VM, one browser.** Host `grok-bot-vm-414746930`, headless Chromium via Playwright, localhost only. Network throttling is not stated in the scorecard. I treat it as not applied. This round has no round-trip intervals to understate.
- **Frame-clock medians.** Many frame medians sit near 16.7 to 17.3 ms even with frame-rate limit and vsync disabled. The scorecard leans on p95, max, and slow counts when both medians sit in that band.
- **As-run frames include page framework overhead.** Unmounted baselines differ across apps. Panel-only frame cost is not scored.
- **Scripted Playwright input.** Drags are harness-driven. That is not a human wrist.
- **Select-all and field-edit use 20 runs.** With outliers, printed p95 is the second-largest sample and sits close to max.
- **Drag-fanout at 500 shapes cpu=1** has fewer pooled samples (React 68, Hotwire 125) than other drag-fanout configs; samples are per observed geometry write.
- **Diagnostics are not scorecard rows.** Large `.json` traces and `.cpuprofile` files are archived off-repo; only text summaries are in-repo. `mutation-counts.json` was not in the delivered archive (not measured).
- **`data-action` Stimulus panel.** Not built. Not measured.
- **Initial load and time to interactive.** Not measured.
- **Implementation effort.** Not measured.
- **Accessibility.** Not measured.
- **Run order.** React ran before Hotwire at each step. They were not interleaved with a reversed pass.

## 9. Addendum: data-action panel and scoped Stimulus

After the round-three write-up above, two Hotwire variants were built and measured. Numbers in this section come only from [`docs/results-properties-variants.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties-variants.md) (raw under `docs/results/properties-variants/raw/`). Before static files (bundle, state-lines, suite) were re-run at `5939974` after a provenance incident; see that doc's Provenance incident note. No new measurements were taken for this addendum.

### data-action Stimulus panel (`hotwire-actions`, PR 60)

The subscribe Hotwire twin still wires events in `connect` / `disconnect`: `app/javascript/controllers/properties/fields_controller.js` lines 57–96 attach focus / blur / keydown / change / click listeners by hand, and lines 114–142 tear them down. The actions twin declares the same events as Stimulus `data-action` attributes on the controls (`app/views/hotwire/actions/properties/_panel.html.erb`, e.g. lines 20, 40, 59, 71; action strings in `app/helpers/hotwire/actions/properties_helper.rb` lines 6–24). Its `connect` / `disconnect` keep only the store subscription and a canvas pointerdown blur (`app/javascript/controllers/properties_actions/fields_controller.js` lines 47–61). Store subscriptions still carry state flow on both twins.

At `5939974` (after the actions panel, before scoping):

| Measure | React | Hotwire (subscribe) | Hotwire-actions | Source |
| --- | --- | --- | --- | --- |
| `state_lines` | 414 | 387 | 313 | State lines / Before in [`docs/results-properties-variants.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties-variants.md) |
| `panel_code_lines` | 722 | 595 | 561 | same |
| panel JS gzip bytes | 2507 | 3802 | 3165 | Bundle / Before |
| vendor JS gzip bytes | 67721 | 39782 | 39782 | Bundle / Before |

Hotwire-actions has fewer state lines and panel code lines than the subscribe Hotwire twin, and fewer panel JS gzip bytes (3165 against 3802). React still has the lowest panel JS (2507). Both Hotwire apps ship less vendor JS than React (39782 against 67721). Suite: all three 14/14.

Drag panel fan-out, select-all, and field-edit: every Hotwire vs Hotwire-actions cell at `5939974` is within noise under the spread rule (Calls (a) under each latency section). Latency is about the same as the subscribe variant.

### Stimulus scoped to the panel (PR 61, `549ac30`)

Mechanism: with `Application.start()` on the document, Stimulus keeps document-wide MutationObservers. During a 500-shape drag the shared SVG renderer rewrites many attributes every move; those observers receive mutation records for that churn even when no `data-controller` / `data-action` attribute changes. Round three's diagnostics already showed that tax with the panel unmounted. PR 61 starts Stimulus on the panel element instead: `Application.start(panel)` in `app/javascript/properties.js` and `app/javascript/properties_actions.js` (lines 13–15), after `bootPropertiesPage` on the page root. Canvas attribute writes then fall outside the Stimulus root.

Select-all cpu=4 before → after: Hotwire 37.6500244140625 → 19.8499755859375 (delta -17.800048828125); Hotwire-actions 40.800048828125 → 20.0999755859375 (delta -20.7000732421875). Field-edit shapes=500: Hotwire 14.2999267578125 → 9.7498779296875 (delta -4.550048828125); Hotwire-actions 14.5999755859375 → 8.6500244140625 (delta -5.949951171875). The range rule still calls every before→after pair within noise. Sample-overlap (toward the lower median) fully separates select-all cpu=4 on both Hotwire apps (20/20 after below before min; 20/20 before above after max) and mostly separates field-edit 500 (Hotwire 16/20 and 2/20; Hotwire-actions 16/20 and 7/20). React's same cells do not separate (select-all cpu=4: 1/20 and 1/20; field-edit 500: 1/20 and 2/20). Source: Select-all and Field edit Calls (b) in [`docs/results-properties-variants.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results-properties-variants.md).

Frames at shapes=500 cpu=4 after scoping sit near each other on the mounted row (React p95 51.29999999999973 / slow 769; Hotwire 51.59999999999991 / 749; Hotwire-actions 51.200000000000045 / 753). That clustering is not a clean win story: React's own mounted p95 moved 35.0 → 51.29999999999973 and slow 719 → 769 between the before and after runs with no React code change, and printed p95 values cluster near frame-clock multiples around 35 and 51 ms (Frame p95 / slow-count notes). Under the frame call rule at `549ac30` shapes=500 cpu=4 mounted, React wins against Hotwire on p95; Hotwire-actions wins against React on p95. Unmounted at the same cell, React wins against both. Drag panel fan-out stays within noise for every before→after pair and every three-way pair at `549ac30` (Drag panel fan-out Calls (b) and (c)).

### Framework cost vs design choice

The document-wide Stimulus observer cost was a framework-default cost: Stimulus observes the whole document unless you pass a different root to `Application.start`. That default is removable with one line of configuration (`Application.start(panel)` instead of the document). The select-all / field-edit drops and the frame cluster above are the measured before/after under that change; they stay within noise under the range rule, with the overlap and frame-clock caveats already stated. This is a framework-default finding, not a Hotwire-architecture limit, and not a React loss. The data-action twin's shorter connect/disconnect and lower line / panel-JS counts are a code-shape choice in that twin.

Winners as the variants scorecard prints them: React wins panel JS gzip bytes against both Hotwire variants (2507 vs 3802 / 3165 before; 2507 vs 3984 / 3348 after). Hotwire wins vendor JS (39782 against 67721). Hotwire-actions wins `state_lines` (313 against Hotwire 387 and React 414) and `panel_code_lines` (561 against 595 and 722). Drag fan-out is a tie. Select-all and field-edit stay within noise under the range rule; the overlap lines above are the second view.

**not measured:** the shared canvas renderer rewrites unchanged attributes (same-value `setAttribute` calls still produce mutation records and cost); skipping unchanged writes is an untested idea that would touch shared code.

A later Stimulus-only experiment on the pre-scoping build (`5939974`) is in [`docs/results-stimulus-attrfilter.md`](results-stimulus-attrfilter.md). Stock Stimulus was taking hundreds of thousands of mutation records on a 500-shape drag because `AttributeObserver` did not pass `attributeFilter`; a one-line Stimulus change dropped those records to zero. That cost is not a MutationObserver limit. It says nothing about the scoped build `549ac30`.
