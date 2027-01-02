# frozen_string_literal: true

module Scorecard
  module StateLinesRule
    TEXT = "Count non-blank, non-comment source lines whose job is holding, deriving, or syncing board state. " \
      "On the client, count selection, focus, pending optimistic moves, rollback, and in-progress drag order. " \
      "On the server, count code that computes and persists card order, and code that builds the board payload the UI uses. " \
      "Do not count render markup, CSS, tests, seeds, or route wiring. " \
      "Both apps count the server code that builds the board state the UI shows. React counts the JSON payload builders. Hotwire counts the ERB lines that derive focus, autofocus, and the open card, not the surrounding markup. " \
      "Lines that only paint a lifted card, a dragging class, or a placeholder size are not counted. " \
      "Round-two files with a canvas path segment are skipped entirely. " \
      "Round-three files with a properties path segment are skipped entirely. " \
      "Each remaining scanned source file is locked to the bytes this rule names. " \
      "A whole-file include counts every code line in that file. " \
      "A line include counts only the listed code lines. " \
      "If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured."

    CANVAS_TEXT = "Count non-blank, non-comment source lines whose job is holding, deriving, or syncing canvas state. " \
      "On the client, count selection, camera, gesture state (in-progress move, resize, marquee, create), pending optimistic saves, rollback, undo/redo history, and derived panel state that is not plain render markup. " \
      "On the server, count code that computes and persists shape geometry and z-order, and code that builds the document payload the UI uses. " \
      "Do not count render markup, CSS, tests, seeds, or route wiring. " \
      "Both apps count the server code that builds the document state the UI shows. React counts the JSON payload builders. Hotwire counts the ERB lines that pass save sequencing into the client, not the surrounding markup. " \
      "Lines that only paint selection attributes, resize handles, or a marquee box are not counted. " \
      "React canvas components use line excepts for JSX render markup and paint-only geometry derived immediately before it, " \
      "the same way Hotwire line excepts skip DOM paint inside Stimulus controllers. " \
      "Only files with a canvas path segment are scanned. " \
      "Each scanned source file is locked to the bytes this rule names. " \
      "A whole-file include counts every code line in that file. " \
      "A line include counts only the listed code lines. " \
      "If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured."

    PROPERTIES_TEXT = "Count non-blank, non-comment source lines in the compared panel code whose job is " \
      "subscribing to the store, deriving mixed/enable/visibility display state, holding field drafts, " \
      "or writing store actions from control events. " \
      "Scan only panel trees, symmetrically: React frontend/properties/** excluding tests; " \
      "Hotwire app/javascript/controllers/properties/** excluding tests, " \
      "app/views/hotwire/properties/**, and app/helpers/hotwire/properties_helper.rb; " \
      "Hotwire actions (hotwire-actions) app/javascript/controllers/properties_actions/** excluding tests, " \
      "app/views/hotwire/actions/properties/**, and app/helpers/hotwire/actions/properties_helper.rb when present. " \
      "Do not count the shared store module, the shared canvas renderer, Rails seed/boot, CSS, tests, or route wiring. " \
      "Do not count markup that only places data-testid hooks without conditional logic. " \
      "Exclude frontend/shared/properties/ entirely. " \
      "Control-list constants that only describe which controls to render " \
      "(align/distribute/constraint/text-align lists of test ids, labels, and option values) " \
      "are excluded on both sides; they describe markup, not state. " \
      "Key maps that translate field names to store keys (STORE_KEYS, CONSTRAINT_STORE_KEYS, and the like) still count as state wiring. " \
      "React panel components use line excepts for JSX render markup and attribute bindings; " \
      "Hotwire uses line excepts for the direct-equivalent DOM paint lines that set " \
      "input.value/disabled/checked/indeterminate/hidden or aria-pressed from already-derived display state. " \
      "Each scanned source file is locked to the bytes this rule names. " \
      "A whole-file include counts every code line in that file. " \
      "A line include counts only the listed code lines. " \
      "A line except skips listed paint/markup lines. " \
      "If a scanned file is missing from this rule, or a locked file's bytes changed, state_lines is not measured."

    SCAN_ROOTS = %w[frontend app/javascript app/models app/controllers app/views].freeze
    PROPERTIES_SCAN_ROOTS_REACT_HOTWIRE = %w[
      frontend/properties
      app/javascript/controllers/properties
      app/views/hotwire/properties
    ].freeze
    PROPERTIES_SCAN_ROOTS_ACTIONS = %w[
      app/javascript/controllers/properties_actions
      app/views/hotwire/actions/properties
    ].freeze
    PROPERTIES_SCAN_ROOTS = (
      PROPERTIES_SCAN_ROOTS_REACT_HOTWIRE + PROPERTIES_SCAN_ROOTS_ACTIONS
    ).freeze
    PROPERTIES_HELPERS_REACT_HOTWIRE = %w[
      app/helpers/hotwire/properties_helper.rb
    ].freeze
    PROPERTIES_HELPERS_ACTIONS = %w[
      app/helpers/hotwire/actions/properties_helper.rb
    ].freeze
    PROPERTIES_HELPERS = (
      PROPERTIES_HELPERS_REACT_HOTWIRE + PROPERTIES_HELPERS_ACTIONS
    ).freeze
    EXTENSIONS = %w[.rb .js .ts .tsx .css .erb].freeze

    CANVAS_PATH = %r{(?:\A|/)canvas(?:_controller)?(?:[./]|\z)}
    PROPERTIES_PATH = %r{(?:\A|/)properties(?:[./_]|\z)}

    module_function

    def files
      @files ||= build
    end

    def canvas_files
      @canvas_files ||= build_canvas
    end

    def properties_files
      @properties_files ||= build_properties
    end

    def canvas_path?(relative)
      CANVAS_PATH.match?(relative)
    end

    def properties_path?(relative)
      PROPERTIES_PATH.match?(relative) ||
        relative == "app/controllers/hotwire/actions.rb" ||
        relative.start_with?("app/controllers/hotwire/actions/")
    end

    def properties_panel_path?(relative)
      relative.start_with?("frontend/properties/") ||
        relative.start_with?("app/javascript/controllers/properties/") ||
        relative.start_with?("app/javascript/controllers/properties_actions/") ||
        relative.start_with?("app/views/hotwire/properties/") ||
        relative.start_with?("app/views/hotwire/actions/properties/") ||
        PROPERTIES_HELPERS.include?(relative)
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

    def entry(sha256:, react:, hotwire:, reason:, borderline: false, hotwire_actions: nil)
      {
        sha256: sha256,
        react: react,
        hotwire: hotwire,
        hotwire_actions: hotwire_actions.nil? ? exclude : hotwire_actions,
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
        "app/controllers/concerns/force_save_error.rb" => entry(
          sha256: "00a7779b2852adb598eb00d9140c1ead8264fe1cc5cc2270fce145f8a36e9bdb",
          react: exclude,
          hotwire: exclude,
          reason: "Test-only canvas save failure switch. It does not compute order or build the payload.",
          borderline: true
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
          sha256: "ffd21759bf7cb8bc0e121d2ba3078d9847c6cb8be6130543650819272e4f9576",
          react: exclude,
          hotwire: exclude,
          reason: "Stimulus controller loading. Board controllers only; canvas loads from its own entry."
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
    def build_canvas
      {
        "app/controllers/api/canvas.rb" => entry(
          sha256: "b7ea6797b2f7a5f9fde10a095dbcb1f2ced61958d3b796ed388bcdb678b9048d",
          react: exclude,
          hotwire: exclude,
          reason: "Empty namespace module."
        ),
        "app/controllers/api/canvas/documents_controller.rb" => entry(
          sha256: "cb04b0bf11371e514804fbc9baad4ef34fd6f816bd72df16873cb0750464d8ba",
          react: include_all,
          hotwire: exclude,
          reason: "Builds the JSON document payload React loads. Hotwire does not call it.",
          borderline: true
        ),
        "app/controllers/api/canvas/shapes_controller.rb" => entry(
          sha256: "231fefbd0c00b4d6c75bceb0ca40ba04f24814d94c8ff6cc95e85cb2ca26a6ab",
          react: include_all,
          hotwire: exclude,
          reason: "Persists shape updates and returns the document payload for a React save. Hotwire does not call it.",
          borderline: true
        ),
        "app/controllers/hotwire/canvas.rb" => entry(
          sha256: "396de47c62bda4ab72becf3e411ffd679c22d7beb8037aec36621711e7a45f38",
          react: exclude,
          hotwire: exclude,
          reason: "Empty namespace module."
        ),
        "app/controllers/hotwire/canvas/documents_controller.rb" => entry(
          sha256: "c3e72dd4065aff0713323ce48d180c5005e5f561aeb7bf78296af4288d13fb0e",
          react: exclude,
          hotwire: include_all,
          reason: "Loads the document and shapes Hotwire renders. React does not use this controller.",
          borderline: true
        ),
        "app/controllers/hotwire/canvas/shapes_controller.rb" => entry(
          sha256: "8e9747813a0b41ef754662881af88cb34fa69fcd59db447e0e4a999be44c5cce",
          react: exclude,
          hotwire: include_all,
          reason: "Persists a Hotwire save and returns save headers. React does not call it.",
          borderline: true
        ),
        "app/controllers/react/canvas_controller.rb" => entry(
          sha256: "2470599a04bca23fbf4eeee04f8ddaee95dad6fd14a3d77081ad16428ccf7e79",
          react: exclude,
          hotwire: exclude,
          reason: "Route target. The action does not build a payload."
        ),
        "app/controllers/test/canvas_controller.rb" => entry(
          sha256: "427fd642183062f36b5c5c41bbf556b47c2d9502f3716220b8ee6ea5300d18bd",
          react: exclude,
          hotwire: exclude,
          reason: "Test-only reset controller."
        ),
        "app/javascript/canvas.js" => entry(
          sha256: "6c774a1f442ccd034ea028546c90c8b7a51012f4b461fd7945749488b2ecac5d",
          react: exclude,
          hotwire: exclude,
          reason: "Stimulus registration boot."
        ),
        "app/javascript/controllers/canvas/camera_controller.js" => entry(
          sha256: "598e903e6fd65816707919d8ddb674e28c51cfcb4cb1b660bc401705be20265c",
          react: exclude,
          hotwire: except(91, 97, 101, 102, 103, 104),
          reason: "Holds Hotwire camera and pan gesture state. Excluded lines only apply the CSS transform or the panning class. React does not run it.",
          borderline: true
        ),
        "app/javascript/controllers/canvas/document_session.js" => entry(
          sha256: "55cc21901345018439cef466041cd5ee351e2460f41bcd41ae62f285a7d6c579",
          react: exclude,
          hotwire: include_all,
          reason: "Holds Hotwire pending saves, undo/redo, and rollback. React does not run it."
        ),
        "app/javascript/controllers/canvas/document_session.test.js" => entry(
          sha256: "8456ce49ae62b58d1665873fe636116e3e07e779d18ab96693ecfa25a5c4868a",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "app/javascript/controllers/canvas/geometry.js" => entry(
          sha256: "bdc78dd59ab088bf245af1e18d34b1d57775e8018af32249eb9d88e949870bad",
          react: exclude,
          hotwire: include_all,
          reason: "Derives Hotwire shape geometry, resize, and marquee hits. React does not run it."
        ),
        "app/javascript/controllers/canvas/layers_controller.js" => entry(
          sha256: "8828dff8a3b5457b571d91fcfd0ad6e04b0f3eec0d75165b61384d3eb6f476b8",
          react: exclude,
          hotwire: except(26),
          reason: "Syncs Hotwire layer rows with selection and document order. Excluded line only paints the selected attribute. React excludes LayersPanel markup entirely.",
          borderline: true
        ),
        "app/javascript/controllers/canvas/properties_controller.js" => entry(
          sha256: "e4489c843dbe53fd6eb38d6f0f6cac52ef09e12677e1fd459330c085d67be5de",
          react: exclude,
          hotwire: include_all,
          reason: "Holds Hotwire property draft state and commits edits into the selection controller. React does not run it.",
          borderline: true
        ),
        "app/javascript/controllers/canvas/selection_controller.js" => entry(
          sha256: "e77c2f27ed220c266e22ce9d0bf01d26642c1ba628c742a772fc0685d9a15641",
          react: exclude,
          hotwire: except(836, 837, 838, 839, 840, 841, 842, 843, 844, 845, 846, 854, 855, 856, 857, 858, 859, 860, 861, 862, 863, 864, 865, 866, 868, 869, 870, 871, 872, 873, 874, 875, 876, 877, 878, 879, 880, 881, 882, 883, 884, 885, 887, 888, 889, 890, 891, 892, 893, 894, 895, 897, 898, 899, 900, 901, 902, 903, 904, 905, 906, 907, 908, 910, 911, 912, 913, 914, 915, 916),
          reason: "Holds Hotwire selection, gestures, pending saves wiring, and undo. Excluded lines only paint selection attributes, handles, or the marquee box. React does not run it.",
          borderline: true
        ),
        "app/javascript/controllers/canvas/tools_controller.js" => entry(
          sha256: "d8368dd0eb0eb950f704f8fc5170184c6b0058b5af3f1d2989ac0b891d6fa989",
          react: exclude,
          hotwire: except(29),
          reason: "Holds Hotwire current tool state. Excluded line only toggles the active toolbar class. React excludes Toolbar markup.",
          borderline: true
        ),
        "app/models/canvas.rb" => entry(
          sha256: "5e67ec6d0ffd8999fb52107ddc8f3542d40923a745c6984925a41016c76d352b",
          react: exclude,
          hotwire: exclude,
          reason: "Empty namespace module."
        ),
        "app/models/canvas/document.rb" => entry(
          sha256: "241fb61ebe35287fbcd5a8f26ee27ea18890793369e88213313d6105ee65062e",
          react: lines(2, 4, 5, 6, 7, 8, 9, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25),
          hotwire: lines(2, 4, 5, 6, 7, 8, 9),
          reason: "The shapes association order is the z-order both UIs read. as_api_json builds the JSON payload React uses. Validations are excluded. Hotwire does not use as_api_json.",
          borderline: true
        ),
        "app/models/canvas/seed.rb" => entry(
          sha256: "13edcbdb021685f543183c2b8a544101d7831aa363d7c9cea9914c009982213f",
          react: exclude,
          hotwire: exclude,
          reason: "Seed data."
        ),
        "app/models/canvas/shape.rb" => entry(
          sha256: "d3a436db94a76fa9801e48fd299d67aa9598a90d8f626175f17e48a1bdbdc59c",
          react: lines(16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32),
          hotwire: lines(16, 17, 18),
          reason: "text_shape? gates geometry rules both UIs rely on. as_api_json builds the JSON shape payload React uses. Validations are excluded. Hotwire does not use as_api_json.",
          borderline: true
        ),
        "app/models/canvas/update_shapes.rb" => entry(
          sha256: "b21189da5f225fa395e85ec1ec063ca6ad9d186e35bdb74a99083c44b64e118f",
          react: include_all,
          hotwire: include_all,
          reason: "Computes and persists shape geometry, deletes, and save sequencing."
        ),
        "app/views/hotwire/canvas/documents/_layer_row.html.erb" => entry(
          sha256: "a55cc3cadc8b4832fd39a6b7caaf7f9b46f109c0199779d57783978f08ca9fa1",
          react: exclude,
          hotwire: exclude,
          reason: "Layer row markup."
        ),
        "app/views/hotwire/canvas/documents/_shape.html.erb" => entry(
          sha256: "ecb800eb9742950135d56dfb5457f9ca52e5c03af48151012add61607eb3892a",
          react: exclude,
          hotwire: exclude,
          reason: "Shape markup."
        ),
        "app/views/hotwire/canvas/documents/show.html.erb" => entry(
          sha256: "92192add2619d4e5fc8ab437615fe1fb4314f264843bdb63fe86bf0cf9f13b32",
          react: exclude,
          hotwire: lines(12, 13, 14),
          reason: "Passes save URL, save_seq, and save_epoch into the selection controller. Surrounding markup is not counted. React does not render this view.",
          borderline: true
        ),
        "app/views/layouts/hotwire/canvas.html.erb" => entry(
          sha256: "21efa73418274797310bdc6e7cfef0ab392f090fe36c3db51a2e5bf591d60069",
          react: exclude,
          hotwire: exclude,
          reason: "Layout markup and asset tags."
        ),
        "app/views/react/canvas/show.html.erb" => entry(
          sha256: "4c4bc98bbbbc199ef7e7a518757ef1effa7fde48db2947e5a67dd8272d143cee",
          react: exclude,
          hotwire: exclude,
          reason: "Render mount."
        ),
        "frontend/canvas/CanvasPage.tsx" => entry(
          sha256: "e5d11a2a7c6ffe1b296ea7c7bfde195c36dfefdefa2f6eaf12f0bec4ae2ed6dd",
          react: except(
            276, 277, 278, 279, 280, 285, 286, 287, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299,
            300, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 320,
            321, 322, 323, 324, 325, 326, 327, 328, 329, 330, 331, 332, 333, 334, 335
          ),
          hotwire: exclude,
          reason: "Holds React load, save, tool, and selection wiring, and syncs viewport commits into save state. JSX and the load-error markup are excluded. Hotwire does not run it.",
          borderline: true
        ),
        "frontend/canvas/CanvasViewport.tsx" => entry(
          sha256: "f92174c3a8d1a4931df15d83716c6fdee0a8d8754a3c909fddde70c5c31a3932",
          react: except(
            634, 635, 636, 637, 638, 639, 640, 641, 642, 644, 645, 646, 647, 648, 649, 651, 652, 653, 654, 655, 656,
            657, 658, 659, 660, 661, 662, 663, 664, 665, 666, 667, 668, 669, 670, 671, 672, 673, 674, 675, 676, 677, 678,
            679, 680, 681, 682, 683, 684, 685, 686, 687, 688, 689, 690, 691, 692, 693, 694, 695, 696, 697, 698, 699, 700,
            701, 702, 703, 704, 705, 706, 707
          ),
          hotwire: exclude,
          reason: "Holds React camera, selection, and in-progress gesture state. Excluded lines only derive marquee, create-preview, and handle geometry for paint, or JSX render markup. ShapeNode stays exclude. Hotwire does not run it.",
          borderline: true
        ),
        "frontend/canvas/LayersPanel.tsx" => entry(
          sha256: "3ecd1a6e02b1dda9c6bf289aaedb68cdbd1f3080a8ce6c71f58d8e8555301bbb",
          react: exclude,
          hotwire: exclude,
          reason: "Render markup for layer rows. Derived order lives in documentOps.",
          borderline: true
        ),
        "frontend/canvas/PropertiesPanel.tsx" => entry(
          sha256: "719f6eecb8b6c09ff97e26ab1741dfc522345b286a243898a00a68d2e7d81221",
          react: except(
            94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116,
            117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127
          ),
          hotwire: exclude,
          reason: "Holds React property draft and editing state and commits into document ops. JSX field markup is excluded. Hotwire does not run it.",
          borderline: true
        ),
        "frontend/canvas/ResizeHandles.tsx" => entry(
          sha256: "c0c508d62fa9b86780a3d48d5ee45225be465123b69b7913af0538ec4d5d07c1",
          react: exclude,
          hotwire: exclude,
          reason: "Resize handle markup."
        ),
        "frontend/canvas/ShapeNode.tsx" => entry(
          sha256: "d2a3c9c01c1253c6b047500ffdd7240d50501179972cf04a77f4685403c4fed2",
          react: exclude,
          hotwire: exclude,
          reason: "Shape render markup."
        ),
        "frontend/canvas/Toolbar.tsx" => entry(
          sha256: "c0d9e163840e97fe32b4568e88bedafc47022424386306920ac1251d4c47d837",
          react: exclude,
          hotwire: exclude,
          reason: "Toolbar markup and click wiring."
        ),
        "frontend/canvas/api.test.ts" => entry(
          sha256: "eb408e61378f6e5a5534a75ecf89f2943d6b727624f1a84eb0f437dc788b014e",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/canvas/api.ts" => entry(
          sha256: "7bc2c257778c9714616cf463897676a04462ade20de7e40919e7c307e0e56c95",
          react: include_all,
          hotwire: exclude,
          reason: "Parses the JSON document, fetches it, and posts shape saves. Hotwire does not run it.",
          borderline: true
        ),
        "frontend/canvas/camera.test.ts" => entry(
          sha256: "66acde34c39647d568e0bfa1d8bb435ba05e306b73cf81696f90cc55877d222f",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/canvas/camera.ts" => entry(
          sha256: "969c0f9e43eb1d5e15667526041ec2477c9532725d8116341d24f9baedd5e07f",
          react: include_all,
          hotwire: exclude,
          reason: "Holds and derives React camera pan and zoom. Hotwire does not run it."
        ),
        "frontend/canvas/canvas.css" => entry(
          sha256: "a27ba58a7f633d9e11e8035ae6374e4f98abaf57393199de516db1c7027c2a8c",
          react: exclude,
          hotwire: exclude,
          reason: "CSS."
        ),
        "frontend/canvas/canvas.tsx" => entry(
          sha256: "a3d0f25339b12b4123e457f275e8df3aa04c57b37052ce828dfd3d1a57ea53b3",
          react: exclude,
          hotwire: exclude,
          reason: "Render mount."
        ),
        "frontend/canvas/documentOps.test.ts" => entry(
          sha256: "a996871ac218c6c92fe7ff5d6cdb37c3c9bd628d796af40d720555b528552649",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/canvas/documentOps.ts" => entry(
          sha256: "cacb835c48025e09670ca3cf12446b6b900a396b7aa18489828466b4e39ca472",
          react: include_all,
          hotwire: exclude,
          reason: "Derives z-order, duplicate, delete, create, and property edits. Hotwire does not run it."
        ),
        "frontend/canvas/geometry.test.ts" => entry(
          sha256: "3442639ff34ebb7f09203158aa93e163335aaf1429cf196581696097797fc384",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/canvas/geometry.ts" => entry(
          sha256: "e98180901c35ebc96dfdb3fcb7e3230d1a85a1c37e57aa8dd370bed027949d1b",
          react: include_all,
          hotwire: exclude,
          reason: "Derives move, resize, and nudge geometry and in-progress gesture overlays. Hotwire does not run it."
        ),
        "frontend/canvas/render.test.ts" => entry(
          sha256: "4104ba857e16401a70b1bbb9208d2882fc54f071b0a7d77f3a9ab388fa6d7b42",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/canvas/saveState.test.ts" => entry(
          sha256: "a1cf915c348d4dda23f19de2cec92996201510e84365f96678bbf7f681c4b5f8",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/canvas/saveState.ts" => entry(
          sha256: "d43c035ed842de038e6cf1411df818b121b3a4eda6aaf29ddd16761702164991",
          react: include_all,
          hotwire: exclude,
          reason: "Holds React pending saves, undo/redo, rollback, and visible document derivation. Hotwire does not run it."
        ),
        "frontend/canvas/selection.test.ts" => entry(
          sha256: "39a088f940eb8cd672550c2148b317108c0372d689014eaa74fde917880d1a11",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/canvas/selection.ts" => entry(
          sha256: "4b1b7ac56376683595815dbbdd82fc800a0bfcfd1251d98ef95f3b6018acc572",
          react: include_all,
          hotwire: exclude,
          reason: "Holds and derives React selection and marquee hits. Hotwire does not run it."
        ),
        "frontend/canvas/types.ts" => entry(
          sha256: "37ed6eddd06211edd9ffc32f0010304cde428f4d57dcc56b9ad76e0cef3a4f24",
          react: exclude,
          hotwire: exclude,
          reason: "Type declarations. They do not hold, derive, or sync state.",
          borderline: true
        )
      }
    end

    def build_properties
      {
        "frontend/properties/ConstraintToggle.tsx" => entry(
          sha256: "f514b1e66d32bdae9d2c8fd468319176d5c98b9edac208554d9221477ca0a4da",
          react: include_all,
          hotwire: exclude,
          reason: "Holds React constraint mixed/indeterminate display sync and writes setProperty from the control. Hotwire does not run it."
        ),
        "frontend/properties/FontWeightField.tsx" => entry(
          sha256: "81bd4af3984d7514f6b5559ca1b32da21c5224d6f5d13df23bc03d70e7e5ad96",
          react: include_all,
          hotwire: exclude,
          reason: "Holds React font-weight commit and focus return. Hotwire does not run it."
        ),
        "frontend/properties/PropertiesPanel.tsx" => entry(
          sha256: "8a208e1166d8dd01fd7cd8267fa75e5f99aff9036b5a8308c5ac8af47608626a",
          react: except(
            17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34,
            36, 37, 38, 39, 40, 41, 42, 43, 44,
            54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80,
            81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105,
            106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126,
            127, 128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147,
            148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168,
            169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189,
            190, 191, 192, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210,
            211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225
          ),
          hotwire: exclude,
          reason: "Holds React store subscription wiring and derived view calls. ALIGN_DISTRIBUTE_ACTIONS/TEXT_ALIGN_ACTIONS control-list constants and JSX render markup/attribute bindings are excepted (markup, not state). Hotwire excludes the same class of lists and DOM paint. Hotwire does not run it.",
          borderline: true
        ),
        "frontend/properties/PropertyField.tsx" => entry(
          sha256: "3e861e8d1ea26a59bfe1db461b2cd41765a9438b722b0dd98c441a4f69c31e26",
          react: include_all,
          hotwire: exclude,
          reason: "Holds React field drafts and commits setProperty on Enter/blur. Hotwire does not run it."
        ),
        "frontend/properties/mount.tsx" => entry(
          sha256: "cf2aa2b54bc9dfba9b84ef86cffcedc13b622d6d1d717667a80d8d146f6d3f24",
          react: exclude,
          hotwire: exclude,
          reason: "Boots the shared canvas and mounts the React root. Route and host wiring, not panel state logic.",
          borderline: true
        ),
        "frontend/properties/panel.css" => entry(
          sha256: "13438b29124743bf1688f4f8fcb298dd0f9cd81fea37437d875bb23ad96af1b3",
          react: exclude,
          hotwire: exclude,
          reason: "CSS."
        ),
        "frontend/properties/react.ts" => entry(
          sha256: "6473d4d783d975d4b2a8c937a2e726d41d6aa21e7b23664dae97c61677bc37af",
          react: exclude,
          hotwire: exclude,
          reason: "Vite entry re-export."
        ),
        "frontend/properties/selectionView.test.ts" => entry(
          sha256: "0bc3e7d4afd5d63ba5e5d6189fc38164235362638e827235bd18c820676930cf",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "frontend/properties/selectionView.ts" => entry(
          sha256: "1090356395745def71f47f17e811d32a041dafa2e8af22481b6143d4de7a8ad5",
          react: except(
            60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80,
            81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102
          ),
          hotwire: exclude,
          reason: "Derives React mixed/enable/visibility display state from the store. CONSTRAINT_FIELDS control-list constants are excepted (markup descriptors; Hotwire excludes the same class of lists). Hotwire does not run it."
        ),
        "frontend/properties/shared-properties.d.ts" => entry(
          sha256: "290989191c6be9629c561deb8cf92eff36b5273b9d25c715786865e0d8ed3527",
          react: exclude,
          hotwire: exclude,
          reason: "Type declarations."
        ),
        "frontend/properties/usePropertiesStore.ts" => entry(
          sha256: "f9040d228c857bb3b9a7a20ad4633b649b0f0f1fc09c89fc122d51f2017c5561",
          react: include_all,
          hotwire: exclude,
          reason: "Subscribes React to the shared store via useSyncExternalStore. Hotwire does not run it."
        ),
        "app/javascript/controllers/properties/display.js" => entry(
          sha256: "21a15a675b51cea8b6c31dafc4e65fcef478bf818f3146edf0c8d4cb05e56a26",
          react: exclude,
          hotwire: except(30, 32, 33, 34, 35, 37),
          reason: "Derives Hotwire mixed/enable/visibility display state from the store. ALIGN_EDGES/DISTRIBUTE_AXES/TEXT_ALIGNS control-list constants are excepted (markup, not state); STORE_KEYS maps still count. React does not run it."
        ),
        "app/javascript/controllers/properties/display.test.js" => entry(
          sha256: "3cdc1964c07e4c6d4c7790961a293175d8cb76e54705f7e498847dfd80407179",
          react: exclude,
          hotwire: exclude,
          reason: "Test."
        ),
        "app/javascript/controllers/properties/fields_controller.js" => entry(
          sha256: "b718f4cffdce94479ccad316435640ad844db1b747aad00b1e20c3f49d891055",
          react: exclude,
          hotwire: except(275, 276, 278, 279, 282, 288, 289, 290, 291, 292, 296, 299, 303, 307, 308, 309),
          reason: "Subscribes Hotwire to the store, holds field drafts, and writes store actions from control events. DOM paint lines that set input.value/disabled/checked/indeterminate/hidden or aria-pressed from derived display (direct equivalent of React JSX attribute bindings) are excepted. React does not run it."
        ),
        "app/javascript/controllers/properties/mount_controller.js" => entry(
          sha256: "d8d14b59720cd5420de6764ca877cacc2f24ed85c4cffc6cc7388b7780bddb07",
          react: exclude,
          hotwire: exclude,
          reason: "Boots the shared canvas host. Shared plumbing wiring, not panel state logic.",
          borderline: true
        ),
        "app/views/hotwire/properties/_panel.html.erb" => entry(
          sha256: "29a4570661eeacca11c683d8e7be762e02e6742024aa1afccdcd475b1fd25c6d",
          react: exclude,
          hotwire: exclude,
          reason: "Markup that places data-testid hooks without panel state/update logic.",
          borderline: true
        ),
        "app/views/hotwire/properties/documents/show.html.erb" => entry(
          sha256: "b3d7c505709ff1957d391ac65bc34a0cefefae3a2a4ffd40338d5089a49a8e23",
          react: exclude,
          hotwire: exclude,
          reason: "Page shell and hydrate JSON. Route wiring."
        ),
        "app/helpers/hotwire/properties_helper.rb" => entry(
          sha256: "5e9a474bfb302f490fa8ee00b4da3bb5a5c99af8a69c2816bda6d48b3e2253a2",
          react: exclude,
          hotwire: exclude,
          reason: "Control-list constants that only feed markup loops (align/distribute/constraint/text-align). Same class as React ALIGN_DISTRIBUTE_ACTIONS/TEXT_ALIGN_ACTIONS/CONSTRAINT_FIELDS; excluded on both sides.",
          borderline: true
        ),
        "app/javascript/controllers/properties_actions/display.js" => entry(
          sha256: "f17e3598a70dd0ad4297bbf060b07d9c544eea1a307bb9e0227f674ed3b86b55",
          react: exclude,
          hotwire: exclude,
          hotwire_actions: include_all,
          reason: "Derives hotwire-actions mixed/enable/visibility display state from the store. Control-list constants live in the helper/markup under data-action, so this file has no ALIGN/DISTRIBUTE/TEXT list excepts. React and Hotwire do not run it."
        ),
        "app/javascript/controllers/properties_actions/display.test.js" => entry(
          sha256: "3cdc1964c07e4c6d4c7790961a293175d8cb76e54705f7e498847dfd80407179",
          react: exclude,
          hotwire: exclude,
          hotwire_actions: exclude,
          reason: "Test."
        ),
        "app/javascript/controllers/properties_actions/fields_controller.js" => entry(
          sha256: "7fb2e38c5b6b411c529be61fa1b7804952685288d019d86a10ec15f49c982168",
          react: exclude,
          hotwire: exclude,
          hotwire_actions: except(178, 179, 181, 182, 185, 193, 194, 195, 196, 197, 201, 204, 208, 212, 213, 214),
          reason: "Subscribes hotwire-actions to the store, holds field drafts, and writes store actions from data-action handlers. DOM paint lines that set input.value/disabled/checked/indeterminate/hidden or aria-pressed from derived display are excepted. React and Hotwire do not run it."
        ),
        "app/javascript/controllers/properties_actions/mount_controller.js" => entry(
          sha256: "d8d14b59720cd5420de6764ca877cacc2f24ed85c4cffc6cc7388b7780bddb07",
          react: exclude,
          hotwire: exclude,
          hotwire_actions: exclude,
          reason: "Boots the shared canvas host for the actions variant. Shared plumbing wiring, not panel state logic.",
          borderline: true
        ),
        "app/views/hotwire/actions/properties/_panel.html.erb" => entry(
          sha256: "e46ce085fcd4e6bb5bb7e64ed0ca22bd6187480f7b9a6a27de3b85e1d3e4b1ce",
          react: exclude,
          hotwire: exclude,
          hotwire_actions: exclude,
          reason: "Markup that places data-testid hooks and Stimulus data-action/target/param bindings without panel state/update logic.",
          borderline: true
        ),
        "app/views/hotwire/actions/properties/documents/show.html.erb" => entry(
          sha256: "09df5f0877990326b5bdbf49fa738f52b146e78cdfa19dbd4134e8bab1157f03",
          react: exclude,
          hotwire: exclude,
          hotwire_actions: exclude,
          reason: "Page shell and hydrate JSON for the actions variant. Route wiring."
        ),
        "app/helpers/hotwire/actions/properties_helper.rb" => entry(
          sha256: "1f6f89f74d965a4ab10210fbe8fa3e2f15b447fa20a7483d3d71a9e0a14def69",
          react: exclude,
          hotwire: exclude,
          hotwire_actions: exclude,
          reason: "Control-list constants and shared data-action strings that only feed markup loops (geometry/appearance/align/distribute/constraint/text-align/field actions). Same class as Hotwire PropertiesHelper lists; excluded on both sides.",
          borderline: true
        )
      }
    end
  end
end
