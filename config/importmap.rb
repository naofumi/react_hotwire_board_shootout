pin "application", preload: "application"
pin "canvas", preload: "canvas"
pin "@hotwired/turbo-rails", to: "turbo.min.js", preload: %w[application canvas]
pin "@hotwired/stimulus", to: "stimulus.min.js", preload: %w[application canvas]
pin "@hotwired/stimulus-loading", to: "stimulus-loading.js", preload: "canvas"
pin "controllers/application", to: "controllers/application.js", preload: %w[application canvas]
pin "controllers/board_controller", to: "controllers/board_controller.js", preload: "application"
pin "controllers/card_detail_controller", to: "controllers/card_detail_controller.js", preload: "application"
pin "controllers", to: "controllers/index.js", preload: "application"
pin_all_from "app/javascript/controllers/canvas", under: "controllers/canvas", preload: "canvas"
