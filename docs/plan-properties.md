# Phase 1 plan (properties round)

This file is the round three contract for a Figma-style properties panel built twice, in React and in Hotwire, on one Rails app. Round one is the Linear-style board in [`docs/plan.md`](plan.md). Round two is the canvas in [`docs/plan-canvas.md`](plan-canvas.md). This round lives in the same repo under a separate namespace. It must not change round one or round two behaviour or their suites.

Round two found that React's frame-timing and undo wins were client-side derived rendering, not server round trips ([`docs/canvas-writeup.md`](canvas-writeup.md)). Round three isolates that cost: one shared document store and one shared drawing surface, with only the properties panel compared.

## 1. Scope

Round three includes the following.

- A right-hand properties panel that reads and writes selection and document state. Think Figma's properties panel, Excalidraw's shape properties, or Linear's issue side panel.
- Both apps use the same client store shape and the same store actions. The measured difference is the reactivity and rendering model, not state-management design.
- Shared state fans out to many interdependent controls (a few dozen, listed in section 3). Non-geometry fields show `Mixed` when values disagree. With 2+ shapes selected, `prop-x` / `prop-y` / `prop-width` / `prop-height` show the selection bounding box (Figma-style) and update every frame during drag or resize. Derived enable, disable, and visibility rules gate controls. Editing a field writes through the store actions below.
- The drawing surface is shared plumbing: one vanilla SVG renderer, fed from the store, mounted by both apps. It supports click-select, shift-click toggle, marquee select, drag-move, and resize so the panel has something to bind to. It is not compared and not scored as a product surface.
- Seed load only. After hydrate, all edits stay in the client store. No save API, no optimistic queue, no undo stack.

## 2. Non-goals

- Canvas performance comparison. Frame cost of the shared renderer is subtracted as a baseline, not scored as a React-vs-Hotwire canvas result.
- Server round trips after seed load. No persistence, no `X-Force-Error`, no pending-save rules.
- Layers panel, toolbar creation tools, pan/zoom chrome, z-order, duplicate, delete, undo/redo.
- Pen paths, rich text, components, grouping, export.
- Authentication, live multiplayer, mobile and touch.
- Creating or renaming documents in the UI. The suite loads a seeded document by id.
- Visual design. Round one and round two stay as they are.

## 3. Component contract

Both apps must match this black box. The two panel implementations share no panel UI code and no panel component code. The store module and the shared canvas renderer are measurement plumbing, like the shared Rails backend in earlier rounds. They are one implementation used by both apps.

### Why the store is shared

Two shapes were considered.

1. One vanilla JS store module, imported by React and by Stimulus. Same state, same actions, same subscribers.
2. The same store API specified twice and built once per stack.

Shape 1 wins. Building the store twice would measure store code as well as panel reactivity. Prefer shared. The store is measurement plumbing. It is not a shared UI implementation.

### React and Stimulus bindings

- React: plain React. Prefer context plus `useSyncExternalStore` over the store's subscribe API. Do not add zustand unless context / `useSyncExternalStore` is shown to be insufficient in review; if it is added, the PR must say why.
- Stimulus: controllers subscribe to the store in `connect` and update their own DOM. Stimulus mounts and binds DOM. Input handlers in controller code call store actions. Do not use `data-action` / outlet chains as the state bus. Store subscriptions carry state flow.

### Routes and layout

| Surface | Path |
| --- | --- |
| React properties page | `/react/properties/:document_id` |
| Hotwire properties page | `/hotwire/properties/:document_id` |
| Shared store + canvas | `frontend/shared/properties/` (vanilla ES modules; Vite alias + importmap `pin_all_from`) |
| Shared canvas CSS | `app/assets/stylesheets/properties.css` (Propshaft link + Vite import) |
| React panel | `frontend/properties/` |
| Hotwire Stimulus panel | `app/javascript/controllers/properties/` |
| Hotwire panel views | `app/views/hotwire/properties/` |
| Hotwire page entry | `app/javascript/properties.js` via importmap (`javascript_importmap_tags "properties"`) |
| Properties Playwright suite | `e2e/properties/` |
| Seed / page boot | Rails only hydrates the document into the page; no properties write API |

