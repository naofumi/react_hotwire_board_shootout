# frozen_string_literal: true

require "test_helper"
require_relative "../../lib/scorecard/properties_state_lines"
require_relative "../../lib/scorecard/state_lines"

class ScorecardPropertiesStateLinesTest < ActiveSupport::TestCase
  test "properties files are classified and counted for both apps" do
    %w[react hotwire].each do |app|
      result = Scorecard::PropertiesStateLines.measure(app)

      assert_empty result.unclassified, result.unclassified.inspect
      assert_empty result.mismatched, result.mismatched.inspect
      assert_empty result.invalid_lines, result.invalid_lines.inspect
      assert_kind_of Integer, result.value
      assert_operator result.value, :>, 0
    end
  end

  test "board and canvas counts stay locked while properties paths are counted separately" do
    board_react = Scorecard::StateLines.measure("react")
    board_hotwire = Scorecard::StateLines.measure("hotwire")

    assert_equal 795, board_react.value
    assert_equal 573, board_hotwire.value

    properties_react = Scorecard::PropertiesStateLines.measure("react")
    properties_hotwire = Scorecard::PropertiesStateLines.measure("hotwire")

    assert_operator properties_react.value, :>, 0
    assert_operator properties_hotwire.value, :>, 0
    assert_includes properties_react.counted.map(&:first), "frontend/properties/selectionView.ts"
    assert_includes properties_hotwire.counted.map(&:first), "app/javascript/controllers/properties/fields_controller.js"
    refute_includes properties_react.counted.map(&:first), "frontend/shared/properties/store.js"
    refute_includes properties_hotwire.counted.map(&:first), "frontend/shared/properties/store.js"
  end

  test "every scanned properties panel path is locked in the properties rule" do
    scanned = Scorecard::PropertiesStateLines.scan(Dir.pwd).map { |path| path.delete_prefix("#{Dir.pwd}/") }
    locked = Scorecard::StateLinesRule.properties_files.keys.sort

    assert_equal locked, scanned
  end
end
