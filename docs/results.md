[Round one write-up](round1-writeup.md)

# Round one scorecard

These numbers were measured in one session on commit `8d1357607454776a5fd3bcec3da8ca39faca49dd`. Every scorecard command ran on a clean worktree. Stderr was empty for every command. The empty stderr files are in `docs/results/raw/` next to the stdout. Raw stdout is in that directory too.

Every table below uses that commit. The scorecard machine line on every command was `host=cursor uname=Linux 6.12.115+ x86_64`. Host, OS, kernel, CPU model, and browser are in the machine section. They come from `docs/results/raw/machine.txt`.

## Machine

| Fact | Value |
| --- | --- |
| Host | cursor |
| OS | Ubuntu 24.04.5 LTS |
| Kernel | Linux 6.12.115+ x86_64 |
| CPU model | Intel(R) Xeon(R) Processor |
| CPUs | 4 |
| Hypervisor vendor | KVM |
| Virtualization type | full |
| Browser | Google Chrome for Testing 159.0.8154.6 |
| Playwright | Version 1.65.2 |

The browser row is Playwright's Chromium. `chromium.executablePath()` is `/home/ubuntu/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, and that binary prints `Google Chrome for Testing 159.0.8154.6`. The scorecard commands do not print a browser version. `chrome` on `PATH` is `/usr/local/bin/chrome` at `Google Chrome 157.0.8103.50`. The scorecard did not launch that binary.

`scorecard/cpu_throttle_rate` contains `1`. The latency commands printed `cpu_throttle_rate: 1`. Chromium's DevTools method `Emulation.setCPUThrottlingRate` defines rate 1 as no throttle.

## Bundle

Command `bin/scorecard bundle --app=react` and command `bin/scorecard bundle --app=hotwire`.

Both commands printed this gzip line.

`Zlib.gzip default compression of each shipped JS and CSS file, summed`

| App | JS and CSS gzip bytes |
| --- | --- |
| React | 85975 |
| Hotwire | 46738 |

Hotwire wins this row.

The printed total equals the sum of the asset rows in that command's raw file.

Hotwire HTML is a separate number for each interaction. The React command does not print HTML for these interactions. Those React cells are not measured.

| Interaction | HTML gzip bytes | Responses | Failures |
| --- | --- | --- | --- |
| drag a card across columns | 341 | 1 | 0 |
| keyboard-move a card | 341 | 1 | 0 |
| bulk-select and move | 342 | 1 | 0 |
| open card detail | 699 | 1 | 0 |

Each HTML total is one response. The move interactions used `http://127.0.0.1:3971/hotwire/moves`. Open card detail used `http://127.0.0.1:3971/hotwire/cards/5`. Per-URL sizes are the same as the totals. They are in `docs/results/raw/bundle-hotwire.txt`.

## Latency

The React command ran first. The Hotwire command ran next, on the same machine.

`bin/scorecard latency --app=react --runs=20`

`bin/scorecard latency --app=hotwire --runs=20`

React printed `nproc: 4` and `uptime: 02:13:47 up 4 min,  0 user,  load average: 0.65, 0.38, 0.15`.

Hotwire printed `nproc: 4` and `uptime: 02:14:45 up 5 min,  0 user,  load average: 0.33, 0.34, 0.15`.

Both printed `rails_env: test`, `assets: bin/vite build`, `cpu_throttle_rate: 1`, and `runs: 20`.

Every interval printed `failures: 0` and `samples: 20`.

The interval text is the same in both raw files.

```
drag a card across columns interval: start pointerup or mouseup that drops Alpha on Doing, before the app's drop handler. optimistic end Alpha is a normal card in Doing, with no lifted card, no drag placeholder, and no dragging class. server confirmed end the first animation frame after the move response body is available on which that committed card is still shown.
keyboard-move a card interval: start keydown of ArrowRight while Control or Meta is held, after Alpha is focused. optimistic end the first DOM mutation or animation frame where Alpha is inside Doing and data-focused is true. server confirmed end the first animation frame after the move response body is available on which Alpha is still inside Doing and data-focused is true.
bulk-select and move interval: start keydown of ArrowRight while Control or Meta is held, after Alpha and Bravo are selected. optimistic end the first DOM mutation or animation frame where Alpha and Bravo are inside Doing and data-selected is true. server confirmed end the first animation frame after the move response body is available on which Alpha and Bravo are still inside Doing and data-selected is true.
open card detail interval: start pointerdown or mousedown on Echo, whichever arrives first. end the first DOM mutation or animation frame where the card-detail title shows Echo.
```