Round one's board and round two's canvas routes stay untouched.

Page chrome is: shared canvas host + the compared properties panel. No layers list. No tool palette beyond what the shared canvas needs internally for select / move / resize.

### Store shape

Document coordinates. Shapes are `rectangle`, `ellipse`, or `text`.

```ts
type ShapeType = "rectangle" | "ellipse" | "text";
type TextAlign = "left" | "center" | "right";

type Shape = {
  id: string;
  type: ShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  cornerRadius: number; // meaningful for rectangle only
  fill: string; // CSS hex, e.g. "#RRGGBB"
  fillOpacity: number; // 0..1
  stroke: string;
  strokeWidth: number;
  strokeOpacity: number; // 0..1
  opacity: number; // 0..1
  constraintLeft: boolean;
  constraintRight: boolean;
  constraintTop: boolean;
  constraintBottom: boolean;
  constraintCenterH: boolean;
  constraintCenterV: boolean;
  text: string; // meaningful for text only
  fontSize: number;
  fontWeight: number; // 400 | 700 in the seed
  textAlign: TextAlign;
  zIndex: number;
};

type PropertiesState = {
  shapes: readonly Shape[];
  selectedIds: readonly string[]; // order is selection order; first id is anchor
};
```

Text shapes store explicit `width` and `height` in this round so geometry fields and resize stay uniform. The shared canvas draws the text inside that box. Do not invent a separate text-metrics algorithm in the panel.

### Store actions

The shared module exposes at least:

- `hydrate(shapes)` — replace document; clears selection.
- `select(ids)` — replace selection.
- `toggleSelect(id)` — shift-click toggle.
- `clearSelection()`.
- `selectionBounds(state)` — pure selector. Returns `null` when selection is empty; otherwise `{ x, y, width, height }` as `min x`, `min y`, and the axis-aligned bounds width / height of every selected shape. Belongs in the shared store module, not in either panel.
- `moveBy(dx, dy)` — add delta to every selected shape's `x` / `y`. Used during drag and when committing multi-select `prop-x` / `prop-y`.
- `resizeTo(id, bounds)` — set `x` / `y` / `width` / `height` on one shape (single-select resize).
- `setProperty(key, value)` — see write rules below. No-op on empty selection.
- `align(edge)` — `left` \| `center` \| `right` \| `top` \| `middle` \| `bottom`. Requires 2+ selected shapes. Aligns selected bounds to the selection bounding box.
- `distribute(axis)` — `horizontal` \| `vertical`. Requires 2+ selected shapes. Even gaps between bounds along that axis.
- `subscribe(listener)` / `getState()` — for React `useSyncExternalStore` and Stimulus controllers.

`setProperty` write rules:

- `x` or `y`, one selected shape: set that shape's field to `value`.
- `x` or `y`, 2+ selected: `moveBy` the delta from the current `selectionBounds` so the bounds' `x` or `y` lands on `value`. Relative offsets inside the selection stay.
- `width` or `height`, one selected shape: set that shape's field (clamped).
- `width` or `height`, 2+ selected: no-op this round. The panel disables those inputs; there is no multi-select scale.
- Every other key: write to every selected shape that owns that key.

Property keys and ownership:

| Key | Applies to |
| --- | --- |
| `x`, `y`, `width`, `height`, `rotation`, `opacity` | every shape |
| `cornerRadius` | `rectangle` only |
| `fill`, `fillOpacity`, `stroke`, `strokeWidth`, `strokeOpacity` | every shape |
| `constraintLeft`, `constraintRight`, `constraintTop`, `constraintBottom`, `constraintCenterH`, `constraintCenterV` | every shape |
| `text`, `fontSize`, `fontWeight`, `textAlign` | `text` only |

Constraints are stored flags only. The shared canvas does not run a constraints solver. Align and distribute do change geometry.

Numeric geometry writes round to integers. Opacity fields clamp to `[0, 1]`. `width` and `height` clamp to a minimum of `1`. Invalid numeric parses are ignored (store unchanged).

