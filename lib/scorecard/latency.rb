# frozen_string_literal: true

require_relative "app_server"
require_relative "error"
require_relative "interactions"
require_relative "provenance"
require_relative "report"

module Scorecard
  class Latency
    def self.rows(app, runs)
      rate = throttle_rate
      nproc_text, nproc_ok = Provenance.read("nproc")
      uptime_text, uptime_ok = Provenance.read("uptime")
      nproc = nproc_text.match?(/\A[1-9][0-9]*\z/) ? Integer(nproc_text) : nil
      rows = [
        Report::Row.new(key: "cpu_throttle_file", value: "scorecard/cpu_throttle_rate", measured: false),
        Report::Row.new(key: "rails_env", value: "test", measured: false),
        Report::Row.new(key: "assets", value: "bin/vite build", measured: false),
        Report::Row.new(key: "nproc", value: nproc_ok ? nproc : nil, measured: true),
        Report::Row.new(key: "uptime", value: uptime_ok ? uptime_text : nil, measured: true)
      ]
      AppServer.with_server("test") do |url|
        payload = Interactions.run(
          mode: "latency",
          app: app,
          base_url: url,
          runs: runs,
          reseed: "http",
          env: AppServer.child_env("test")
        )
        reported = Integer(payload.fetch("cpu_throttle_rate"))
        raise Error, "script used cpu throttle #{reported}, file says #{rate}" if reported != rate

        rows.concat(Interactions.latency_rows(payload, runs))
      end
      rows
    end

    def self.throttle_rate
      raw = File.read("scorecard/cpu_throttle_rate")
      raise Error, "scorecard/cpu_throttle_rate must be one positive integer" unless raw.match?(/\A[1-9][0-9]*\n\z/)

      Integer(raw)
    end
  end
end
