# frozen_string_literal: true

require_relative "app_server"
require_relative "provenance"
require_relative "properties_interactions"
require_relative "report"
require_relative "versions"

module Scorecard
  class PropertiesLatency
    def self.rows(app, runs:, interval:, shapes: nil, cpu:)
      nproc_text, nproc_ok = Provenance.read("nproc")
      uptime_text, uptime_ok = Provenance.read("uptime")
      nproc = nproc_text.match?(/\A[1-9][0-9]*\z/) ? Integer(nproc_text) : nil
      rows = [
        Report::Row.new(key: "rails_env", value: "test", measured: false),
        Report::Row.new(key: "assets", value: "bin/vite build", measured: false),
        Report::Row.new(key: "nproc", value: nproc_ok ? nproc : nil, measured: true),
        Report::Row.new(key: "uptime", value: uptime_ok ? uptime_text : nil, measured: true)
      ]
      rows.concat(Versions.rows)
      AppServer.with_server("test") do |url|
        payload = PropertiesInteractions.run_latency(
          app: app,
          base_url: url,
          runs: runs,
          interval: interval,
          shapes: shapes,
          cpu: cpu,
          env: AppServer.child_env("test")
        )
        reported = Integer(payload.fetch("cpu_throttle_rate"))
        raise Error, "script used cpu throttle #{reported}, expected #{cpu}" if reported != cpu
        if shapes
          reported_shapes = Integer(payload.fetch("shapes"))
          raise Error, "script used shapes #{reported_shapes}, expected #{shapes}" if reported_shapes != shapes
        end
        reported_interval = payload.fetch("interval")
        raise Error, "script used interval #{reported_interval}, expected #{interval}" if reported_interval != interval

        rows.concat(PropertiesInteractions.latency_rows(payload, runs, interval: interval))
      end
      rows
    end
  end
end
