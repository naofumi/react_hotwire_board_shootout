# frozen_string_literal: true

require "test_helper"
require "base64"
require "bigdecimal"
require_relative "../../lib/scorecard/canvas_interactions"

class ScorecardCanvasInteractionsTest < ActiveSupport::TestCase
  test "latency rows need a full sample set before printing a median" do
    payload = {
      "definitions" => {
        "pointer-up to saved" => { "start" => "pointerup", "end" => "save rAF" },
        "drag-move one shape" => { "start" => "pointerup", "end" => "prop-x" },
        "undo one step" => { "start" => "undo", "end" => "prop-x" },
        "commit a property edit" => { "start" => "enter", "end" => "shape x" }
      },
      "cpu_throttle_rate" => 1,
      "interactions" => {
        "pointer-up to saved" => { "failures" => 0, "samples_ms" => %w[1 2 3] },
        "drag-move one shape" => { "failures" => 1, "samples_ms" => [] },
        "undo one step" => { "failures" => 0, "samples_ms" => %w[4 5 6] },
        "commit a property edit" => { "failures" => 0, "samples_ms" => %w[7 8 9] }
      }
    }

    rows = Scorecard::CanvasInteractions.latency_rows(payload, 3)
    by_key = rows.to_h { |row| [ row.key, row.value ] }

    assert_equal BigDecimal("2"), by_key["pointer-up to saved median ms"]
    assert_nil by_key["drag-move one shape median ms"]
    assert_equal 1, by_key["drag-move one shape failures"]
  end

  test "frame rows pool every delta from completed runs" do
    samples = (1..20).map(&:to_s)
    payload = {
      "definitions" => { "frame deltas" => "raf deltas" },
      "shapes" => 500,
      "cpu_throttle_rate" => 4,
      "interactions" => {
        "frame deltas" => {
          "ok" => true,
          "failures" => 0,
          "runs_completed" => 3,
          "samples_ms" => samples
        }
      }
    }

    rows = Scorecard::CanvasInteractions.frames_rows(payload, 3)
    by_key = rows.to_h { |row| [ row.key, row.value ] }

    assert_equal BigDecimal("10.5"), by_key["frame median ms"]
    assert_equal BigDecimal("19"), by_key["frame p95 ms"]
    assert_equal BigDecimal("20"), by_key["frame max ms"]
    assert_equal 0, by_key["frame slow (>20ms) count"]
    assert_equal 20, by_key["frame samples"]
  end

  test "frame rows count deltas above 20ms as slow" do
    payload = {
      "definitions" => { "frame deltas" => "raf deltas" },
      "shapes" => 1,
      "cpu_throttle_rate" => 1,
      "interactions" => {
        "frame deltas" => {
          "ok" => true,
          "failures" => 0,
          "runs_completed" => 1,
          "samples_ms" => %w[8 16 21 40]
        }
      }
    }

    by_key = Scorecard::CanvasInteractions.frames_rows(payload, 1).to_h { |row| [ row.key, row.value ] }
    assert_equal BigDecimal("40"), by_key["frame max ms"]
    assert_equal 2, by_key["frame slow (>20ms) count"]
  end

  test "html rows sum gzip sizes for ok interactions only" do
    empty = Base64.strict_encode64("")
    payload = {
      "interactions" => {
        "drag-move one shape" => {
          "ok" => true,
          "failures" => 0,
          "html" => [ { "url" => "http://example/shapes", "status" => 200, "body_base64" => empty } ]
        },
        "drag-move fifty selected shapes" => { "ok" => false, "failures" => 1, "html" => [] },
        "resize one shape" => { "ok" => true, "failures" => 0, "html" => [] },
        "undo one step" => { "ok" => true, "failures" => 0, "html" => [] },
        "commit a property edit" => { "ok" => true, "failures" => 0, "html" => [] }
      }
    }

    rows = Scorecard::CanvasInteractions.html_rows(payload)
    by_key = rows.to_h { |row| [ row.key, row.value ] }

    assert_kind_of Integer, by_key["drag-move one shape html gzip bytes"]
    assert_nil by_key["drag-move fifty selected shapes html gzip bytes"]
    assert_equal 1, by_key["drag-move fifty selected shapes html failures"]
  end
end