Open card detail has one interval. Neither command printed a server confirmed time for it. That cell is not measured.

| Interaction | Interval | React median ms | React p95 ms | Hotwire median ms | Hotwire p95 ms | Call |
| --- | --- | --- | --- | --- | --- | --- |
| drag a card across columns | optimistic | 0.800048828125 | 0.900146484375 | 1.0499267578125 | 1.699951171875 | within noise |
| drag a card across columns | server confirmed | 30.699951171875 | 31.10009765625 | 31.199951171875 | 31.900146484375 | within noise |
| keyboard-move a card | optimistic | 0.900146484375 | 1.0 | 0.89990234375 | 1.0 | within noise |
| keyboard-move a card | server confirmed | 30.449951171875 | 31.60009765625 | 26.849853515625 | 30.0 | within noise |
| bulk-select and move | optimistic | 0.900146484375 | 1.099853515625 | 0.89990234375 | 1.0 | within noise |
| bulk-select and move | server confirmed | 26.0 | 27.800048828125 | 23.60009765625 | 24.400146484375 | within noise |
| open card detail | the printed interval | 13.699951171875 | 14.5 | 30.0 | 31.0 | React wins |

The call column uses one rule. An interval is within noise when the absolute difference of the two medians is smaller than the wider sample range. A sample range is the largest printed sample minus the smallest printed sample for that app and that interval. Otherwise the lower median wins. That is the rule that a gap smaller than the run-to-run spread is not a measurable difference.

A stricter rule was written down before these runs. It also required each median to fall inside the other sample range. Under that stricter rule the four move intervals below would have winners, because a median sits outside the other range even though the ranges overlap and the median gap is still smaller than the wider range.

| Interval | Stricter call | Why the median sits outside |
| --- | --- | --- |
| drag a card across columns optimistic | React wins | React median 0.800048828125 is below Hotwire's smallest sample 0.89990234375 |
| drag a card across columns server confirmed | React wins | Hotwire median 31.199951171875 is above React's largest sample 31.10009765625 |
| keyboard-move a card server confirmed | Hotwire wins | Neither median falls inside the other sample range |
| bulk-select and move server confirmed | Hotwire wins | Neither median falls inside the other sample range |

The median table does not use that stricter rule. Keyboard-move optimistic and bulk-select optimistic are within noise under both rules.

Min and max below are printed samples.

| Interval | React min ms | React max ms | Hotwire min ms | Hotwire max ms |
| --- | --- | --- | --- | --- |
| drag a card across columns optimistic | 0.699951171875 | 1.099853515625 | 0.89990234375 | 2.0 |
| drag a card across columns server confirmed | 29.800048828125 | 31.10009765625 | 28.5 | 32.0 |
| keyboard-move a card optimistic | 0.800048828125 | 1.10009765625 | 0.800048828125 | 1.0 |
| keyboard-move a card server confirmed | 27.60009765625 | 32.400146484375 | 23.7998046875 | 30.199951171875 |
| bulk-select and move optimistic | 0.699951171875 | 1.099853515625 | 0.699951171875 | 1.10009765625 |
| bulk-select and move server confirmed | 24.0 | 29.89990234375 | 20.39990234375 | 25.400146484375 |
| open card detail | 12.300048828125 | 14.60009765625 | 28.5 | 31.199951171875 |

On both drag intervals, React's median is lower. On server confirmed keyboard-move and bulk-select, Hotwire's median is lower. Those gaps are smaller than the wider sample range, so the call is within noise.

Open card detail is not within noise. React's median is 13.699951171875 ms. Hotwire's median is 30.0 ms. React's largest sample is 14.60009765625. Hotwire's smallest sample is 28.5. The ranges do not overlap. React wins open card detail. The p95 values agree. React printed 14.5. Hotwire printed 31.0.

