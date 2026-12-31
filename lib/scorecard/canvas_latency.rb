# frozen_string_literal: true

require_relative "app_server"
require_relative "canvas_interactions"
require_relative "provenance"
require_relative "report"

module Scorecard
  class CanvasLatency
    CPU = 1

    def self.rows(app, runs)
      nproc_text, nproc_ok = Provenance.read("nproc")
      uptime_text, uptime_ok = Provenance.read("uptime")
      nproc = nproc_text.match?(/\A[1-9][0-9]*\z/) ? Integer(nproc_text) : nil
      rows = [
        Report::Row.new(key: "rails_env", value: "test", measured: false),
        Report::Row.new(key: "assets", value: "bin/vite build", measured: false),
        Report::Row.new(key: "nproc", value: nproc_ok ? nproc : nil, measured: true),
        Report::Row.new(key: "uptime", value: uptime_ok ? uptime_text : nil, measured: true)
      ]
      AppServer.with_server("test") do |url|
        payload = CanvasInteractions.run(
          mode: "latency",
          app: app,
          base_url: url,
          runs: runs,
          reseed: "http",
          cpu: CPU,
          env: AppServer.child_env("test")
        )
        reported = Integer(payload.fetch("cpu_throttle_rate"))
        raise Error, "script used cpu throttle #{reported}, expected #{CPU}" if reported != CPU

        rows.concat(CanvasInteractions.latency_rows(payload, runs))
      end
      rows
    end
  end
end
