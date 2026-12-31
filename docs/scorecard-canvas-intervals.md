# Canvas scorecard intervals

How the canvas harness detects each interval. Both apps are black boxes: the harness drives the browser, reads `data-testid` values, calls `window.setCanvasZoomForTest`, and watches network and animation frames. It does not add hooks to either UI.

## Pointer-up to saved

Command: `bin/scorecard canvas-latency --app=react|hotwire --runs=N`

- **Prepare (before arm):** select shape 1 (same as drag-move; setup clicks must not mark start).
- **Start:** `pointerup` or `mouseup` that ends a completed drag-move of one selected shape (same event capture as round one's drag interval).
- **End:** the first `requestAnimationFrame` after a successful canvas save response is fully available to the page.
- **Save recognition (identical for both apps):** a `fetch` to a URL matching `/api/canvas/documents/:id/shapes` or `/hotwire/canvas/:id/shapes` that returns an OK status. The harness waits for `response.clone().text()` (empty for Hotwire's bodyless `head` response; JSON for React), then stamps on the next animation frame. No app-specific DOM check is used for this end, so React's JSON body and Hotwire's header-only body are treated the same.

## Drag-move one shape (optimistic paint)

- **Prepare (before arm):** select shape 1. Selection clicks must not arm the start listener; otherwise the select `pointerup` starts the clock and the sample includes the whole drag (~200+ ms of Playwright `mouse.move` steps).
- **Start:** `pointerup` / `mouseup` that ends the completed drag-move (after arm).
- **End:** first animation frame where `prop-x` for the single selection equals the expected post-drag document X. During the drag both apps update SVG geometry live but leave `prop-x` at the pre-drag value until local commit; so this end marks optimistic commit paint, not in-drag preview. The harness stamps only from its page `requestAnimationFrame` loop (not from MutationObserver callbacks), so React re-renders and Hotwire `input.value` writes share the same clock.

## Undo one step (optimistic paint)

- **Prepare (before arm):** select shape 1, drag it, wait until `prop-x` leaves `100`.
- **Start:** `click` on `btn-undo`.
- **End:** first animation frame where `prop-x` shows the pre-move geometry again (same rAF-only stamp as drag-move).

## Commit a property edit

- **Prepare (before arm):** select shape 1.
- **Start:** `keydown` of Enter while `prop-x` is focused after the harness typed a new value.
- **End:** first animation frame where the selected shape's SVG geometry attributes reflect that new X (rectangle/text `x`, or ellipse derived from `cx`/`rx`). The input already holds the typed value before Enter, so the end watches the scene, not the input. Same rAF-only stamp as the other optimistic ends.

## Frame timing during drag

Command: `bin/scorecard canvas-frames --app=react|hotwire --shapes=1|50|500 --cpu=1|4 --runs=N`

While a drag of N selected shapes runs on the stress document (`id=2`), page script records `requestAnimationFrame` timestamps. The harness reports median, p95, and max of the consecutive-frame deltas pooled across all runs at that shapes/cpu setting, plus a count of deltas strictly above 20 ms (labeled slow frames — a proxy for frames that missed a 60 Hz budget). CPU throttle uses CDP `Emulation.setCPUThrottlingRate`. Chromium is launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync` so rAF deltas are not pinned to a ~16.7 ms display refresh when the main thread is faster than that.

## Hotwire HTML over the wire

Command: `bin/scorecard canvas-bundle --app=hotwire`

For each named interaction, the harness sums zlib-gzipped bodies of HTTP responses with `text/html` or `turbo-stream` content types (and OK canvas shape-save responses with an empty body). Hotwire's save path is intentionally bodyless; a successful save still counts as one response whose gzip size is that of the empty body.
