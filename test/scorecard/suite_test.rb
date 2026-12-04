# frozen_string_literal: true

require "test_helper"
require_relative "../../lib/scorecard/suite"

class ScorecardSuiteTest < ActiveSupport::TestCase
  test "a failed assertion is fail even when the suite expected it" do
    payload = {
      "suites" => [
        {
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

    assert_equal "fail", Scorecard::Suite.scenarios(payload, "react")[2]
    assert_nil Scorecard::Suite.scenarios(payload, "react")[1]
  end

  test "every passing attempt is pass" do
    payload = {
      "suites" => [
        {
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

    assert_equal "pass", Scorecard::Suite.scenarios(payload, "hotwire")[1]
  end
end
