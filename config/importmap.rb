pin "application", preload: "application"
pin "canvas", preload: "canvas"
pin "properties", preload: "properties"
pin "properties_actions", preload: "properties_actions"
pin "@hotwired/turbo-rails", to: "turbo.min.js", preload: %w[application canvas properties properties_actions]
pin "@hotwired/stimulus", to: "stimulus.min.js", preload: %w[application canvas properties properties_actions]
pin "controllers/application", to: "controllers/application.js", preload: %w[application canvas properties properties_actions]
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
pin "controllers/properties/mount_controller", to: "controllers/properties/mount_controller.js", preload: "properties"
pin "controllers/properties/fields_controller", to: "controllers/properties/fields_controller.js", preload: "properties"
pin "controllers/properties/display", to: "controllers/properties/display.js", preload: "properties"
pin "controllers/properties_actions/mount_controller", to: "controllers/properties_actions/mount_controller.js", preload: "properties_actions"
pin "controllers/properties_actions/fields_controller", to: "controllers/properties_actions/fields_controller.js", preload: "properties_actions"
pin "controllers/properties_actions/display", to: "controllers/properties_actions/display.js", preload: "properties_actions"
# One shared source tree: frontend/shared/properties (also Vite-aliased as shared/properties).
pin_all_from Rails.root.join("frontend/shared/properties"), under: "shared/properties", preload: %w[properties properties_actions]