### Mixed values and geometry display

Empty selection: every field shows `""` and is disabled.

`prop-x`, `prop-y`, `prop-width`, `prop-height`:

- One selected shape: that shape's own `x` / `y` / `width` / `height`.
- 2+ selected shapes: the `selectionBounds` values (`x`, `y`, `width`, `height`). Do not show `Mixed` for these four fields. Follow Figma: the panel shows the selection box, which moves and resizes as the selection does.

`prop-rotation` and every other non-geometry field: collect the owned values from the selection. If the collection is empty, show `""` and disable. If every value is strictly equal, show that value. Otherwise show the literal string `Mixed`.

Booleans (constraints): if all owned values are `true`, checked; if all `false`, unchecked; if they disagree, the control shows an indeterminate / mixed state and `data-mixed="true"`.

Align and distribute buttons do not show mixed values.

### Enable and visibility rules

| Control group | Rule |
| --- | --- |
| Entire panel fields | Disabled when selection is empty. |
| `prop-width`, `prop-height` | Display follows the geometry rules above. Editable only when exactly one shape is selected. Disabled (still showing bounds) when `selectedIds.length >= 2`. |
| `prop-corner-radius` | Visible only when selection is non-empty and every selected shape is a `rectangle`. |
| Text section (`section-text` and its fields) | Visible only when selection is non-empty and every selected shape is `text`. |
| Align and distribute buttons | Enabled only when `selectedIds.length >= 2`. |
| Constraint toggles | Enabled only when selection is non-empty and every selected shape shares the same `type`. Disabled when types are mixed. |

### Live updates

While the shared canvas runs a move or resize gesture, the store updates shape geometry on every pointer move. On every animation frame during that gesture:

- `prop-x`, `prop-y`, `prop-width`, and `prop-height` must show the current single-shape geometry or `selectionBounds`, matching the store.
- Every other panel field (fill, stroke, opacity, constraints, text, rotation, corner radius, and the rest) must stay consistent with the store's mixed / concrete / enable / visibility rules for the current selection. Implementations that recompute those derived values on every move are measured honestly; skipping that work to cheapen the drag is out of contract for the scored rows that say so.

If a properties field is focused for edit, store-driven updates do not overwrite that field's draft. Other fields still update. Blur without Enter commits the draft (same as Enter). Escape cancels the draft, restores the store-derived display value, and returns focus to the shared canvas host.

### Keyboard behaviour in fields

- Enter commits the focused field and returns focus to the canvas host.
- Escape cancels the in-progress edit and returns focus to the canvas host.
- Tab / Shift+Tab move between enabled fields inside the panel.
- Canvas hotkeys do not fire while focus is inside a panel field.

### data-testid values

Shell:

- `properties-root`
- `properties-canvas` — host node for the shared renderer
- `properties-panel`
- `shape` on each SVG shape, with `data-shape-id`, `data-shape-type`, `data-selected` (`"true"` \| `"false"`)
- `selection-box` during marquee
- `resize-handle` with `data-handle` one of `nw` `n` `ne` `e` `se` `s` `sw` `w` (single selection only)

Geometry:

- `prop-x`, `prop-y`, `prop-width`, `prop-height`, `prop-rotation`, `prop-corner-radius`

Appearance:

- `prop-fill`, `prop-fill-opacity`, `prop-stroke`, `prop-stroke-width`, `prop-stroke-opacity`, `prop-opacity`

Align / distribute:

- `btn-align-left`, `btn-align-center`, `btn-align-right`
- `btn-align-top`, `btn-align-middle`, `btn-align-bottom`
- `btn-distribute-h`, `btn-distribute-v`

Constraints (`section-constraints`):

- `prop-constraint-left`, `prop-constraint-right`, `prop-constraint-top`, `prop-constraint-bottom`
- `prop-constraint-center-h`, `prop-constraint-center-v`

Text (`section-text`):

- `prop-text`, `prop-font-size`, `prop-font-weight`
- `btn-text-align-left`, `btn-text-align-center`, `btn-text-align-right`