This rubric row has no single winner. The six move intervals are within noise under the spread rule. The one interval outside that noise floor is open card detail, and React wins it.

The confirmed clock starts at the same event as the optimistic clock and stops after the move response. Failures are 0, so the DOM check passed on all 20 samples. For the three move interactions, that check includes the server confirmed end.

## State lines

Command `bin/scorecard state-lines --app=react` and command `bin/scorecard state-lines --app=hotwire`.

| App | state_lines |
| --- | --- |
| React | 795 |
| Hotwire | 573 |

Hotwire wins this row.

The counting rule is the same text in both commands. The rule file is `lib/scorecard/state_lines_rule.rb`.

```
rule: Count non-blank, non-comment source lines whose job is holding, deriving, or syncing board state. On the client, count selection, focus, pending optimistic moves, rollback, and in-progress drag order. On the server, count code that computes and persists card order, and code that builds the board payload the UI uses. Do not count render markup, CSS, tests, seeds, or route wiring. Both apps count the server code that builds the board state the UI shows. React counts the JSON payload builders. Hotwire counts the ERB lines that derive focus, autofocus, and the open card, not the surrounding markup. Lines that only paint a lifted card, a dragging class, or a placeholder size are not counted. Each scanned source file is locked to the bytes this rule names. A whole-file include counts every code line in that file. A line include counts only the listed code lines. If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured.
```

Counted lines for React. The number is the printed count.

```
counted app/controllers/api/boards_controller.rb: 8
counted app/controllers/api/boards_controller.rb reason: Builds the JSON board payload React reads from /api/board. Hotwire does not call it.
counted app/controllers/api/moves_controller.rb: 26
counted app/controllers/api/moves_controller.rb reason: Persists order and returns the board payload for a React move. Hotwire does not call it.
counted app/models/board.rb: 23
counted app/models/board.rb reason: The column order scope is the order both UIs read. as_api_json builds the JSON payload React uses. Title validation is excluded. Hotwire does not use as_api_json.
counted app/models/board/move_cards.rb: 56
counted app/models/board/move_cards.rb reason: Computes and persists card order.
counted app/models/column.rb: 1
counted app/models/column.rb reason: The card order scope is the order both UIs read. Validations are excluded.
counted frontend/App.tsx: 109
counted frontend/App.tsx reason: Included lines hold focus and pending moves, derive the visible board, and sync fetch, drag, and keyboard into that state. JSX, route helpers, and the load-error string are excluded. Hotwire does not run this file.
counted frontend/api.ts: 77
counted frontend/api.ts reason: Parses the JSON board, sorts it by position, fetches it, and posts a move. Hotwire does not run it.
counted frontend/boardModel.ts: 144
counted frontend/boardModel.ts reason: Derives focus movement, planned moves, and the board after a move. Hotwire does not run it.
counted frontend/drag.ts: 109
counted frontend/drag.ts reason: Holds the in-progress drag and the drop index. The excluded lines only toggle the dragging class. Hotwire does not run it.
counted frontend/state.ts: 242
counted frontend/state.ts reason: Holds and derives the React board, focus, selection, pending moves, rollback, and drag order.
```

Counted lines for Hotwire.

