# frozen_string_literal: true

require "json"
require "open3"
require_relative "app_server"
require_relative "error"
require_relative "report"

module Scorecard
  class Suite
    PASS_RULE = "pass when every assertion attempt status is passed, otherwise fail"

    def self.rows(app)
      AppServer.with_server("test") do |url|
        stdout, stderr, status = Open3.capture3(
          { "PLAYWRIGHT_BASE_URL" => url },
          "npx", "playwright", "test", "--project=#{app}", "--reporter=json"
        )
        payload = parse_json(stdout, stderr)
        found = scenarios(payload, app)
        scenario_rows(found) + [
          Report::Row.new(key: "playwright_exit", value: status.exitstatus, measured: true),
          Report::Row.new(key: "pass_rule", value: PASS_RULE, measured: false)
        ]
      end
    end

    def self.parse_json(stdout, stderr)
      JSON.parse(stdout)
    rescue JSON::ParserError
      raise Error, "playwright did not return JSON\n#{stderr}"
    end

    def self.scenarios(payload, app)
      found = {}
      walk(Array(payload["suites"])) do |spec|
        id = scenario_id(spec["title"].to_s)
        next if id.nil?

        results = Array(spec["tests"]).select { |test| test["projectName"] == app }
          .flat_map { |test| Array(test["results"]) }
        found[id] = if results.empty?
          nil
        elsif results.all? { |result| result["status"] == "passed" }
          "pass"
        else
          "fail"
        end
      end
      found
    end

    def self.scenario_id(title)
      title[/\A(\d+[a-z]?)\./, 1]
    end

    def self.expected_ids(path = "e2e/board.spec.ts")
      ids = File.read(path).scan(/test\("(\d+[a-z]?)\./).flatten
      sort_ids(ids)
    end

    def self.sort_ids(ids)
      ids.uniq.sort_by { |id| [ id.to_i, id[/[a-z]\z/] || "" ] }
    end

    def self.walk(suites, &block)
      suites.each do |suite|
        Array(suite["specs"]).each(&block)
        walk(Array(suite["suites"]), &block)
      end
    end

    def self.scenario_rows(found, ids: expected_ids)
      ids.map do |id|
        Report::Row.new(key: "scenario #{id}", value: found[id], measured: true)
      end
    end
  end
end
