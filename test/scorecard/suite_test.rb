# frozen_string_literal: true

require "test_helper"
require_relative "../../lib/scorecard/suite"

class ScorecardSuiteTest < ActiveSupport::TestCase
  test "a failed assertion is fail even when the suite expected it" do
    payload = {
      "suites" => [
        {
          "file" => "e2e/board.spec.ts",
          "specs" => [
            {
              "title" => "2. drag card to another column and persist across reload",
              "tests" => [
                {
                  "projectName" => "react",
                  "results" => [ { "status" => "failed" } ]
                }
              ]
            }
          ]
        }
      ]
    }

    assert_equal "fail", Scorecard::Suite.scenarios(payload, "react")["2"]
    assert_nil Scorecard::Suite.scenarios(payload, "react")["1"]
  end

  test "every passing attempt is pass" do
    payload = {
      "suites" => [
        {
          "file" => "e2e/board.spec.ts",
          "specs" => [
            {
              "title" => "1. seed renders four columns with seed card order",
              "tests" => [
                {
                  "projectName" => "hotwire",
                  "results" => [ { "status" => "passed" } ]
                }
              ]
            }
          ]
        }
      ]
    }

    assert_equal "pass", Scorecard::Suite.scenarios(payload, "hotwire")["1"]
  end

  test "9a and 9b are separate scenario rows" do
    payload = {
      "suites" => [
        {
          "file" => "e2e/board.spec.ts",
          "specs" => [
            {
              "title" => "9a. three in-flight moves all succeed and persist in order",
              "tests" => [
                {
                  "projectName" => "react",
                  "results" => [ { "status" => "passed" } ]
                }
              ]
            },
            {
              "title" => "9b. second in-flight move fails; later optimistic moves are dropped",
              "tests" => [
                {
                  "projectName" => "react",
                  "results" => [ { "status" => "failed" } ]
                }
              ]
            }
          ]
        }
      ]
    }

    found = Scorecard::Suite.scenarios(payload, "react")
    rows = Scorecard::Suite.scenario_rows(found, ids: %w[9a 9b])

    assert_equal "pass", found["9a"]
    assert_equal "fail", found["9b"]
    assert_nil found["9"]
    assert_equal [ "scenario 9a", "scenario 9b" ], rows.map(&:key)
  end

  test "file filter keeps board and canvas scenario ids apart" do
    payload = {
      "suites" => [
        {
          "file" => "e2e/board.spec.ts",
          "specs" => [
            {
              "title" => "5. keyboard-move one card to the next column and keep focus",
              "tests" => [
                {
                  "projectName" => "react",
                  "results" => [ { "status" => "passed" } ]
                }
              ]
            }
          ]
        },
        {
          "file" => "e2e/canvas/canvas.spec.ts",
          "specs" => [
            {
              "title" => "5. drag one shape and many shapes; relative offsets and persistence",
              "tests" => [
                {
                  "projectName" => "react",
                  "results" => [ { "status" => "failed" } ]
                }
              ]
            }
          ]
        }
      ]
    }

    board = Scorecard::Suite.scenarios(payload, "react", file_filter: /e2e\/board\.spec\.ts\z/)
    canvas = Scorecard::Suite.scenarios(payload, "react", file_filter: /e2e\/canvas\//)

    assert_equal "pass", board["5"]
    assert_equal "fail", canvas["5"]
  end

  test "the contract suite lists 9a and 9b before 10" do
    ids = Scorecard::Suite.expected_ids

    assert_includes ids, "9a"
    assert_includes ids, "9b"
    refute_includes ids, "9"
    assert_operator ids.index("9a"), :<, ids.index("10")
    assert_operator ids.index("9b"), :<, ids.index("10")
  end
end
