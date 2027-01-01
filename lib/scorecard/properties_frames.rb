# frozen_string_literal: true

require_relative "app_server"
require_relative "provenance"
require_relative "properties_interactions"
require_relative "report"
require_relative "versions"

module Scorecard
  class PropertiesFrames
    def self.rows(app, shapes:, cpu:, runs:, panel:)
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
        payload = PropertiesInteractions.run_frames(
          app: app,
          base_url: url,
          runs: runs,
          shapes: shapes,
          cpu: cpu,
          panel: panel,
          env: AppServer.child_env("test")
        )
        reported = Integer(payload.fetch("cpu_throttle_rate"))
        raise Error, "script used cpu throttle #{reported}, expected #{cpu}" if reported != cpu
        reported_shapes = Integer(payload.fetch("shapes"))
        raise Error, "script used shapes #{reported_shapes}, expected #{shapes}" if reported_shapes != shapes
        reported_panel = payload.fetch("panel")
        raise Error, "script used panel #{reported_panel}, expected #{panel}" if reported_panel != panel

        rows.concat(PropertiesInteractions.frames_rows(payload, runs))
      end
      rows
    end
  end
end
