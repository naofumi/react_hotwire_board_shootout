pin "application", preload: "application"
pin "canvas", preload: "canvas"
pin "@hotwired/turbo-rails", to: "turbo.min.js", preload: %w[application canvas]
pin "@hotwired/stimulus", to: "stimulus.min.js", preload: %w[application canvas]
pin "controllers/application", to: "controllers/application.js", preload: %w[application canvas]
pin "controllers/board_controller", to: "controllers/board_controller.js", preload: "application"
pin "controllers/card_detail_controller", to: "controllers/card_detail_controller.js", preload: "application"
pin "controllers", to: "controllers/index.js", preload: "application"
pin "controllers/canvas/camera_controller", to: "controllers/canvas/camera_controller.js", preload: "canvas"
pin "controllers/canvas/selection_controller", to: "controllers/canvas/selection_controller.js", preload: "canvas"
pin "controllers/canvas/tools_controller", to: "controllers/canvas/tools_controller.js", preload: "canvas"
pin "controllers/canvas/layers_controller", to: "controllers/canvas/layers_controller.js", preload: "canvas"
pin "controllers/canvas/properties_controller", to: "controllers/canvas/properties_controller.js", preload: "canvas"
pin "controllers/canvas/geometry", to: "controllers/canvas/geometry.js", preload: "canvas"
pin "controllers/canvas/document_session", to: "controllers/canvas/document_session.js", preload: "canvas"
