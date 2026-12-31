# Phase 1 plan (canvas round)

This file is the round two contract for a Figma-style canvas built twice, in React and in Hotwire, on one Rails backend. Round one is the Linear-style board in [`docs/plan.md`](plan.md). This round lives in the same repo under a separate namespace. It must not change round one's board behaviour or its suite.

## 1. Scope

Round one tested optimistic server writes on a board. A canvas tests high-frequency pointer interaction that cannot wait on a server round trip, and several derived views of the same document. Keep it fair. No straw men.

Round two includes the following.

- A document holds shapes. Shapes are rectangles, ellipses, and single-line text. They render as SVG elements so Playwright can address each shape by `data-testid`. A bitmap `<canvas>` element is out. It would hide the shapes from the suite.
- The user can pan and zoom the viewport.
- The user can click-select, shift-click toggle, and marquee (rubber-band) select.
- The user can drag to move the selection, resize with handles, and nudge with the arrow keys. Shift with an arrow uses a bigger step.
- A layers panel and a properties panel stay in sync with the canvas and the selection.
- The user can change z-order (bring forward / send backward), duplicate, and delete.
- Undo and redo cover every document-changing action. One completed gesture is one undo step. A whole drag is one step. A whole resize is one step. One nudge keypress is one step. One duplicate, one delete, one z-order change, and one property edit are each one step. Pan and zoom are not undo steps.
- Persistence saves on pointer-up, batched as one request per completed gesture. Saves are optimistic and roll back on server error. Client requests stay ordered. The pending-queue rules from round one apply where they fit. Section 2 spells out rollback and its interaction with undo.

Round two leaves out the following.

- Pen and freehand paths.
- Rich text.
- Components and instances.
- Grouping.
- Export.
- Authentication.
- Live multiplayer and realtime updates.
- Mobile and touch.
- Creating or renaming documents in the UI. The suite loads a seeded document by id.

Visual design is not part of the contract. Round one's board stays as it is. Do not reopen board behaviour in this round.

Both apps sit on the same Rails backend and the same seed data. Only the UI layer differs. One Playwright suite runs unchanged against both apps. Passing that suite is the definition of done for this contract. Section 7 names the other tests each layer still needs.

## 2. Component contract

Both apps must match this black box. The two implementations share no UI code and no component code.

The shape is one Rails app. Round one's board stays at `/hotwire` and `/react`. The canvas lives next to it, not inside it.

| Surface | Path |
| --- | --- |
| React canvas page | `/react/canvas/:document_id` |
| Hotwire canvas page | `/hotwire/canvas/:document_id` |
| React JSON API | `/api/canvas/...` |
| Hotwire canvas controllers | `Hotwire::Canvas::*` |
| React canvas frontend | `frontend/canvas/` |
| Hotwire canvas Stimulus | `app/javascript/controllers/canvas/` |
| Hotwire canvas views | `app/views/hotwire/canvas/` |
| Canvas Playwright suite | `e2e/canvas/` |
| Canvas Rails tests | `test/models/canvas/`, `test/integration/canvas/` |
| Canvas models | `Canvas::Document`, `Canvas::Shape` |
| Canvas tables | `canvas_documents`, `canvas_shapes` |

React talks JSON to the canvas models and the same seed. Hotwire talks HTML, Turbo, and Stimulus. A shared JSON API that Hotwire would also consume was considered and rejected for the same reason as round one. That API would turn Hotwire into a fake SPA. A fake SPA would be a straw man.

The backend owns the persisted document. Each UI owns its own client state: selection, camera, in-progress gesture, pending saves, undo history, and derived panel views.

### data-testid values and attributes

- `canvas-root`
- `canvas-viewport`, the pan/zoom surface
- `canvas-scene`, the SVG that holds shapes in document coordinates
- `shape`, with `data-shape-id`, `data-shape-type` (`rectangle` \| `ellipse` \| `text`), `data-selected` (`"true"` \| `"false"`)
- `selection-box`, visible while a marquee drag is in progress
- `resize-handle`, with `data-handle` one of `nw` `n` `ne` `e` `se` `s` `sw` `w`
- `layers-panel`, `layer-row` with `data-shape-id`, `data-selected`
- `properties-panel`
- `prop-x`, `prop-y`, `prop-width`, `prop-height`, `prop-text` (text shapes only)
- `tool-select`, `tool-rectangle`, `tool-ellipse`, `tool-text`
- `btn-bring-forward`, `btn-send-backward`, `btn-duplicate`, `btn-delete`
- `btn-undo`, `btn-redo`
- `error-banner`, visible only while a failed save is being shown