```
counted app/controllers/hotwire/boards_controller.rb: 7
counted app/controllers/hotwire/boards_controller.rb reason: Hotwire loads the board and the open and focused cards here. The layout line, the turbo-frame render, and the 404 guard are route wiring. React does not use this controller.
counted app/controllers/hotwire/moves_controller.rb: 23
counted app/controllers/hotwire/moves_controller.rb reason: Persists a Hotwire move and renders the board partial that move returns. React does not call it.
counted app/javascript/controllers/board_controller.js: 478
counted app/javascript/controllers/board_controller.js reason: Holds Hotwire selection, focus, pending moves, rollback, and in-progress drag order. The excluded lines only paint the lifted card, the dragging class, placeholder height, or the focused and selected attributes. React does not run it.
counted app/models/board.rb: 1
counted app/models/board.rb reason: The column order scope is the order both UIs read. as_api_json builds the JSON payload React uses. Title validation is excluded. Hotwire does not use as_api_json.
counted app/models/board/move_cards.rb: 56
counted app/models/board/move_cards.rb reason: Computes and persists card order.
counted app/models/column.rb: 1
counted app/models/column.rb reason: The card order scope is the order both UIs read. Validations are excluded.
counted app/views/hotwire/boards/_board.html.erb: 5
counted app/views/hotwire/boards/_board.html.erb reason: Derives the focused card, whether detail is open, autofocus, and the focused attribute. The card markup and the constant selected flag are not counted. React does not render this partial.
counted app/views/hotwire/boards/show.html.erb: 2
counted app/views/hotwire/boards/show.html.erb reason: Passes the focused card and the open card into the board, and branches on the open card. The dialog markup is not counted. React does not render this view.
```

The printed `state_lines` equals the sum of the counted rows for that app.

Borderline files for React. The word after the colon is the include or exclude decision.

```
borderline app/controllers/api/boards_controller.rb: include. Builds the JSON board payload React reads from /api/board. Hotwire does not call it.
borderline app/controllers/api/cards_controller.rb: exclude. JSON card payload. Neither UI fetches /api/cards/:id.
borderline app/controllers/api/moves_controller.rb: include. Persists order and returns the board payload for a React move. Hotwire does not call it.
borderline app/controllers/concerns/force_move_error.rb: exclude. Test-only failure switch. It does not compute order or build the payload.
borderline app/controllers/hotwire/boards_controller.rb: exclude. Hotwire loads the board and the open and focused cards here. The layout line, the turbo-frame render, and the 404 guard are route wiring. React does not use this controller.
borderline app/controllers/hotwire/moves_controller.rb: exclude. Persists a Hotwire move and renders the board partial that move returns. React does not call it.
borderline app/javascript/controllers/board_controller.js: exclude. Holds Hotwire selection, focus, pending moves, rollback, and in-progress drag order. The excluded lines only paint the lifted card, the dragging class, placeholder height, or the focused and selected attributes. React does not run it.
borderline app/javascript/controllers/card_detail_controller.js: exclude. Dialog open and close, then a visit. It does not hold selection, focus, optimistic moves, rollback, or drag order.
borderline app/models/board.rb: include. The column order scope is the order both UIs read. as_api_json builds the JSON payload React uses. Title validation is excluded. Hotwire does not use as_api_json.
borderline app/models/card.rb: exclude. Presence and uniqueness checks. They do not compute order or build the payload.
borderline app/models/column.rb: include. The card order scope is the order both UIs read. Validations are excluded.
borderline app/views/hotwire/boards/_board.html.erb: exclude. Derives the focused card, whether detail is open, autofocus, and the focused attribute. The card markup and the constant selected flag are not counted. React does not render this partial.
borderline app/views/hotwire/boards/show.html.erb: exclude. Passes the focused card and the open card into the board, and branches on the open card. The dialog markup is not counted. React does not render this view.
borderline frontend/App.tsx: include. Included lines hold focus and pending moves, derive the visible board, and sync fetch, drag, and keyboard into that state. JSX, route helpers, and the load-error string are excluded. Hotwire does not run this file.
borderline frontend/CardDetail.tsx: exclude. Dialog markup and open or close wiring. Focus return lives in App.tsx.
borderline frontend/api.ts: include. Parses the JSON board, sorts it by position, fetches it, and posts a move. Hotwire does not run it.
borderline frontend/drag.ts: include. Holds the in-progress drag and the drop index. The excluded lines only toggle the dragging class. Hotwire does not run it.
borderline frontend/types.ts: exclude. Type declarations. They do not hold, derive, or sync state.
```

Borderline files for Hotwire.