That is thirty-one panel controls plus section hooks. Do not add more without changing this contract.

### Shared canvas behaviour (plumbing only)

- Click empty space clears selection. Click a shape selects only that shape. Shift+click toggles. Marquee intersects bounds; plain marquee replaces, Shift+marquee unions.
- Drag moves every selected shape. Resize handles appear only for a single selection. Updates go through store actions on every pointer move.
- Both apps expose `window.getPropertiesStateForTest()` returning `{ shapes, selectedIds }` and `window.setPropertiesSelectionForTest(ids: string[])` for the suite and harness. Do not expose React- or Stimulus-specific hooks.

### Seed

Load with `bin/rails db:seed` in development and in test. Stable ids.

1. Document `Properties small` — **40** shapes. Mix of rectangles, ellipses, and text. Fixed geometry and style values so the suite can assert selection bounds, mixed fills / rotations, and type-gated controls by known ids.
2. Document `Properties stress` — **500** shapes. Same mix. Used for latency and frame rows at `N = 500`. The contract suite uses `Properties small` unless a scenario names the stress document.

No write-back. Reload restores the seed by re-hydrating the page.

Reusable ideas from round two (geometry, SVG scene, selection hit-testing) may be copied into `frontend/shared/properties/` as new shared code. Do not import React canvas components or Hotwire canvas controllers into that shared tree. Round two apps stay untouched.

## 4. Verification

One Playwright project has two base URL patterns, `/react/properties/:id` and `/hotwire/properties/:id`, and one spec tree under `e2e/properties/`. Done for the contract means every scenario passes on both apps. Round one and round two suites stay green and unchanged.

1. Small seed renders 40 shapes. Known rectangle, ellipse, and text fixtures are present with seed geometry and styles.
2. Click select one shape. Panel fields show that shape's values. Shift-click a second shape with a different fill. `prop-fill` shows `Mixed`. Click empty space clears selection; geometry fields are empty and disabled.
3. Marquee select catches intersecting shapes. Properties match the resulting selection.
4. Select two rectangles with different `x`. `prop-x` / `prop-y` / `prop-width` / `prop-height` show `selectionBounds` (not `Mixed`). `prop-width` and `prop-height` are disabled. Commit a new `prop-x` with Enter. The selection moves so its bounds `x` equals that value; relative offsets stay. Canvas and panel agree. Reload restores the seed (no persistence).
5. Select one rectangle. `prop-corner-radius` is visible. Add an ellipse to the selection. `prop-corner-radius` hides.
6. Select only text. `section-text` is visible. Select a rectangle. `section-text` hides.
7. Select one shape. Align and distribute buttons are disabled. Select a second. They enable. `btn-align-left` lines up both shapes to the selection's left bound; panel `prop-x` becomes that bounds `x`.
8. Select mixed types. Constraint toggles are disabled (`disabled` attribute). Select two rectangles. Constraint toggles enable. Toggle `prop-constraint-left`; both rectangles get `constraintLeft: true` in `getPropertiesStateForTest()`.
9. Drag a multi-selection on the canvas. During the drag, `prop-x` and `prop-y` change every frame with the moving bounds (harness samples at least three distinct values before pointer-up). Non-geometry fields stay consistent with the store throughout. On pointer-up, panel and canvas match the store.
10. Resize a single rectangle by a handle. `prop-width` and `prop-height` update during the gesture. Final panel values match the store.
11. Focus `prop-fill`, type a new hex, press Escape. Value restores. Focus `prop-opacity`, type `0.5`, press Enter. All selected shapes get `opacity: 0.5`. Focus returns to the canvas host.
12. Select-all via `setPropertiesSelectionForTest` on the small document. Panel settles: geometry fields show `selectionBounds`; appearance and other fields show mixed or concrete values matching the store; type-gated sections follow the rules above.
13. Empty selection: align, distribute, and field commits are no-ops and do not throw.
14. On the stress document, select 50 shapes and drag. Panel geometry fields track `selectionBounds` and remain coherent with the store at pointer-up.

## 5. Rubric

