# react_hotwire_board_shootout

This repo compares a Linear-style board implemented twice (React, and Hotwire on Rails with Turbo and Stimulus) on one Rails backend. One Playwright suite judges both. See `docs/plan.md`.

## Rails backend

```bash
export PATH="$HOME/.local/share/gem/ruby/3.2.0/bin:$PATH"
bundle install
npm install
bin/rails db:prepare db:seed
bin/rails server -b 127.0.0.1 -p 3000
```

Playwright must boot Rails with `RAILS_ENV=test` so `/test/board/*` routes and the `X-Force-Error: move` header work:

```bash
RAILS_ENV=test bin/rails db:prepare db:seed
RAILS_ENV=test bin/vite build
RAILS_ENV=test bin/rails server -b 127.0.0.1 -p 3000
```

## React client

Source lives in `frontend/react/`. Vite Ruby builds it and Rails serves `/react` on the same origin.

```bash
# one-shot production-style build (also runs during assets:precompile)
bin/vite build

# or start both Vite and Rails (development)
bin/dev
```

Open `http://127.0.0.1:3000/react`.

## Playwright contract suite

```bash
npm install
npx playwright install chromium
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e:react
```

Projects `react` and `hotwire` share `e2e/board.spec.ts`. The Hotwire UI is not in this PR; React targets scenarios 1 and 7.
