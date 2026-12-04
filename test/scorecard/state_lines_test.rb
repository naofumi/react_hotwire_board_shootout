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
end