Every number carries the command, the commit sha, and the machine that produced it. If a value was not measured, write "not measured". Never guess, round up, or estimate. If React wins a row, the scorecard says so plainly.

These commands are named now. The harness PR will implement them. Until that PR exists, every row is "not measured".

**Bundle.** Production build. Report two gzip totals per app: (1) panel-only JS and CSS (React: `frontend/properties/**`; Hotwire: properties controllers, properties views' page CSS, and panel-only Stimulus wiring), and (2) shared plumbing JS and CSS (`frontend/shared/properties/**` plus the shared canvas host boot) as a separate line that does not decide the row. Do not fold the shared renderer into the panel winner. The command is `bin/scorecard properties-bundle --app=react|hotwire`. This row is not measured.

**Interaction latency.** Scripted Playwright, at least 20 runs each, same machine, CPU throttle `1` and `4` where noted. Report median and p95.

| Interval | Definition | Command |
| --- | --- | --- |
| Drag panel fan-out | From each store geometry write during a drag of `N` selected shapes to the first animation frame on which `prop-x`, `prop-y`, `prop-width`, and `prop-height` match the store's single-shape geometry or `selectionBounds`, and every other panel field still matches the store's mixed / concrete / enable / visibility state for that selection. `N` in `1`, `50`, `500`. CPU `1` and `4`. Stress document. | `bin/scorecard properties-latency --app=react\|hotwire --interval=drag-fanout --shapes=1\|50\|500 --cpu=1\|4 --runs=20` |
| Select-all to panel settled | From `setPropertiesSelectionForTest` selecting all stress shapes to the first frame where panel bounds / mixed / concrete values and enable/visibility match the store. CPU `1` and `4`. | `bin/scorecard properties-latency --app=react\|hotwire --interval=select-all --cpu=1\|4 --runs=20` |
| Field edit to canvas+panel settled | From Enter on `prop-x` with `N` selected shapes to the first frame where store, canvas shape attributes, and panel `prop-x` (bounds `x` when `N > 1`) all show the committed landing value. `N` in `1`, `50`, `500`. CPU `1`. | `bin/scorecard properties-latency --app=react\|hotwire --interval=field-edit --shapes=1\|50\|500 --cpu=1 --runs=20` |

This row is not measured.

**Frame timing attributable to panel updates.** Measure median and p95 frame time during a scripted drag of `N` selected shapes (`N` in `1`, `50`, `500`) at CPU `1` and `4`, at least 20 runs. Run once with the properties panel mounted, and once with the panel unmounted (canvas + store only). Report both, and report `mounted - unmounted` as the panel-attributed delta. During the mounted run, the panel must keep geometry fields on `selectionBounds` (or the single shape) and keep every other panel field consistent with the store on each frame, same honesty rule as drag-fanout. Frames come from `requestAnimationFrame` timestamps via Playwright CDP, same method as round two. The command is `bin/scorecard properties-frames --app=react|hotwire --shapes=1|50|500 --cpu=1|4 --runs=20 --panel=mounted|unmounted`. This row is not measured.

**Lines of panel state/update logic.** The counting rule is fixed before anyone counts. Count non-blank, non-comment source lines in the compared panel code whose job is subscribing to the store, deriving mixed/enable/visibility display state, holding field drafts, or writing store actions from control events. Do not count the shared store module, the shared canvas renderer, Rails seed/boot, CSS, tests, or route wiring. Do not count markup that only places `data-testid` hooks without conditional logic. Write the rule into the scorecard raw output before the first count. List every counted file. List any borderline file with the include or exclude decision. The command is `bin/scorecard properties-state-lines --app=react|hotwire`. This row is not measured.

**Edge-case coverage.** Pass or fail for each scenario in Verification, both apps, same suite. The command is `bin/scorecard properties-suite --app=react|hotwire`. This row is not measured.

## 6. PR plan

Land these PRs in this order. Each PR is one concern, and each is small enough to review in one sitting.

1. `docs/plan-properties.md`. This PR.
2. Shared plumbing: store module, shared SVG canvas, seed documents, page routes that hydrate and mount the canvas host, and `getPropertiesStateForTest` / `setPropertiesSelectionForTest`. No compared panel UI yet.
3. Playwright contract suite under `e2e/properties/`. It fails until the panels exist. Round one and round two suites stay untouched.
4. React. Panel shell, geometry fields, mixed values, empty-selection disable. Suite slice: `core`.
5. The Hotwire twin of PR 4. Suite slice: `core`.
6. React. Appearance fields, live geometry updates during drag/resize, field draft / Enter / Escape. Suite slice: `live`.
7. The Hotwire twin of PR 6. Suite slice: `live`.
8. React. Align, distribute, constraints enable rules, text section visibility and text controls. Suite slice: `sections`.
9. The Hotwire twin of PR 8. Suite slice: `sections`.
10. Benchmark harness for the commands in the rubric, including panel-unmounted frame baseline.
11. Results and scorecard.
12. Write-up.

Panel suite unlock (PR 3): `PROPERTIES_PANEL_SLICES` in `e2e/properties/helpers/expected.ts` is `{ react: [], hotwire: [] }` holding `'core' | 'live' | 'sections'`. Each panel PR appends only its own project's slice. Scenarios call `requireSlices` with every slice they need; `test.fail` stays until all listed slices are present for that project. Scenario 1 needs no panel slice.

| Scenario | Required slices |
| --- | --- |
| 2. Click / Mixed fill / clear disable | `core`, `live` |
| 3. Marquee; panel matches selection | `core`, `live`, `sections` |
| 4. Multi-select bounds; prop-x; reload | `core`, `live` |
| 5. Corner-radius rectangles only | `core` |
| 6. Text section visibility | `core`, `sections` |
| 7. Align / distribute | `core`, `sections` |
| 8. Constraints | `core`, `sections` |
| 9. Drag live prop-x/y | `core`, `live`, `sections` |
| 10. Resize live width/height | `core`, `live` |
| 11. Escape / Enter / focus canvas | `core`, `live` |
| 12. Select-all settles | `core`, `live`, `sections` |
| 13. Empty selection no-ops | `core`, `sections` |
| 14. Stress drag 50 | `core`, `live`, `sections` |

Later PRs follow these rules.

- Each React slice and its Hotwire twin are separate PRs, built by separate agents. Those agents never read each other's code. Each agent gets this contract and the suite, and gets nothing from the other side.
- Each agent writes idiomatic code for its own stack. No straw men. The two panel implementations share no panel component code. The shared store, shared canvas, seed, and black-box suite are measurement infrastructure.
- Follow the poteto-mode bar. Simple code, no slop comments, and verified work. Run interrogate or blast-radius on a non-trivial diff before calling a PR ready.
- Naofumi reviews and merges. Agents do not merge, do not force-push, and do not touch `main`.
- No feature work goes beyond this clone. Do not widen scope without asking.
- Phase 2 for this round is PRs 2 through 12. Naofumi approved building on 2027-01-01: after this plan merges, proceed with those PRs.
- Round one and round two apps, suites, and scorecard commands stay green. Properties work must not change their behaviour.

## 7. Contract decisions (suite)

Resolved for the Playwright contract suite (Figma-style reading). One line each.

1. `fontWeight` is a `<select>` with options `400` and `700` (not a free numeric field).
2. Constraint mixed state requires both the native checkbox `indeterminate` property and `data-mixed="true"`.
3. Type-gated "visible" / "hides" means Playwright visibility (`toBeVisible` / `toBeHidden`), whether via conditional render or CSS/`hidden`.
4. After Enter or Escape on a field, focus returns to `[data-testid=properties-canvas]` (the shared canvas host).
5. Seed fixture checks may use `getPropertiesStateForTest` and shape SVG attributes; they do not require panel inputs to prove seed geometry/styles.
6. Non-geometry `Mixed` is the literal string `Mixed` in the control's displayed value.
7. Align / distribute / constraint enablement is asserted via the `disabled` attribute (present = disabled).
8. Empty-selection no-ops may use force-click on disabled align/distribute controls and Enter on a geometry field; the store must stay unchanged and the page must not throw.
