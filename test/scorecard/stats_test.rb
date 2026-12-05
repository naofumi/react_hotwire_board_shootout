# frozen_string_literal: true

require "test_helper"
require "bigdecimal"
require_relative "../../lib/scorecard/stats"

class ScorecardStatsTest < ActiveSupport::TestCase
  test "median of an even count is the mean of the two middle samples" do
    samples = (1..20).map { |number| BigDecimal(number) }

    assert_equal BigDecimal("10.5"), Scorecard::Stats.median(samples)
  end

  test "p95 is the nearest rank sample and not an interpolated value" do
    samples = (1..20).map { |number| BigDecimal(number) }

    assert_equal BigDecimal("19"), Scorecard::Stats.p95(samples)
  end
end
