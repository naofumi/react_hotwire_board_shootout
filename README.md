# react_hotwire_board_shootout

This repo compares a Linear-style board implemented twice (React, and Hotwire on Rails with Turbo and Stimulus) on one Rails backend. One Playwright suite judges both. See `docs/plan.md`.

## Playwright contract suite

```bash
npm install
npx playwright install chromium
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
```

Projects `react` and `hotwire` share `e2e/board.spec.ts`. The suite fails until the shared backend and both UIs exist.