### Coordinate system

Document coordinates are the persisted shape geometry. Screen coordinates are what the pointer reports. The camera is `{ x, y, zoom }`. `zoom` is a positive scale factor. Screen point to document point:

`doc = (screen - camera_offset) / zoom`

Shape `x`, `y`, `width`, and `height` are document coordinates. Text shapes store `x`, `y`, and `text`. Their rendered bounds come from the text metrics the implementation chooses. Observable hit-testing and selection still follow the contract below. Do not specify the text metrics algorithm. Observable selection and bounds updates are the contract.

### Keyboard map

Keyboard input is active when focus is on the canvas surface, not inside a panel text field.

- Arrow keys nudge the selection by 1 document unit. Shift+Arrow nudges by 10.
- Delete and Backspace delete the selection.
- ControlOrMeta+D duplicates the selection.
- ControlOrMeta+Z undoes. ControlOrMeta+Shift+Z redoes. ControlOrMeta+Y also redoes.
- ControlOrMeta+] brings the selection forward one step in z-order. ControlOrMeta+[ sends it backward one step.
- Escape clears the selection when no gesture is in progress, and dismisses `error-banner` when it is showing. Escape during a gesture cancels that gesture and restores the pre-gesture document state for that gesture only.
- When focus is inside `prop-text` or another properties field, those keys type into the field. Enter commits the property edit. Escape cancels the in-progress edit and returns focus to the canvas.

### Selection rules

- Click on empty space clears the selection.
- Click on a shape selects only that shape.
- Shift+click on a shape toggles that shape in the selection.
- Marquee select: pointer-down on empty space, drag, pointer-up. Every shape whose bounds intersect the marquee rectangle joins the selection. A plain marquee replaces the selection. Shift+marquee unions with the current selection.
- Click a `layer-row` selects that shape. Shift+click on a `layer-row` toggles it.
- An empty selection is valid. Move, resize, nudge, duplicate, delete, and z-order are no-ops on an empty selection. They must not error.

### Tools and creation

- `tool-select` is the default.
- `tool-rectangle` and `tool-ellipse`: pointer-down, drag, pointer-up creates one shape. The created shape is the selection. That creation is one undo step and one save.
- `tool-text`: click creates a text shape at that document point with the seed string `Text`, selects it, and focuses `prop-text` for edit. That creation is one undo step and one save. Committing the text edit is a second undo step and a second save when the text changed.

### Drag, resize, and nudge

- Dragging a selected shape moves every selected shape by the same document delta. The drag library is each side's choice. Playwright must be able to perform the drag.
- Resize handles appear when the selection is exactly one shape. Dragging a handle updates that shape's bounds. Ellipse and rectangle share the eight handles. A text shape exposes handles that change its position box only. Text content does not wrap this round.
- Arrow nudge moves every selected shape. One keypress is one undo step and one save.
- During move or resize, the UI updates on every pointer move. No server round trip runs until pointer-up.

### Pan and zoom

- Middle-button drag, or space+drag, pans.
- Wheel zooms toward the cursor. The exact wheel-to-zoom factor is each side's choice as long as zoom stays within `0.1` and `4.0`. Both apps expose `window.setCanvasZoomForTest(level)`, which sets the camera zoom to an exact level for assertions. The Playwright suite calls that hook instead of synthesizing wheel events.
- Pan and zoom do not write to the server and do not enter the undo stack.

### Z-order, duplicate, delete

- Bring forward swaps the selection with the next higher z-index neighbour when that neighbour exists. Send backward mirrors it. Multi-selection bring/send moves the selected set as a block without reordering inside the set.
- Duplicate offsets the copies by `10, 10` document units, places them above the originals in z-order, and selects the copies.
- Delete removes the selection.

### Layers and properties

- The layers panel lists every shape, topmost z-index first. Selected rows show `data-selected="true"`. The list updates when the document or selection changes.
- The properties panel shows the common fields for the selection. One selected shape shows its fields editable. Multiple selected shapes show blank fields for values that differ. Editing a property applies to every selected shape that has that property. That edit is one undo step and one save on commit.

### Undo and redo

- The undo stack records document-changing actions only. Camera changes are out.
- Undo restores the document and the selection that belonged to that step's undo entry. Redo mirrors it.
- A new document-changing action after undoing drops the redo branch.
- Maximum undo depth is 50 steps. Older steps fall off the bottom.

### Save, rollback, and undo

- On pointer-up of a completed move, resize, or create-drag, the client sends one batched shape-update request for that gesture. Keyboard nudge, duplicate, delete, z-order, and committed property edits each send one request when they happen.
- Updates are optimistic. The UI already shows the post-gesture document before the response.
- One client's requests may be in flight concurrently. Responses are committed in request order. If a request fails, the UI restores the last successful server document, drops any later optimistic saves that had not yet succeeded, and rebuilds the undo stack so it matches that restored document. In-progress camera state stays. `error-banner` shows until Escape, or until the next successful save.
- Undo after a successful save undoes the local document and enqueues the inverse as a normal save. Undo after a rollback that cleared later steps cannot revive those dropped steps. They are gone, same as round one's dropped optimistic moves.

### Force-error hook

The test-only request header `X-Force-Error: save` makes the next canvas save fail. The suite uses this header. Production ignores it. Honor it only when `RAILS_ENV=test`, or in the equivalent test environment. Reuse the round one concern pattern. Do not change the board's `X-Force-Error: move` behaviour.

### Backend and seed

Do not specify the position storage algorithm beyond z-index ordering. Do not specify the JSON or HTML payload shape. Those belong to the shared-backend PR. Observable geometry, z-order, and selection are the contract.

One batched shape-update endpoint serves both apps' save path at the controller layer each app already uses (JSON under `/api/canvas`, HTML under `/hotwire/canvas`). New tables are `canvas_documents` and `canvas_shapes`. Round one's `boards`, `columns`, and `cards` tables stay untouched.

Load the seed with `bin/rails db:seed` in development and in test. Seed by stable names and fixed ids so the records stay stable.

The seed is this list.

1. Document `Canvas small`, id stable in seeds, **200** shapes. Rectangles, ellipses, and text mixed. Fixed positions and z-order. Titles/text content unique enough for the suite to find fixtures by `data-shape-id` or by text.
2. Document `Canvas stress`, id stable in seeds, **2,000** shapes. Same mix. Used for frame-timing and latency stress. The contract suite uses `Canvas small` unless a scenario names the stress document.

## 3. Verification

One Playwright project has two base URL patterns, `/react/canvas/:id` and `/hotwire/canvas/:id`, and one canvas spec tree under `e2e/canvas/`. Done for the contract means every scenario passes on both apps. Round one's `e2e/board.spec.ts` stays green and unchanged by this work.

1. The small seed renders 200 shapes. A known rectangle, ellipse, and text shape are present with seed geometry.
2. Pan then zoom. Shape document coordinates do not change. Reload keeps pan/zoom reset to the default camera and keeps shape geometry.
3. Click select one shape. Shift-click adds a second. Click empty space clears selection. Layers and properties match.
4. Marquee select catches intersecting shapes. Shift+marquee unions. Empty marquee leaves selection unchanged when it intersects nothing.
5. Drag a selection of one shape. Reload. Geometry persisted. Drag a selection of many shapes. Relative offsets stay. Reload. Persisted.
6. Resize a single selected rectangle by a handle. Reload. Bounds persisted. Resize is impossible (no handles) when multiple shapes are selected.
7. Arrow nudge and Shift+Arrow nudge move the selection. Reload. Persisted.
8. Layers panel click selects. Properties edit of `prop-x` commits on Enter and persists. Focus inside `prop-text` does not fire canvas delete hotkeys.
9. Bring forward and send backward change z-order and layer order. Duplicate offsets by `10,10` and selects copies. Delete removes the selection.
10. Undo reverses a move. Redo restores it. A whole drag undoes as one step. Undo after three nudges walks back one nudge at a time.
11. Send the header `X-Force-Error: save`, then complete a move. The shape returns to where it was. `error-banner` shows. Escape dismisses the banner. The next save without the header works.
12. Issue three saves before any response returns. If all three succeed, all three persist in order. If the second save is forced to fail, the document ends at the first save's result, the third save is gone, the undo stack matches the restored document, and the banner shows.
13. Undo after the rollback in scenario 12 cannot revive the dropped third save.
14. Rapid repeated drags on the stress document complete without dropping pointer events. The final geometry matches the last completed gesture after reload.
15. Empty selection: delete, duplicate, nudge, and z-order are no-ops and do not show `error-banner`.
16. Create a rectangle with the rectangle tool. Create a text shape with the text tool. Both persist after reload and undo as their own steps.

## 4. Rubric

Every number carries the command, the commit sha, and the machine that produced it. If a value was not measured, write "not measured". Never guess, round up, or estimate. If React wins a row, the scorecard says so plainly.

These commands are named now. The harness PR will implement them. Until that PR exists, every row is "not measured".

Bundle size comes from a production build. React counts the gzipped JS and CSS shipped to the `/react/canvas/:id` page, as one total. Hotwire counts the gzipped JS and CSS shipped to the `/hotwire/canvas/:id` page, as one total. For each named interaction, Hotwire also reports the gzipped HTML that interaction pulls over the wire, as its own number. The named interactions are drag-move one shape, drag-move fifty selected shapes, resize one shape, undo one step, and commit a property edit. The command is `bin/scorecard canvas-bundle --app=react|hotwire`. This row is not measured.

Frame timing during drag is new this round. Measure median and p95 frame time while dragging 1, 50, and 500 selected shapes on the stress document. Run at CPU throttle `1` and `4`, same machine, at least 20 runs each. Frames are measured from `requestAnimationFrame` timestamps collected by the test harness through Playwright CDP (`Performance` / animation-frame callbacks hooked in page script). The harness records the delta between consecutive frames for the duration of the drag. The command is `bin/scorecard canvas-frames --app=react|hotwire --shapes=1|50|500 --cpu=1|4 --runs=20`. This row is not measured.

Pointer-up to saved latency is median and p95 from pointer-up of a completed move to the first animation frame on which the client has applied the successful save response, at least 20 runs, at CPU throttle `1` (same as the 1x frame-timing row), same machine. The command is `bin/scorecard canvas-latency --app=react|hotwire --runs=20`. This row is not measured.

Named-interaction latency in the round one style carries over for drag-move one shape (optimistic paint), undo one step (optimistic paint), and commit a property edit. Report median and p95, at least 20 runs, same machine, same throttle. The command is `bin/scorecard canvas-latency --app=react|hotwire --runs=20` (same binary; it prints every named interval). This row is not measured.

Lines of state logic follow a counting rule, and the rule is fixed before anyone counts. Count non-blank, non-comment source lines whose job is holding, deriving, or syncing canvas state. On the client, count selection, camera, gesture state (in-progress move, resize, marquee, create), pending optimistic saves, rollback, undo/redo history, and derived panel state that is not plain render markup. On the server, count code that computes and persists shape geometry and z-order, and code that builds the document payload the UI uses. Do not count render markup, CSS, tests, seeds, or route wiring. Extend round one's rule file for canvas paths. Any rule change must be written before counting. Report the rule next to the number. List every counted file. List any borderline file with the include or exclude decision. The command is `bin/scorecard canvas-state-lines --app=react|hotwire`. This row is not measured.

Edge-case coverage is pass or fail for each scenario in Verification, for both apps, from the same suite. The command is `bin/scorecard canvas-suite --app=react|hotwire`. This row is not measured.

## 5. PR plan

Land these PRs in this order. Each PR is one concern, and each is small enough to review in one sitting.

1. `docs/plan-canvas.md`. This PR.
2. The Playwright contract suite under `e2e/canvas/`. It fails until the UIs exist. Round one's board suite stays untouched.
3. The shared canvas backend. Models, migrations, seed documents, the batched shape-update endpoint, and `X-Force-Error: save` in test. No board tables or board routes change.
4. React. SVG render, camera pan/zoom, and seed document load.
5. The Hotwire twin of PR 4.
6. React. Click, shift-click, and marquee selection.
7. The Hotwire twin of PR 6.
8. React. Move, resize, and arrow nudge, with optimistic local updates.
9. The Hotwire twin of PR 8.
10. React. Layers panel, properties panel, z-order, duplicate, and delete.
11. The Hotwire twin of PR 10.
12. React. Undo/redo, batched save on gesture end, rollback, and force-error.
13. The Hotwire twin of PR 12.
14. The frame-timing and latency harness for the commands in the rubric.
15. The results and the scorecard.

Later PRs follow these rules.

- Each React slice and its Hotwire twin are separate PRs, built by separate agents. Those agents never read each other's code. Each agent gets this contract and the suite, and gets nothing from the other side.
- Each agent writes idiomatic code for its own stack. No straw men. The two implementations share no component code. The shared backend and the black-box test suite are measurement infrastructure, not a shared UI implementation.
- Follow the poteto-mode bar. Simple code, no slop comments, and verified work. Run interrogate or blast-radius on a non-trivial diff before calling a PR ready.
- Naofumi reviews and merges. Agents do not merge, do not force-push, and do not touch `main`.
- No feature work goes beyond this clone. Do not widen scope without asking.
- Phase 2 for this round is PRs 2 through 15. It does not start until Naofumi says go.
- Round one's board apps, suite, and scorecard commands stay green. Canvas work must not change their behaviour.

## 6. How to read a number

A number is valid only with the command that produced it, the commit sha, and the machine. If any of those is missing, write "not measured". Do not guess, round up, or estimate. If React wins a row, say so plainly.

## 7. Testing

Passing the Playwright canvas suite is the definition of done for this contract. The other layers still need their own tests. Round one's board Playwright suite remains a separate definition of done for the board contract.

Playwright judges UI behavior only.

Backend logic gets Rails model tests and Rails integration tests. Canvas document/shape persistence and the batched update path are backend logic.

Each UI slice uses that stack's usual unit tests. React uses vitest under `frontend/canvas/`. Hotwire uses Rails system tests or Rails controller tests under the canvas namespace.

## 8. Decisions taken during the build

These were resolved by what both apps actually shipped, and approved by Naofumi on 2027-01-01.

1. **Shape creation in scope.** Resolved: Rectangle, ellipse, and text tools stayed in both apps (`frontend/canvas/Toolbar.tsx`, `app/views/hotwire/canvas/documents/show.html.erb`; suite scenario 16 in `e2e/canvas/canvas.spec.ts`).
2. **Text bounds.** Resolved: Text metrics stay implementation-defined. The apps differ: React approximates hit bounds at 16px / 8.8px per character (`frontend/canvas/selection.ts`, `frontend/canvas/canvas.css`); Hotwire uses SVG `getBBox()` with 14px system-ui (`app/javascript/controllers/canvas/geometry.js`, `app/assets/stylesheets/hotwire_canvas.css`).
3. **Marquee rule.** Resolved: Both use intersection, not containment (`frontend/canvas/selection.ts` `rectsIntersect` / `shapesIntersectingMarquee`; `app/javascript/controllers/canvas/selection_controller.js` `shapesIntersectingMarquee`). An empty marquee keeps the current selection (`frontend/canvas/selection.ts` `applyMarqueeSelection`; Hotwire `commitMarquee` in `selection_controller.js`; suite scenario 4 in `e2e/canvas/canvas.spec.ts`).
4. **Multi-select resize.** Resolved: Both show resize handles only when exactly one shape is selected (`frontend/canvas/CanvasViewport.tsx`; `app/javascript/controllers/canvas/selection_controller.js`; suite scenario 6 in `e2e/canvas/canvas.spec.ts`).
5. **Undo after successful save.** Resolved: Both enqueue the inverse as a normal save (`frontend/canvas/saveState.ts` `undoChange`; `app/javascript/controllers/canvas/document_session.js` `undo`). Undo history is session-local (suite scenario 16 undoes before reload in `e2e/canvas/canvas.spec.ts`).
6. **Camera persistence.** Resolved: Camera resets on reload and stays off the undo stack (suite scenario 2 in `e2e/canvas/canvas.spec.ts`; `frontend/canvas/camera.ts` `DEFAULT_CAMERA`; `app/javascript/controllers/canvas/camera_controller.js`).
7. **Wheel zoom modifier.** Resolved: Plain wheel zooms toward the cursor; no ControlOrMeta modifier (`frontend/canvas/CanvasViewport.tsx` wheel listener; `app/javascript/controllers/canvas/camera_controller.js` `wheel`).
8. **Stress-document scenario count.** Resolved: Scenario 14 stays in the contract suite and loads the stress document (`e2e/canvas/canvas.spec.ts`).
9. **Scorecard binary naming.** Resolved: Canvas commands use the `canvas-` prefix (`lib/scorecard/cli.rb`).
10. **Default document URL.** Resolved: Bare `/react/canvas` and `/hotwire/canvas` are out of scope; routes require `:document_id` (`config/routes.rb`).
