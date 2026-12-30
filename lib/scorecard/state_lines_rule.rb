# frozen_string_literal: true

module Scorecard
  module StateLinesRule
    TEXT = "Count non-blank, non-comment source lines whose job is holding, deriving, or syncing board state. " \
      "On the client, count selection, focus, pending optimistic moves, rollback, and in-progress drag order. " \
      "On the server, count code that computes and persists card order, and code that builds the board payload the UI uses. " \
      "Do not count render markup, CSS, tests, seeds, or route wiring. " \
      "Both apps count the server code that builds the board state the UI shows. React counts the JSON payload builders. Hotwire counts the ERB lines that derive focus, autofocus, and the open card, not the surrounding markup. " \
      "Lines that only paint a lifted card, a dragging class, or a placeholder size are not counted. " \
      "Each scanned source file is locked to the bytes this rule names. " \
      "A whole-file include counts every code line in that file. " \
      "A line include counts only the listed code lines. " \
      "If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured."

    SCAN_ROOTS = %w[frontend app/javascript app/models app/controllers app/views].freeze
    EXTENSIONS = %w[.rb .js .ts .tsx .css .erb].freeze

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

    def except(*numbers)
      { mode: :except, lines: numbers.freeze }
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
        "app/controllers/api/canvas.rb" => entry(
          sha256: "b7ea6797b2f7a5f9fde10a095dbcb1f2ced61958d3b796ed388bcdb678b9048d",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas namespace module. Round-two paths are out of the board state_lines count."
        ),
        "app/controllers/api/canvas/documents_controller.rb" => entry(
          sha256: "cb04b0bf11371e514804fbc9baad4ef34fd6f816bd72df16873cb0750464d8ba",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas document JSON. Round-two paths are out of the board state_lines count."
        ),
        "app/controllers/api/canvas/shapes_controller.rb" => entry(
          sha256: "5990a5bc9c3a27008340a3b5ca9302cb8f5cc36acda175a1d3b6671aee1c2ce7",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas shape save JSON. Round-two paths are out of the board state_lines count."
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
        "app/controllers/concerns/force_save_error.rb" => entry(
          sha256: "ad2e5bb8637306135da4ed8541275b7b334e5cead1fa167ec9b0d43c0da28508",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas test-only failure switch. Round-two paths are out of the board state_lines count."
        ),
        "app/controllers/hotwire/boards_controller.rb" => entry(
          sha256: "710489aae03548a8fcc196dc2ac65bc06b799adc0f92a128787d95656bfece94",
          react: exclude,
          hotwire: lines(6, 7, 10, 16, 17, 19, 20),
          reason: "Hotwire loads the board and the open and focused cards here. The layout line, the turbo-frame render, and the 404 guard are route wiring. React does not use this controller.",
          borderline: true
        ),
        "app/controllers/hotwire/moves_controller.rb" => entry(
          sha256: "557b3ed04ecb5d84bad476dd9c7fda8f954623d01b7c62c246473bc9664c145b",
          react: exclude,
          hotwire: include_all,
          reason: "Persists a Hotwire move and renders the board partial that move returns. React does not call it.",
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
        "app/controllers/test/canvas_controller.rb" => entry(
          sha256: "31be131a0d17f2790b2e9b751efeb91ed2eae018bb2729dab78eae2e2aba3ace",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas test-only controller. Round-two paths are out of the board state_lines count."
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
        "app/javascript/controllers/board_controller.js" => entry(
          sha256: "6a08cfd3a8879b60252dfe11d222079dffb99463f9622494ea107ba893abad6f",
          react: exclude,
          hotwire: except(
            240, 241, 242, 243, 244, 245, 246, 247,
            342, 352, 379, 380, 381, 382, 383, 384, 385, 386, 391, 397, 398, 411,
            564, 565, 566, 567, 568, 569, 570
          ),
          reason: "Holds Hotwire selection, focus, pending moves, rollback, and in-progress drag order. The excluded lines only paint the lifted card, the dragging class, placeholder height, or the focused and selected attributes. React does not run it.",
          borderline: true
        ),
        "app/javascript/controllers/card_detail_controller.js" => entry(
          sha256: "b922ec12d46744989b90965f7520b34e5e85d007e53f1845d4eaf7a293bee931",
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
        "app/models/canvas.rb" => entry(
          sha256: "5e67ec6d0ffd8999fb52107ddc8f3542d40923a745c6984925a41016c76d352b",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas namespace module. Round-two paths are out of the board state_lines count."
        ),
        "app/models/canvas/document.rb" => entry(
          sha256: "8290dcc382d5754127a33b367e4ff67630c2e121083d58b2a383e4a5ec569065",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas document model. Round-two paths are out of the board state_lines count."
        ),
        "app/models/canvas/seed.rb" => entry(
          sha256: "2bf94196422794b57e5973ab085ace752b01bb4007eb659013c3164d8f261f5a",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas seed data. Round-two paths are out of the board state_lines count."
        ),
        "app/models/canvas/shape.rb" => entry(
          sha256: "d3a436db94a76fa9801e48fd299d67aa9598a90d8f626175f17e48a1bdbdc59c",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas shape model. Round-two paths are out of the board state_lines count."
        ),
        "app/models/canvas/update_shapes.rb" => entry(
          sha256: "4cf05009f2ce155e56e485526f5de33969d99a177f7a14d482125e8deef701d2",
          react: exclude,
          hotwire: exclude,
          reason: "Canvas shape persistence. Round-two paths are out of the board state_lines count."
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
          sha256: "2f55159acc54c46d5b8b9b24e95764212492eebd6084a758e172ae3f9a9b58c0",
          react: include_all,
          hotwire: exclude,
          reason: "Parses the JSON board, sorts it by position, fetches it, and posts a move. Hotwire does not run it.",
          borderline: true
        ),
        "frontend/App.tsx" => entry(
          sha256: "395238e1ac97144011c7072d357f258bd66cb7f144df7e31d207e13b6d315ab4",
          react: lines(
            33, 35, 36, 37, 38, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49,
            51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 76,
            78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94,
            96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122,
            124, 126, 127, 128, 129, 130, 131, 132, 140, 148, 155, 163, 164, 165, 166,
            297, 298, 299, 300, 302, 303, 304, 305, 306, 307, 308
          ),
          hotwire: exclude,
          reason: "Included lines hold focus and pending moves, derive the visible board, and sync fetch, drag, and keyboard into that state. JSX, route helpers, and the load-error string are excluded. Hotwire does not run this file.",
          borderline: true
        ),
        "frontend/board.css" => entry(
          sha256: "e372aff4e95494b9ec2729c64af1968ea82c24cf34db649875496c45ca9a5e5d",
          react: exclude,
          hotwire: exclude,
          reason: "CSS."
        ),
        "frontend/boardModel.ts" => entry(
          sha256: "fc344fb360062de9f9252e0246b7998d8240290375130fcb5641bb0ac22d720e",
          react: include_all,
          hotwire: exclude,
          reason: "Derives focus movement, planned moves, and the board after a move. Hotwire does not run it."
        ),
        "frontend/drag.ts" => entry(
          sha256: "bddc848c42797260f0d156e15fcb87a55b31b576e5faaba9d01eb1f82e787bb2",
          react: except(47, 61, 70, 87),
          hotwire: exclude,
          reason: "Holds the in-progress drag and the drop index. The excluded lines only toggle the dragging class. Hotwire does not run it.",
          borderline: true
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
        "frontend/order.test.ts" => entry(
          sha256: "0e13a740f53c58f680f458bcae9dc3388308747a4ad4af6e39712c21c112db1c",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/state.test.ts" => entry(
          sha256: "22c59b7286bd1bac3453186bbd9c24009f575e8e76f6ef5ce248587c0d4fbf88",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/state.ts" => entry(
          sha256: "2d7d16fe261e56d34430b12e6a44b7cce971b03eebbdaafd8d06bf991f8f5cbd",
          react: include_all,
          hotwire: exclude,
          reason: "Holds and derives the React board, focus, selection, pending moves, rollback, and drag order."
        ),
        "frontend/types.ts" => entry(
          sha256: "f445acc0131e7ef292a3da52cfcbdc7cd798a8ca1f55c08c71b50f42e9cef9d8",
          react: exclude,
          hotwire: exclude,
          reason: "Type declarations. They do not hold, derive, or sync state.",
          borderline: true
        ),
        "app/views/hotwire/boards/_board.html.erb" => entry(
          sha256: "6bd43f12f88823a2a992d488cbd8f0cebb9835bc5b78d4d1df362663c18d6c3d",
          react: exclude,
          hotwire: lines(1, 2, 8, 13, 18),
          reason: "Derives the focused card, whether detail is open, autofocus, and the focused attribute. The card markup and the constant selected flag are not counted. React does not render this partial.",
          borderline: true
        ),
        "app/views/hotwire/boards/show.html.erb" => entry(
          sha256: "ee8744e44084c6cce69cdbe4af9aa225e104ec38d3bda459f6ca6b31816b86bf",
          react: exclude,
          hotwire: lines(13, 18),
          reason: "Passes the focused card and the open card into the board, and branches on the open card. The dialog markup is not counted. React does not render this view.",
          borderline: true
        ),
        "app/views/layouts/application.html.erb" => entry(
          sha256: "9528be0d4a518da315997110f01725a960bb04eb89da22f34877c456c3dda6b8",
          react: exclude,
          hotwire: exclude,
          reason: "Layout markup."
        ),
        "app/views/layouts/hotwire.html.erb" => entry(
          sha256: "f4cc1c7539cbda9ee8128d94bf91b1743b5b58dcd1c645bb7442cc0d8866e37c",
          react: exclude,
          hotwire: exclude,
          reason: "Layout markup and asset tags."
        ),
        "app/views/layouts/react.html.erb" => entry(
          sha256: "bca15902df22b45f1da43bb8049dd6649468531091b098e1ed6cc774b1f2339e",
          react: exclude,
          hotwire: exclude,
          reason: "Layout markup and asset tags."
        ),
        "app/views/react/show.html.erb" => entry(
          sha256: "2873cbefe5c2b785808c7f0e9f1ebe16666b6b40f82f4e2aa169cc89964f34f5",
          react: exclude,
          hotwire: exclude,
          reason: "Render mount."
        )
      }
    end
  end
end
