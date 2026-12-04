# Phase 1 plan

This file is the round one contract for a Linear-style board built twice, in React and in Hotwire, on one Rails backend.

## 1. Scope

Round one includes the following.

- Columns are ordered.
- Each card has a title. Cards are ordered inside a column.
- The user can drag a card to reorder it within a column, and can drag it to another column.
- A move is optimistic, and it rolls back when the server returns an error.
- The user can select more than one card and move that selection in bulk.
- The keyboard handles focus, selection, and move.
- The user can open a card's detail. The title is not editable this round.

Round one leaves out the following.

- Authentication.
- Live multiplayer and realtime updates.
- Mobile.
- Search, filters, labels, assignees, comments, and due dates.

Creating or renaming columns is out. Visual design is not part of the contract. A Figma-style canvas and a Notion-style block editor are later rounds, not this one.

Both apps sit on the same Rails backend and the same seed data. Only the UI layer differs. One Playwright suite runs unchanged against both apps. Passing that suite is the definition of done for this contract. Section 7 names the other tests each layer still needs.

## 2. Component contract

Both apps must match this black box. The two implementations share no UI code and no component code.

The shape is one Rails app. Hotwire is HTML, Turbo, and Stimulus at `/hotwire`. React is its own client at `/react`. React talks JSON to the same models and the same seed. A shared JSON API that Hotwire would also consume was considered and rejected. That API would turn Hotwire into a fake SPA. A fake SPA would be a straw man.

The backend owns persisted order. Each UI owns only its own client state.

`/hotwire` and `/react` render the board. `/hotwire/cards/:id` and `/react/cards/:id` render that same board with that card's detail open.

The board uses these `data-testid` values and attributes.

- `board`
- `column`, with `data-column-id`
- `card`, with `data-card-id`. `data-selected` is `"true"` or `"false"`. `data-focused` is `"true"` or `"false"`.
- `card-detail`, `card-detail-title`, and `card-detail-close`
- `error-banner`, visible only while a failed mutation is being shown

Keyboard input is always active on the board. Nothing is editable this round.

- ArrowUp moves focus to the previous card in the column. ArrowDown moves focus to the next card. At either end, focus stays.
- ArrowLeft and ArrowRight move focus to the same index in the adjacent column. If that column is empty, focus moves to the column itself.
- `x` toggles selection on the focused card.
- Enter opens the detail of the focused card.
- Escape closes the detail if it is open, and focus returns to that card. If the detail is closed, Escape clears the selection. `card-detail-close` also closes the detail and returns focus to that card.
- ControlOrMeta+Arrow moves the focused card. If any cards are selected, it moves every selected card. Up and down reorder inside the column. Left and right move to the adjacent column at the same index. If that column is shorter, the moved cards append to it. An empty column is a valid target.

Pointer input follows these rules.

- A click on a card focuses that card and opens its detail.
- ControlOrMeta+click toggles selection and does not open the detail.
- The user can drag a card onto a column, or between cards. After the drop, the order is the order the user was shown during the drag. Playwright must be able to perform the drag. The drag library is each side's choice.

Move, reorder, and bulk move update the UI before the server responds. A successful response replaces the board with the server's full board. That replacement is also how stale data is corrected. There is no live updating. One client's requests are sent in order. If a request fails, the UI restores the last successful server board and drops any later optimistic moves that had not yet succeeded. `error-banner` shows until Escape, or until the next successful mutation.

The test-only request header `X-Force-Error: move` makes the next move fail. The suite uses this header. Production ignores it. Honor it only when `RAILS_ENV=test`, or in the equivalent test environment.

Do not specify the position storage algorithm. Do not specify the JSON payload shape. Those belong to the shared-backend PR. Observable order is the contract.

Load the seed with `bin/rails db:seed` in development and in test. Seed by title so the records stay stable.

The seed is this list.

One board, title `Round one`.

Four columns, in this order:

1. `Todo`
2. `Doing`
3. `Done`
4. `Icebox` (empty)

Cards, in this order within each column:

- Todo: `Alpha`, `Bravo`, `Charlie`, `Delta`
- Doing: `Echo`, `Foxtrot`, `Golf`
- Done: `Hotel`, `India`
- Icebox: none

The suite may locate a card by title, by `data-card-id`, or by both. The ids come from the persisted records.

## 3. Verification

One Playwright project has two base URLs, `/react` and `/hotwire`, and one spec file. Done for the contract means every scenario passes on both apps.

