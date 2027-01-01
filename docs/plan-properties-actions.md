# Properties actions variant plan

Third measured surface for the properties round. Same shared store, shared canvas, seeds, suite, harness, and black-box contract as [`docs/plan-properties.md`](plan-properties.md). The only variable under test is Stimulus event wiring style.

## Goal

Compare the existing Hotwire properties panel (hand-wired DOM listeners in `connect` / `disconnect`, no `data-action`) with a Hotwire twin that wires the same DOM events through Stimulus `data-action` attributes. Numbers for that twin are not measured until its panel PR lands.

## Names and paths

| Role | Name / path |
| --- | --- |
| URL | `/hotwire_actions/properties/:document_id` |
| Scorecard / Playwright app | `hotwire-actions` (`--app=hotwire-actions`, project `hotwire-actions`) |
| Rails modules | `Hotwire::Actions::Properties` |
| Controllers | `app/controllers/hotwire/actions/properties/` |
| Views | `app/views/hotwire/actions/properties/` |
| Layout | `app/views/layouts/hotwire/actions/properties.html.erb` |
| Stimulus panel tree | `app/javascript/controllers/properties_actions/` |
| Importmap entry | `properties_actions` (`app/javascript/properties_actions.js`) |
| Helper (when the panel needs one) | `app/helpers/hotwire/actions/properties_helper.rb` |

## What stays identical

- Shared store and shared SVG renderer under `frontend/shared/properties/`
- Seed documents and page hydrate JSON
- Playwright scenarios under `e2e/properties/` (no scenario edits for this variant)
- Scorecard interval definitions and harness behaviour
- Contract, `data-testid` values, and enable / visibility / mixed rules from `docs/plan-properties.md`

## Variable under test

Event wiring style only:

- Existing Hotwire (`/hotwire/properties/:id`): controllers attach focus / blur / keydown / change / click listeners in `connect` and remove them in `disconnect`.
- Actions variant (`/hotwire_actions/properties/:id`): the same control events are declared with Stimulus `data-action` attributes.

Store subscriptions still carry state flow. Do not use `data-action` as a state bus.

## What the variant panel may read

- The existing Hotwire panel under `app/javascript/controllers/properties/`, `app/views/hotwire/properties/`, and `app/helpers/hotwire/properties_helper.rb`
- Shared plumbing and this plan / the round-three contract

Never read `frontend/properties/**` (React panel code).

## Rubric commands

Same properties commands as round three, with `--app=hotwire-actions`:

```text
bin/scorecard properties-bundle --app=hotwire-actions
bin/scorecard properties-latency --app=hotwire-actions --interval=... ...
bin/scorecard properties-frames --app=hotwire-actions ...
bin/scorecard properties-state-lines --app=hotwire-actions
bin/scorecard properties-suite --app=hotwire-actions
```

`properties-state-lines` uses the same counting rule as the Hotwire app, scanned over the `properties_actions` / `hotwire/actions/properties` trees (and the actions helper when present). React and Hotwire counts must not change.

## Playwright and CI

- Project `hotwire-actions` runs the unchanged `e2e/properties/` suite against `/hotwire_actions/properties/:id`.
- `PROPERTIES_PANEL_SLICES["hotwire-actions"]` starts empty so scenarios that need panel slices stay `test.fail` until the variant panel PR unlocks them.
- CI must stay green while the panel is unbuilt: `.github/workflows/ci.yml` runs `npx playwright test --project=react --project=hotwire` only. Do not add `--project=hotwire-actions` until the variant panel passes the suite.
- Local: `npx playwright test e2e/properties --project=hotwire-actions` (or `npm run test:e2e:properties:hotwire-actions`).

## Plumbing PR vs panel PR

This plan's plumbing PR adds the route, placeholder panel root (`data-testid="properties-panel"`), Playwright project, and scorecard `--app=hotwire-actions` wiring. It does not implement the variant panel. A later PR builds the panel under `app/javascript/controllers/properties_actions/` and unlocks slices.
