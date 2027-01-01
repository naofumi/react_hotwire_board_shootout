# frozen_string_literal: true

require "open3"
require_relative "app_server"
require_relative "error"
require_relative "report"
require_relative "suite"
require_relative "versions"

module Scorecard
  class PropertiesSuite
    SPEC = "e2e/properties/properties.spec.ts"
    PASS_RULE = Suite::PASS_RULE

    def self.rows(app)
      rows = Versions.rows
      AppServer.with_server("test") do |url|
        stdout, stderr, status = Open3.capture3(
          { "PLAYWRIGHT_BASE_URL" => url },
          "npx", "playwright", "test", SPEC, "--project=#{app}", "--reporter=json"
        )
        payload = Suite.parse_json(stdout, stderr)
        found = Suite.scenarios(payload, app, file_filter: /(^|\/)properties\/properties\.spec\.ts\z/)
        rows.concat(Suite.scenario_rows(found, ids: expected_ids))
        rows.concat(
          [
            Report::Row.new(key: "playwright_exit", value: status.exitstatus, measured: true),
            Report::Row.new(key: "pass_rule", value: PASS_RULE, measured: false)
          ]
        )
      end
      rows
    end

    def self.expected_ids
      Suite.expected_ids(SPEC)
    end
  end
end
