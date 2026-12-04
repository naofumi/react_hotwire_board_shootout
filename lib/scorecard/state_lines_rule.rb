# frozen_string_literal: true

module Scorecard
  module StateLinesRule
    TEXT = "Count non-blank, non-comment source lines whose job is holding, deriving, or syncing board state. " \
      "On the client, count selection, focus, pending optimistic moves, rollback, and in-progress drag order. " \
      "On the server, count code that computes and persists card order, and code that builds the board payload the UI uses. " \
      "Do not count render markup, CSS, tests, seeds, or route wiring. " \
      "Each scanned source file is locked to the bytes this rule names. " \
      "A whole-file include counts every code line in that file. " \
      "A line include counts only the listed code lines. " \
      "If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured."

    SCAN_ROOTS = %w[frontend app/javascript app/models app/controllers].freeze
    EXTENSIONS = %w[.rb .js .ts .tsx .css].freeze

    module_function

    def files
      @files ||= build
    end

    def include_all
      { mode: :include }
    end

    def exclude
      { mode: :exclude }
    end

    def lines(*numbers)
      { mode: :lines, lines: numbers.freeze }
    end

    def entry(sha256:, react:, hotwire:, reason:, borderline: false)
      {
        sha256: sha256,
        react: react,
        hotwire: hotwire,
        reason: reason,
        borderline: borderline
      }
    end

    def build
      {
        "app/controllers/api/base_controller.rb" => entry(
          sha256: "38ed678175e9ce37a4a113507be0dcdaf720f7f3c0b467ba4fea1413d3cf29d8",
          react: exclude,
          hotwire: exclude,
          reason: "Forgery protection and the JSON 404 response. Not order or payload."
        ),
        "app/controllers/api/boards_controller.rb" => entry(
          sha256: "76c360d2e80f3c2ace41114f4f15085f7a112b31983839af8d87a8ac22adf9f4",
          react: include_all,
          hotwire: exclude,
          reason: "Builds the JSON board payload React reads from /api/board. Hotwire does not call it.",
          borderline: true
        ),
        "app/controllers/api/cards_controller.rb" => entry(
          sha256: "88135746ec1438fe930926cfa0a238511088ecdd2160419b262f26d01573caf1",
          react: exclude,
          hotwire: exclude,
          reason: "JSON card payload. Neither UI fetches /api/cards/:id.",
          borderline: true
        ),
        "app/controllers/api/moves_controller.rb" => entry(
          sha256: "ee58fae5cec7c09fd28dac8022ae5e5e48038ef91fe0f3b2645d7ad9e469f6e4",
          react: include_all,
          hotwire: exclude,
          reason: "Persists order and returns the board payload for a React move. Hotwire does not call it.",
          borderline: true
        ),
        "app/controllers/application_controller.rb" => entry(
          sha256: "c7279227656b36b3500f97e5331b497f88eb66f60f0b7d8a2e2a69c65bf9130d",
          react: exclude,
          hotwire: exclude,
          reason: "Empty application controller."
        ),
        "app/controllers/concerns/force_move_error.rb" => entry(
          sha256: "ce76e536130e166097092d93abcaf3f76ee518c6ed15589a556cdb0d32b76387",
          react: exclude,
          hotwire: exclude,
          reason: "Test-only failure switch. It does not compute order or build the payload.",
          borderline: true
        ),
        "app/controllers/hotwire/boards_controller.rb" => entry(
          sha256: "507462318f3cb7b3e441dc6a5a57187201dd62264c8195030306c07fd624c67f",
          react: exclude,
          hotwire: lines(6, 7, 10, 15, 16, 18, 19),
          reason: "Hotwire loads the board and the open and focused cards here. The layout line and the 404 guard are route wiring. React does not use this controller.",
          borderline: true
        ),
        "app/controllers/react_controller.rb" => entry(
          sha256: "bdd7b15fc9e160030e6c87ff481b6ee6aafdc524d3c23e2983df3eba19556bcf",
          react: exclude,
          hotwire: exclude,
          reason: "Route target. The action does not build a payload."
        ),
        "app/controllers/test/boards_controller.rb" => entry(
          sha256: "6f6f71dd13a9d55c465626d4f50a2dd6650096a65a70f8bed34a5713e57925b3",
          react: exclude,
          hotwire: exclude,
          reason: "Test-only controller."
        ),
        "app/javascript/application.js" => entry(
          sha256: "3e4802ea8bdeda7360f14941d75faa6296c83549a925bc84be2679302ff8358c",
          react: exclude,
          hotwire: exclude,
          reason: "Import boot for Turbo and Stimulus."
        ),
        "app/javascript/controllers/application.js" => entry(
          sha256: "bbd7d76bb0638376b4ad0a01220190b0cec3f25c43c42bad72bce0091590c317",
          react: exclude,
          hotwire: exclude,
          reason: "Stimulus application boot."
        ),
        "app/javascript/controllers/card_detail_controller.js" => entry(
          sha256: "5239f98f3d91a2a0d76509ff3573aa5a2821cc7d3afb07351345a0fed4993770",
          react: exclude,
          hotwire: exclude,
          reason: "Dialog open and close, then a visit. It does not hold selection, focus, optimistic moves, rollback, or drag order.",
          borderline: true
        ),
        "app/javascript/controllers/index.js" => entry(
          sha256: "83d3a304d9d7cf660864335cd2533ab9e76bca209d47a8f4d905b64249b9651f",
          react: exclude,
          hotwire: exclude,
          reason: "Stimulus controller loading."
        ),
        "app/models/application_record.rb" => entry(
          sha256: "12bf7d0eaefce4d50e0719991e19b48a36a7865aeb7ac745980584806155fdc1",
          react: exclude,
          hotwire: exclude,
          reason: "Abstract record base class."
        ),
        "app/models/board/move_cards.rb" => entry(
          sha256: "253edea9ec5a7ca2a5d783c3011d360b72873c2d12bab6597fe4f78e8c9e5866",
          react: include_all,
          hotwire: include_all,
          reason: "Computes and persists card order."
        ),
        "app/models/board.rb" => entry(
          sha256: "2af3eb8d3c79cfefbfad53d3882559b285e134481fd1c4e875f0aef3523a0052",
          react: lines(2, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27),
          hotwire: lines(2),
          reason: "The column order scope is the order both UIs read. as_api_json builds the JSON payload React uses. Title validation is excluded. Hotwire does not use as_api_json.",
          borderline: true
        ),
        "app/models/board/seed.rb" => entry(
          sha256: "b77c70afe4cee1a986318508e6828de38fc911f0313b8b587479f9ab8555086a",
          react: exclude,
          hotwire: exclude,
          reason: "Seed data."
        ),
        "app/models/card.rb" => entry(
          sha256: "7ca70e016486e47bfc2614688e854cf2191fda0d9679dbbe192e0f43c1e138cd",
          react: exclude,
          hotwire: exclude,
          reason: "Presence and uniqueness checks. They do not compute order or build the payload.",
          borderline: true
        ),
        "app/models/column.rb" => entry(
          sha256: "cfd90ed8ec14701485885d7d9e03cab634383652a4a5e01abb86181ab15df1bf",
          react: lines(3),
          hotwire: lines(3),
          reason: "The card order scope is the order both UIs read. Validations are excluded.",
          borderline: true
        ),
        "frontend/api.ts" => entry(
          sha256: "da93251e2fa2dac63e9c44973dd3e6bb94305c554a617c85b6016d5e115412b4",
          react: include_all,
          hotwire: exclude,
          reason: "Parses the JSON board, sorts it by position, and fetches it into client state. Hotwire does not run it.",
          borderline: true
        ),
        "frontend/App.tsx" => entry(
          sha256: "8567a9a4b1c3d8e7d57475d37ba1eeabc00b95c02d534e16cfd3e5571a121657",
          react: lines(24, 26, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 41, 42, 43, 44, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 63, 69, 73, 74),
          hotwire: exclude,
          reason: "Included lines hold focus and the server board, and sync that board from the API. JSX, route helpers, and the load-error string are excluded. Hotwire does not run this file.",
          borderline: true
        ),
        "frontend/board.css" => entry(
          sha256: "1bccb0bb471d038e96ba58bae56a1c2565afe1c1eeeb8b306f59b56f3ea0788b",
          react: exclude,
          hotwire: exclude,
          reason: "CSS."
        ),
        "frontend/CardDetail.tsx" => entry(
          sha256: "e5c0d342c48d97f7b9f7702625b8103e099a2849823a074742a8f00d008c978f",
          react: exclude,
          hotwire: exclude,
          reason: "Dialog markup and open or close wiring. Focus return lives in App.tsx.",
          borderline: true
        ),
        "frontend/css.d.ts" => entry(
          sha256: "35d26ea66c86da9701e4f4b467913481ffeae910761cea34c775c5dacb7f8eaa",
          react: exclude,
          hotwire: exclude,
          reason: "CSS module type shim."
        ),
        "frontend/entrypoints/application.tsx" => entry(
          sha256: "0b2a7fe158ad4eb785884188b63074732455dc9ed1d471cc123921e26b0d76e8",
          react: exclude,
          hotwire: exclude,
          reason: "Render mount."
        ),
        "frontend/state.ts" => entry(
          sha256: "55c9a040f9f214dfe5dbcdabbddac9c797e65d9f10c9c242ec068265dd0ef246",
          react: include_all,
          hotwire: exclude,
          reason: "Holds and derives the React board, focus, and selection."
        ),
        "frontend/types.ts" => entry(
          sha256: "8bfb537bce564d97a11f64afc250bdca9288057a32c18b8538ed7f6e6e12c1e4",
          react: exclude,
          hotwire: exclude,
          reason: "Type declarations. They do not hold, derive, or sync state.",
          borderline: true
        )
      }
    end
  end
end
