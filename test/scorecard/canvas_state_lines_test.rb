# frozen_string_literal: true

require "test_helper"
require_relative "../../lib/scorecard/canvas_state_lines"
require_relative "../../lib/scorecard/state_lines"

class ScorecardCanvasStateLinesTest < ActiveSupport::TestCase
  test "canvas files are classified and counted for both apps" do
    %w[react hotwire].each do |app|
      result = Scorecard::CanvasStateLines.measure(app)

      assert_empty result.unclassified
      assert_empty result.mismatched
      assert_empty result.invalid_lines
      assert_kind_of Integer, result.value
      assert_operator result.value, :>, 0
    end
  end

  test "board counts stay locked while canvas paths are counted separately" do
    board_react = Scorecard::StateLines.measure("react")
    board_hotwire = Scorecard::StateLines.measure("hotwire")

    assert_equal 795, board_react.value
    assert_equal 573, board_hotwire.value

    canvas_react = Scorecard::CanvasStateLines.measure("react")
    canvas_hotwire = Scorecard::CanvasStateLines.measure("hotwire")

    assert_equal 2122, canvas_react.value
    assert_equal 1852, canvas_hotwire.value
    refute_includes canvas_react.counted.map(&:first), "frontend/state.ts"
    assert_includes canvas_react.counted.map(&:first), "frontend/canvas/CanvasViewport.tsx"
    assert_includes canvas_react.counted.map(&:first), "frontend/canvas/CanvasPage.tsx"
    assert_includes canvas_react.counted.map(&:first), "frontend/canvas/PropertiesPanel.tsx"
    refute_includes canvas_react.counted.map(&:first), "frontend/canvas/ShapeNode.tsx"
  end

  test "every scanned canvas path is locked in the canvas rule" do
    scanned = Scorecard::CanvasStateLines.scan(Dir.pwd).map { |path| path.delete_prefix("#{Dir.pwd}/") }
    locked = Scorecard::StateLinesRule.canvas_files.keys.sort

    assert_equal locked, scanned
  end
end