```
borderline app/controllers/api/boards_controller.rb: exclude. Builds the JSON board payload React reads from /api/board. Hotwire does not call it.
borderline app/controllers/api/cards_controller.rb: exclude. JSON card payload. Neither UI fetches /api/cards/:id.
borderline app/controllers/api/moves_controller.rb: exclude. Persists order and returns the board payload for a React move. Hotwire does not call it.
borderline app/controllers/concerns/force_move_error.rb: exclude. Test-only failure switch. It does not compute order or build the payload.
borderline app/controllers/hotwire/boards_controller.rb: include. Hotwire loads the board and the open and focused cards here. The layout line, the turbo-frame render, and the 404 guard are route wiring. React does not use this controller.
borderline app/controllers/hotwire/moves_controller.rb: include. Persists a Hotwire move and renders the board partial that move returns. React does not call it.
borderline app/javascript/controllers/board_controller.js: include. Holds Hotwire selection, focus, pending moves, rollback, and in-progress drag order. The excluded lines only paint the lifted card, the dragging class, placeholder height, or the focused and selected attributes. React does not run it.
borderline app/javascript/controllers/card_detail_controller.js: exclude. Dialog open and close, then a visit. It does not hold selection, focus, optimistic moves, rollback, or drag order.
borderline app/models/board.rb: include. The column order scope is the order both UIs read. as_api_json builds the JSON payload React uses. Title validation is excluded. Hotwire does not use as_api_json.
borderline app/models/card.rb: exclude. Presence and uniqueness checks. They do not compute order or build the payload.
borderline app/models/column.rb: include. The card order scope is the order both UIs read. Validations are excluded.
borderline app/views/hotwire/boards/_board.html.erb: include. Derives the focused card, whether detail is open, autofocus, and the focused attribute. The card markup and the constant selected flag are not counted. React does not render this partial.
borderline app/views/hotwire/boards/show.html.erb: include. Passes the focused card and the open card into the board, and branches on the open card. The dialog markup is not counted. React does not render this view.
borderline frontend/App.tsx: exclude. Included lines hold focus and pending moves, derive the visible board, and sync fetch, drag, and keyboard into that state. JSX, route helpers, and the load-error string are excluded. Hotwire does not run this file.
borderline frontend/CardDetail.tsx: exclude. Dialog markup and open or close wiring. Focus return lives in App.tsx.
borderline frontend/api.ts: exclude. Parses the JSON board, sorts it by position, fetches it, and posts a move. Hotwire does not run it.
borderline frontend/drag.ts: exclude. Holds the in-progress drag and the drop index. The excluded lines only toggle the dragging class. Hotwire does not run it.
borderline frontend/types.ts: exclude. Type declarations. They do not hold, derive, or sync state.
```

## Edge-case coverage

Command `bin/scorecard suite --app=react` and command `bin/scorecard suite --app=hotwire`.

Both commands printed this pass rule.

`pass when every assertion attempt status is passed, otherwise fail`

| Scenario | React | Hotwire |
| --- | --- | --- |
| 1 | pass | pass |
| 2 | pass | pass |
| 3 | pass | pass |
| 4 | pass | pass |
| 5 | pass | pass |
| 6 | pass | pass |
| 7 | pass | pass |
| 8 | pass | pass |
| 9a | pass | pass |
| 9b | pass | pass |
| 10 | pass | pass |
| 11 | pass | pass |

Both commands printed `playwright_exit: 0`.

Both apps pass every scenario. Neither app wins this row.

## Notes

- Open card detail starts at pointerdown or mousedown, whichever arrives first. The script clicks the card. Playwright's mousedown, mouseup, and click dispatch sit inside the measured interval for both apps.
- React opens card detail from board data already loaded. `openCard` in `frontend/App.tsx` focuses the card and navigates to `/cards/:cardId`. It does not send a request. Hotwire's card link sets `turbo_frame` to `card_detail`. `Hotwire::BoardsController#show` serves that frame. Naofumi kept that show action. The bundle command recorded one HTML response for this interaction, `http://127.0.0.1:3971/hotwire/cards/5`, at 699 gzip bytes.
- Drag latency starts at pointerup or mouseup, before the app's drop handler, and the optimistic end is the committed drop. The card is then a normal card in Doing, with no lifted card, no drag placeholder, and no dragging class.
- The React latency command ran first. Its uptime line shows load average 0.65. The Hotwire command ran next. Its uptime line shows load average 0.33. The two commands were not interleaved with a reversed pass.
