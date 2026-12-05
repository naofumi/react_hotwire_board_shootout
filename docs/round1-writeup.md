# React vs Hotwire on a Linear-style board: round one

## 1. The question

At Kaigi on Rails, I argued that most complex UIs do not need React. I hold that claim, so this write-up has to be read with that in mind. To test it, I built the same Linear-style board twice on one Rails backend, once in React and once in Hotwire (Turbo and Stimulus), and measured both against one shared test suite.

This document reports every result, including the one React wins clearly (opening card detail) and the one I made a judgment call on (the noise rule for latency). The numbers come from the scorecard at [`docs/results.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/results.md). Anything the scorecard did not measure is marked "not measured".

## 2. Setup

- **Spec:** both apps implement the same written spec ([`docs/plan.md`](https://github.com/naofumi/react_hotwire_board_shootout/blob/main/docs/plan.md)): ordered columns and cards, drag between and within columns, keyboard focus and moves, multi-select with bulk move, optimistic moves with rollback on error, and a card detail view.
- **Backend:** one Rails app. React lives at `/react` and talks JSON. Hotwire lives at `/hotwire` and talks HTML.
- **Judge:** one Playwright suite with 12 scenarios (1 to 8, 9a, 9b, 10, 11) runs against both apps.
- **Commit:** `8d1357607454776a5fd3bcec3da8ca39faca49dd` (`8d13576`).
- **Machine:** one 4-CPU Linux VM (Ubuntu 24.04.5 LTS, Intel Xeon, KVM), Google Chrome for Testing 159.0.8154.6, Playwright 1.65.2.
- **Latency runs:** 20 runs per interaction, median reported. Every interval had 0 failures and 20 samples. CPU throttling was off (`cpu_throttle_rate: 1`). Requests went to `127.0.0.1` on the same VM.
- **Line counting:** the counting rule was written before anyone counted. It is in `lib/scorecard/state_lines_rule.rb` and quoted in section 8.

## 3. The spec is stricter than a typical app

The spec asks for more than most boards do. Drag must leave the order the user saw during the drag. Keyboard focus, selection and Ctrl/Cmd+Arrow moves are fully specified. Bulk moves, three moves in flight at once, and rollback that keeps earlier moves and drops later ones are all required.

Two consequences follow:

- Absolute numbers from this round, such as line counts and bundle sizes, will not carry over to a typical app with a looser spec. Both apps carry more code than a typical board would.
- The strictness does not explain away the gaps between the two apps. Both apps faced the same spec, so a gap between them is a gap under the same demands.

## 4. Strictness did not favor React's one-way data flow

One argument says a strict spec favors React, because one-way data flow keeps complexity from exploding as requirements pile up. I do not think this round supports that argument. One-way data flow is a basic pattern, not something only React provides. The review below is a read-only look at the code at `8d13576`, and I state it only as far as the code supports.

What both apps share:

- **Server model.** `Board::MoveCards` (`app/models/board/move_cards.rb`) persists card order for both apps. Each app reaches it through its own moves controller (`Api::MovesController` and `Hotwire::MovesController`).
- **Client planning functions.** Both sides have the same set of functions that take plain data and never touch the DOM: `planMove`, `applyMove` (called `applyPlan` on Hotwire), `focusAfterArrow`, `verticalIndex`, and `sameLayout` (called `sameOrder` on Hotwire). React keeps them in `frontend/boardModel.ts`. Hotwire keeps them as plain functions after the class in `app/javascript/controllers/board_controller.js`.
- **Pending-queue rules.** Out-of-order responses are held until they reach the head of the queue. A failure keeps the moves before it and drops the rest. The banner is cleared by a later successful move. The spec requires this behavior, so convergence here is expected.

What differs:

- Only React extracts session state (selection, keyboard policy, pending queue, rollback, banner) into a pure, unit-tested reducer: `frontend/state.ts`, with `boardReducer` and `visibleBoard`, and tests in `frontend/state.test.ts`.
- On Hotwire, the same state lives in Stimulus methods that also render and fetch. The review found no isolated tests for it.

So the stricter spec cost both apps the same algorithms, and Hotwire did not grow a different kind of complexity. That is evidence against the assumption that complexity explodes without React's one-way data flow.

It does not show that Hotwire has an equally clean standalone state model. It is one board and one suite, and the spec pushed the two implementations toward the same shape. A larger spec, such as undo or realtime updates, was not tested.

## 5. Results

| Measure | React | Hotwire | Scorecard call |
| --- | --- | --- | --- |
| Suite, 12 scenarios | 12 pass | 12 pass | Neither wins |
| JS and CSS, gzip bytes | 85,975 | 46,738 | Hotwire |
| Payload per interaction, gzip bytes | not measured | drag 341, keyboard-move 341, bulk-select and move 342, open card detail 699 | Not comparable |
| Drag across columns, optimistic (median ms) | 0.80 | 1.05 | Within noise |
| Drag across columns, server confirmed (median ms) | 30.70 | 31.20 | Within noise |
| Keyboard-move, optimistic (median ms) | 0.90 | 0.90 | Within noise |
| Keyboard-move, server confirmed (median ms) | 30.45 | 26.85 | Within noise |
| Bulk-select and move, optimistic (median ms) | 0.90 | 0.90 | Within noise |
| Bulk-select and move, server confirmed (median ms) | 26.00 | 23.60 | Within noise |
| Open card detail (median ms) | 13.70 | 30.00 | React wins |
| State-logic lines | 795 | 573 | Hotwire |

Notes on the table:

- Latency values are rounded to two decimals here. The scorecard prints full precision (for example `0.800048828125`).
- The "within noise" calls use the spread rule described in section 7, not the stricter rule written before the runs.
- Hotwire's payload is one HTML response per interaction. The scorecard did not measure React's JSON for these interactions.
- Open card detail has one interval. A server-confirmed time for it is not measured.

## 6. Interpretation

**Capability parity.** Both apps pass all 12 scenarios under the same suite. On the behaviors the spec names, neither app is missing anything.

**Open card detail: React wins.** React's median is 13.70 ms and Hotwire's is 30.00 ms. The ranges do not overlap: React's samples run from 12.30 to 14.60 ms, Hotwire's from 28.50 to 31.20 ms. The p95 values agree (14.5 and 31.0 ms). This is the one interval outside the noise floor.

The cause is not optimistic UI in the strict sense. It is client-side data reuse against a server fetch:

- React renders the dialog from board data it already holds. `openCard` in `frontend/App.tsx` focuses the card and navigates to `/cards/:cardId` without sending a request.
- Hotwire's card link targets the `card_detail` Turbo Frame, which is served by the full board `show` action (`Hotwire::BoardsController#show`). I kept that action on purpose. The scorecard recorded one HTML response, 699 gzipped bytes, for this interaction.

Two cautions on reading the gap. Timing starts at pointerdown, so Playwright's mousedown, mouseup and click dispatch sit inside both numbers. A fixed cost in both numbers means the ratio (about 2.2 to 1) overstates the difference between the frameworks. The absolute gap is about 16 ms.

Hotwire could narrow the gap with a lighter endpoint, prefetching, or rendering from markup already on the page. I have not tried any of these, so I do not claim they would close it. This result is the cost of Hotwire's default path for this interaction.

**Move latency: a tie.** Drag, keyboard-move and bulk-select are within noise on both the optimistic paint (about 1 ms) and the server-confirmed time (about 24 to 31 ms). Section 7 covers how sensitive that call is to the noise rule.

**Bundle size.** Hotwire ships 46,738 gzipped bytes of JS and CSS and React ships 85,975, a difference of 39,237 bytes. The caveat comes right away: React's bundle is a mostly one-time cost that the browser caches, while Hotwire pulls HTML on every interaction (341 to 699 gzipped bytes in the measured interactions). React's JSON per interaction was not measured, so I do not name a winner on total bytes.

**Line counts** come last among the numbers, in section 8.

## 7. The noise rule

I need to be plain about this part, because the rule behind the results table was chosen after the runs.

**The rule written before the runs.** An interval was within noise only if the gap between medians was smaller than the wider sample range and each median also fell inside the other app's sample range. Otherwise the lower median won. Under that rule, four of the six move rows would have had winners:

| Interval | Winner under the pre-written rule | Why |
| --- | --- | --- |
| Drag, optimistic | React | React's median (0.80 ms) is below Hotwire's smallest sample (0.90 ms) |
| Drag, server confirmed | React | Hotwire's median (31.20 ms) is above React's largest sample (31.10 ms) |
| Keyboard-move, server confirmed | Hotwire | Neither median falls inside the other's sample range |
| Bulk-select and move, server confirmed | Hotwire | Neither median falls inside the other's sample range |

Keyboard-move optimistic and bulk-select optimistic are within noise under both rules.

**The looser spread rule, chosen afterward.** An interval is within noise when the gap between the two medians is smaller than the wider sample range. Under that rule all six move intervals are within noise. This is the rule behind the results table.

**Both views come out roughly even.** The pre-written rule gives React two rows and Hotwire two rows. The spread rule gives none. The gaps behind those four rows are small: 0.25 ms and 0.50 ms for the two drag rows (React lower), and 3.60 ms and 2.40 ms for keyboard-move and bulk-select server confirmed (Hotwire lower). Open card detail is outside the noise floor under either rule.

The scorecard discloses both rules, and so does this document, so a reader can choose.

## 8. Line counts

State-logic lines: React 795, Hotwire 573. The scorecard calls this row for Hotwire.

The counting rule, fixed before counting: non-blank, non-comment source lines whose job is holding, deriving, or syncing board state. On the client, that means selection, focus, pending optimistic moves, rollback, and in-progress drag order. On the server, it means code that computes and persists card order and code that builds the board payload the UI uses. Render markup, CSS, tests, seeds, and route wiring are not counted. This leaves out render markup on both sides. The rule counts only the ERB lines that derive focus, autofocus and the open card on Hotwire, and only the code lines of the JSON builders on React.

Where React's extra lines come from. Three groups of code with no Hotwire counterpart cover the gap, and the reducer is not one of them:

- `frontend/api.ts`, which parses the JSON board at runtime: 77 lines.
- The server JSON builders: about 57 lines. The scorecard does not itemize this group.
- Glue code in `frontend/App.tsx`: 109 lines.

The reducer, `frontend/state.ts`, is 242 lines. Hotwire's counterpart for the same state is inside `board_controller.js`, which is 478 counted lines.

Two cautions on using these counts:

- They are imperfect across the two apps. React holds markup in JS and Hotwire holds it in HTML, and the rule excludes markup on both sides.
- Centralized versus distributed state is a separate question from the raw count. A reducer in one file and state spread across Stimulus methods can have different line counts and different structure. Section 9 covers structure.

## 9. Architecture

This section comes from a code-readability review of the same commit. It describes how the code is structured, not which style is better.

- **Selection and focus.** The reducer handles these clearly better. In React they flow straight into render. On Hotwire they are instance variables painted onto the DOM, and focus is moved by hand.
- **Move queue.** It reads about the same on both sides.
- **Rollback.** It is tidier in Hotwire: one method, `fail()`, in `board_controller.js`. In React, rollback is split between `failMove` in `frontend/state.ts` and request-abort logic in `frontend/App.tsx`.
- **Least obvious React code.** `dispatchState` in `frontend/App.tsx`. It sends the request by checking whether the pending list grew after the reducer ran. That makes a side effect depend on a length comparison.
- **Testability.** The reducer and `boardModel.ts` functions can be tested without a browser. Hotwire's state methods also render and fetch, so isolating them for unit tests would take more work.

## 10. Limits of this round

This round does not show the following:

- **Total session bytes.** Not measured. React's JSON per interaction is also not measured, so total bytes per session cannot be compared.
- **Rollback-path numbers.** Latency and payload were measured only on successful moves.
- **Network conditions.** Requests went to `127.0.0.1` on the same VM. Network throttling is not stated in the scorecard, and I treat it as not applied. CPU throttling was off.
- **Initial load and time to interactive.** Not measured.
- **Implementation effort and authorship.** Not measured. Per `docs/plan.md`, each side was built by a separate agent that did not read the other's code. That detail may bear on how the two codebases converged, and I have not tested its effect.
- **Accessibility.** Not measured.
- **One VM, one browser, one board.** One 4-CPU VM, one Chrome for Testing build, one board design.
- **Run order.** The React latency command ran first and the Hotwire command ran next. They were not interleaved with a reversed pass. Load average was 0.65 before React and 0.33 before Hotwire.

## 11. Board follow-ups worth testing

- A tuned Hotwire card detail: a lighter endpoint, prefetching, or rendering from markup already on the page.
- React JSON bytes per interaction, so total bytes can be compared.
- Throttled network and slow-CPU runs.
- A larger spec, such as undo and realtime updates.

## 12. Conclusion

For this class of UI, a Linear-style board with drag, keyboard moves, multi-select, and optimistic moves with rollback, both stacks met the full spec. Hotwire shipped less JS and CSS and fewer state-logic lines. React opened card detail faster, by a clear margin, because it reuses data already in the browser. Move latency was a tie under the looser rule and an even split under the stricter one.

The harder part of this board was not the framework. Once the spec required ordered optimistic moves with partial rollback, both apps had to build the same machinery by hand: a confirmed server snapshot, a log of pending moves replayed on top of it, and truncation of that log on failure. React did it with `useReducer` and no state library. Hotwire did it inside a Stimulus controller. That is more than typical CRUD work in either stack asks for, closer to what someone building a canvas editor would write. Both apps were written by the same kind of agent to the same "strong team" bar, so expertise was held roughly constant and the stack was the variable. Read that way, round one is less about React versus Hotwire than about the spec and the developer's skill. The one thing React contributed was a nudge to pull that state into a pure, testable reducer. Nothing in Stimulus pushes in that direction, though a skilled Hotwire developer could do the same.

The result is consistent with the claim that this class of UI does not need React to stay manageable. It does not settle the question. React's reducer gave it a cleaner, testable model for selection and focus, and a larger or more collaborative UI could change the picture. Later rounds will test those cases.
