# Tests

Passing the Playwright suite is the definition of done for the contract in `docs/plan.md`. The other layers still need their own tests.

Playwright judges UI behavior only.

Backend logic gets Rails model tests and Rails integration tests. `Board::MoveCards` and the controllers are backend logic.

Each UI slice uses that stack's usual unit tests. React uses vitest. Hotwire uses Rails system tests or Rails controller tests.

Mark a Playwright scenario expected to fail while its slice is unbuilt. Remove that mark in the pull request that builds the slice.
