# react_hotwire_board_shootout

This repo compares a Linear-style board implemented twice (React, and Hotwire on Rails with Turbo and Stimulus) on one Rails backend. One Playwright suite judges both. See `docs/plan.md`.

## Rails backend

Use Ruby 3.3.14 from `.ruby-version`.

```bash
bundle install
bin/rails db:prepare db:seed
bin/rails server -b 127.0.0.1 -p 3000
```

Playwright must boot Rails with `RAILS_ENV=test` so `/test/board/*` routes and the `X-Force-Error: move` header work:

```bash
RAILS_ENV=test bin/rails db:prepare db:seed
RAILS_ENV=test bin/rails server -b 127.0.0.1 -p 3000
```

## Playwright contract suite

```bash
npm install
npx playwright install chromium
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
```

Projects `react` and `hotwire` share `e2e/board.spec.ts`. The canvas contract suite lives under `e2e/canvas/` and hits `/react/canvas/:id` and `/hotwire/canvas/:id` the same way. Scenarios for slices that are not built yet are marked expected to fail.
