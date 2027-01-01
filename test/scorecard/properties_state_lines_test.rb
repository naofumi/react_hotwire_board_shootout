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
      assert_operator Scorecard::PropertiesStateLines.panel_code_lines(app), :>, result.value
    end
  end

  test "hotwire-actions panel trees classify with state lines" do
    result = Scorecard::PropertiesStateLines.measure("hotwire-actions")

    assert_empty result.unclassified, result.unclassified.inspect
    assert_empty result.mismatched, result.mismatched.inspect
    assert_empty result.invalid_lines, result.invalid_lines.inspect
    assert_kind_of Integer, result.value
    assert_operator result.value, :>, 0
    assert_includes result.counted.map(&:first), "app/javascript/controllers/properties_actions/fields_controller.js"
    assert_includes(
      Scorecard::PropertiesStateLines.panel_code_paths("hotwire-actions").map { |path| path.delete_prefix("#{Dir.pwd}/") },
      "app/views/hotwire/actions/properties/_panel.html.erb"
    )
    assert_includes(
      Scorecard::PropertiesStateLines.panel_code_paths("hotwire-actions").map { |path| path.delete_prefix("#{Dir.pwd}/") },
      "app/helpers/hotwire/actions/properties_helper.rb"
    )
  end

  test "board and canvas counts stay locked while properties paths are counted separately" do
    board_react = Scorecard::StateLines.measure("react")
    board_hotwire = Scorecard::StateLines.measure("hotwire")

    assert_equal 795, board_react.value
    assert_equal 573, board_hotwire.value

    properties_react = Scorecard::PropertiesStateLines.measure("react")
    properties_hotwire = Scorecard::PropertiesStateLines.measure("hotwire")
    properties_actions = Scorecard::PropertiesStateLines.measure("hotwire-actions")

    assert_operator properties_react.value, :>, 0
    assert_operator properties_hotwire.value, :>, 0
    assert_operator properties_actions.value, :>, 0
    assert_includes properties_react.counted.map(&:first), "frontend/properties/selectionView.ts"
    assert_includes properties_hotwire.counted.map(&:first), "app/javascript/controllers/properties/fields_controller.js"
    assert_includes properties_actions.counted.map(&:first), "app/javascript/controllers/properties_actions/fields_controller.js"
    refute_includes properties_react.counted.map(&:first), "frontend/shared/properties/store.js"
    refute_includes properties_hotwire.counted.map(&:first), "frontend/shared/properties/store.js"
    refute_includes properties_actions.counted.map(&:first), "app/javascript/controllers/properties/fields_controller.js"
  end

  test "panel_code_lines trees omit mounts tests css and page shell" do
    react_paths = Scorecard::PropertiesStateLines.panel_code_paths("react").map { |path| path.delete_prefix("#{Dir.pwd}/") }
    hotwire_paths = Scorecard::PropertiesStateLines.panel_code_paths("hotwire").map { |path| path.delete_prefix("#{Dir.pwd}/") }
    actions_paths = Scorecard::PropertiesStateLines.panel_code_paths("hotwire-actions").map { |path| path.delete_prefix("#{Dir.pwd}/") }

    refute_includes react_paths, "frontend/properties/mount.tsx"
    refute_includes react_paths, "frontend/properties/react.ts"
    refute_includes react_paths, "frontend/properties/panel.css"
    refute_includes react_paths, "frontend/properties/selectionView.test.ts"
    refute_includes hotwire_paths, "app/javascript/controllers/properties/mount_controller.js"
    refute_includes hotwire_paths, "app/views/hotwire/properties/documents/show.html.erb"
    assert_includes hotwire_paths, "app/helpers/hotwire/properties_helper.rb"
    refute_includes actions_paths, "app/javascript/controllers/properties_actions/mount_controller.js"
    refute_includes actions_paths, "app/views/hotwire/actions/properties/documents/show.html.erb"
    refute_includes actions_paths, "app/javascript/controllers/properties/fields_controller.js"
  end

  test "every scanned properties panel path is locked in the properties rule" do
    scanned = Scorecard::PropertiesStateLines.scan(Dir.pwd).map { |path| path.delete_prefix("#{Dir.pwd}/") }
    locked = Scorecard::StateLinesRule.properties_files.keys.sort

    assert_equal locked, scanned
  end
end
