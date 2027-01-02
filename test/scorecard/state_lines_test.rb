# frozen_string_literal: true

require "test_helper"
require_relative "../../lib/scorecard/state_lines"

class ScorecardStateLinesTest < ActiveSupport::TestCase
  test "react and hotwire source files are classified and counted" do
    %w[react hotwire].each do |app|
      result = Scorecard::StateLines.measure(app)

      assert_empty result.unclassified
      assert_empty result.mismatched
      assert_empty result.invalid_lines
      assert_kind_of Integer, result.value
      assert_operator result.value, :>, 0
    end
  end

  test "canvas and properties paths are skipped and board paths are not" do
    rule = Scorecard::StateLinesRule
    %w[
      frontend/canvas/camera.ts
      app/models/canvas.rb
      app/controllers/react/canvas_controller.rb
      app/views/react/canvas/show.html.erb
      app/javascript/canvas.js
      app/javascript/controllers/canvas/camera_controller.js
      app/javascript/controllers/canvas/selection_controller.js
      app/javascript/controllers/canvas/tools_controller.js
      app/javascript/controllers/canvas/layers_controller.js
      app/javascript/controllers/canvas/properties_controller.js
      app/javascript/controllers/canvas/geometry.js
      app/controllers/hotwire/canvas.rb
      app/controllers/hotwire/canvas/documents_controller.rb
      app/views/hotwire/canvas/documents/show.html.erb
      app/views/hotwire/canvas/documents/_shape.html.erb
      app/views/hotwire/canvas/documents/_layer_row.html.erb
      app/views/layouts/hotwire/canvas.html.erb
    ].each { |path| assert rule.canvas_path?(path), path }
    %w[
      frontend/shared/properties/store.js
      frontend/shared/properties/renderer.js
      frontend/shared/properties_store.test.js
      frontend/properties/react.ts
      app/javascript/properties.js
      app/javascript/controllers/properties/fields_controller.js
      app/assets/stylesheets/properties.css
      app/models/properties.rb
      app/models/properties/document.rb
      app/controllers/react/properties_controller.rb
      app/controllers/hotwire/properties.rb
      app/controllers/hotwire/properties/documents_controller.rb
      app/views/react/properties/show.html.erb
      app/views/hotwire/properties/documents/show.html.erb
      app/views/layouts/hotwire/properties.html.erb
    ].each { |path| assert rule.properties_path?(path), path }
    rule.files.each_key do |path|
      assert_not rule.canvas_path?(path), path
      assert_not rule.properties_path?(path), path
    end
  end

  test "board totals stay at the locked round-one counts" do
    assert_equal 795, Scorecard::StateLines.measure("react").value
    assert_equal 573, Scorecard::StateLines.measure("hotwire").value
  end
end