1. The seed renders four columns. Icebox is empty. Cards are in seed order.
2. Drag a card to another column. Reload. The order persisted.
3. Drag to reorder inside a column. Reload. The order persisted.
4. Drag a card onto the empty column.
5. Keyboard-move one card to the next column. Focus stays on that card.
6. Press `x` on two cards, then ControlOrMeta+Arrow moves both. Selection survives the move.
7. A click opens the detail, and the URL becomes `/hotwire/cards/:id` or `/react/cards/:id`, matching the app. Escape and `card-detail-close` both close the detail and restore focus to that card. Loading that URL directly shows the board with the detail open.
8. Send the header `X-Force-Error: move`, then move a card. The card returns to where it was. `error-banner` shows. Escape dismisses the banner. The next move without the header works.
9. Issue three moves before any response returns. If all three succeed, all three persist in order. If the second move is forced to fail, the board ends at the first move's result, the third move is gone, and the banner shows.
10. The test moves a card through the API, or through an equivalent backend path, while the page is open. The user's next successful move redraws the board from the server, including that card.
11. Keyboard focus into the empty column focuses the column. Escape, with no detail open, clears the selection.

## 4. Rubric

Every number carries the command, the commit sha, and the machine that produced it. If a value was not measured, write "not measured". Never guess, round up, or estimate. If React wins a row, the scorecard says so plainly.

These commands are named now. The benchmark harness PR will implement them. Until that PR exists, every row is "not measured".

Bundle size comes from a production build. React counts the gzipped JS and CSS shipped to the `/react` board page, as one total. Hotwire counts the gzipped JS and CSS shipped to the `/hotwire` board page, as one total. For each named interaction, Hotwire also reports the gzipped HTML that interaction pulls over the wire, as its own number. The named interactions are drag a card across columns, keyboard-move a card, bulk-select and move, and open card detail. The command is `bin/scorecard bundle --app=react|hotwire`. This row is not measured.

Interaction latency is a scripted Playwright run of those four interactions. Run each one at least 20 times. Report the median and the p95. Use the same machine and the same Playwright CPU throttle for both apps. Write the throttle rate down before the first run. This plan does not set the throttle rate. The command is `bin/scorecard latency --app=react|hotwire --runs=20`. This row is not measured.

Lines of state logic follow a counting rule, and the rule is fixed before anyone counts. Count non-blank, non-comment source lines whose job is holding, deriving, or syncing board state. On the client, count selection, focus, pending optimistic moves, rollback, and in-progress drag order. On the server, count code that computes and persists card order, and code that builds the board payload the UI uses. Do not count render markup, CSS, tests, seeds, or route wiring. Report the rule next to the number. List every counted file. List any borderline file with the include or exclude decision. The command is `bin/scorecard state-lines --app=react|hotwire`. This row is not measured.

Edge-case coverage is pass or fail for each scenario in Verification, for both apps, from the same suite. The command is `bin/scorecard suite --app=react|hotwire`. This row is not measured.

## 5. PR plan

Land these PRs in this order. Each PR is one concern, and each is small enough to review in one sitting.

1. `docs/plan.md`. This PR.
2. The Playwright contract suite. It fails until the UIs exist.
3. The shared backend. Models, positions, the seed, the JSON API, and `X-Force-Error` in test.
4. React. The board, columns, cards, and read-only detail.
5. The Hotwire twin of PR 4.
6. React. Drag, reorder, optimistic update, and rollback.
7. The Hotwire twin of PR 6.
8. React. Keyboard, focus, multi-select, and bulk move.
9. The Hotwire twin of PR 8.
10. The benchmark harness for the commands in the rubric.
11. The results and the scorecard.

Later PRs follow these rules.

- Each React slice and its Hotwire twin are separate PRs, built by separate agents. Those agents never read each other's code. Each agent gets this contract and the suite, and gets nothing from the other side.
- Each agent writes idiomatic code for its own stack. No straw men. The two implementations share no component code. The shared backend and the black-box test suite are measurement infrastructure, not a shared UI implementation.
- Follow the poteto-mode bar. Simple code, no slop comments, and verified work. Run interrogate or blast-radius on a non-trivial diff before calling a PR ready.
- Naofumi reviews and merges. Agents do not merge, do not force-push, and do not touch `main`.
- No feature work goes beyond this clone. Do not widen scope without asking.
- Phase 2 is PRs 2 through 11. It does not start until Naofumi says go.

## 6. How to read a number

A number is valid only with the command that produced it, the commit sha, and the machine. If any of those is missing, write "not measured". Do not guess, round up, or estimate. If React wins a row, say so plainly.

## 7. Testing

Passing the Playwright suite is the definition of done for this contract. The other layers still need their own tests.

Playwright judges UI behavior only.

Backend logic gets Rails model tests and Rails integration tests. `Board::MoveCards` and the controllers are backend logic.

Each UI slice uses that stack's usual unit tests. React uses vitest. Hotwire uses Rails system tests or Rails controller tests.
