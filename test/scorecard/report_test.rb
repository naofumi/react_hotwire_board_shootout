# frozen_string_literal: true

require "test_helper"
require "bigdecimal"
require_relative "../../lib/scorecard/report"
require_relative "../../lib/scorecard/provenance"

class ScorecardReportTest < ActiveSupport::TestCase
  test "a dirty worktree hides measured values" do
    provenance = Scorecard::Provenance.new(
      "bin/scorecard state-lines --app=react",
      "a" * 40,
      "host=test uname=Linux",
      "dirty"
    )
    text = Scorecard::Report.present(provenance, [
      Scorecard::Report::Row.new(key: "state_lines", value: 10, measured: true),
      Scorecard::Report::Row.new(key: "rule", value: "count source lines", measured: false)
    ])

    assert_includes text, "state_lines: not measured"
    assert_includes text, "rule: count source lines"
    refute_includes text, "state_lines: 10"
  end

  test "a bigdecimal is printed without a rounded fixed scale" do
    provenance = Scorecard::Provenance.new("bin/scorecard latency --app=react --runs=20", "b" * 40, "host=test uname=Linux", "clean")
    text = Scorecard::Report.present(provenance, [
      Scorecard::Report::Row.new(key: "open card detail median ms", value: BigDecimal("10.5"), measured: true)
    ])

    assert_includes text, "open card detail median ms: 10.5"
  end

  test "a float is refused" do
    assert_raises(Scorecard::Error) { Scorecard::Report.format_value(1.5) }
  end

  test "the cpu throttle rate is written down before a latency run" do
    assert_equal "1\n", File.read(File.expand_path("../../scorecard/cpu_throttle_rate", __dir__))
  end
end
