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

  test "canvas paths are skipped and board paths are not" do
    rule = Scorecard::StateLinesRule
    %w[
      frontend/canvas/camera.ts
      app/models/canvas.rb
      app/controllers/react/canvas_controller.rb
      app/views/react/canvas/show.html.erb
    ].each { |path| assert rule.canvas_path?(path), path }
    rule.files.each_key { |path| assert_not rule.canvas_path?(path), path }
  end
end
