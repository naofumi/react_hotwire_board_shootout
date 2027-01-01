# frozen_string_literal: true

require "bigdecimal"
require "json"
require "open3"
require_relative "error"
require_relative "report"
require_relative "stats"

module Scorecard
  class PropertiesInteractions
    def self.run_latency(app:, base_url:, runs:, interval:, env:, shapes: nil, cpu:)
      argv = [
        "node", "script/scorecard/properties_interactions.mjs",
        "--mode=latency",
        "--app=#{app}",
        "--interval=#{interval}",
        "--runs=#{runs}",
        "--base-url=#{base_url}",
        "--cpu=#{cpu}"
      ]
      argv << "--shapes=#{shapes}" if shapes
      stdout, stderr, status = Open3.capture3(env, *argv)
      raise Error, "properties interaction script failed\n#{stderr}\n#{stdout}" unless status.success?

      JSON.parse(stdout)
    end

    def self.run_frames(app:, base_url:, runs:, shapes:, cpu:, panel:, env:)
      argv = [
        "node", "script/scorecard/properties_frames.mjs",
        "--app=#{app}",
        "--runs=#{runs}",
        "--shapes=#{shapes}",
        "--cpu=#{cpu}",
        "--panel=#{panel}",
        "--base-url=#{base_url}"
      ]
      stdout, stderr, status = Open3.capture3(env, *argv)
      raise Error, "properties frames script failed\n#{stderr}\n#{stdout}" unless status.success?

      JSON.parse(stdout)
    end

    def self.latency_rows(payload, runs, interval:)
      definition = payload.fetch("definitions").fetch(interval)
      rows = [
        Report::Row.new(
          key: "#{interval} interval",
          value: "start #{definition.fetch("start")}. end #{definition.fetch("end")}.",
          measured: false
        ),
        Report::Row.new(key: "cpu_throttle_rate", value: Integer(payload.fetch("cpu_throttle_rate")), measured: false),
        Report::Row.new(key: "runs", value: runs, measured: false)
      ]
      rows << Report::Row.new(key: "shapes", value: Integer(payload.fetch("shapes")), measured: false) if payload["shapes"]

      result = payload.fetch("interactions").fetch(interval)
      failures = Integer(result.fetch("failures"))
      samples = Array(result["samples_ms"]).map { |sample| BigDecimal(sample) }
      complete = failures.zero? && result["ok"] == true && samples.length.positive?
      rows << Report::Row.new(key: "#{interval} median ms", value: complete ? Stats.median(samples) : nil, measured: true)
      rows << Report::Row.new(key: "#{interval} p95 ms", value: complete ? Stats.p95(samples) : nil, measured: true)
      rows << Report::Row.new(key: "#{interval} failures", value: failures, measured: true)
      rows << Report::Row.new(key: "#{interval} samples", value: complete ? samples.length : nil, measured: true)
      return rows unless complete

      samples.each_with_index do |sample, index|
        rows << Report::Row.new(key: "#{interval} sample #{index + 1}", value: sample, measured: true)
      end
      rows
    end

    def self.frames_rows(payload, runs)
      rows = [
        Report::Row.new(
          key: "frame_interval",
          value: payload.fetch("definitions").fetch("frame deltas"),
          measured: false
        ),
        Report::Row.new(key: "shapes", value: Integer(payload.fetch("shapes")), measured: false),
        Report::Row.new(key: "cpu_throttle_rate", value: Integer(payload.fetch("cpu_throttle_rate")), measured: false),
        Report::Row.new(key: "panel", value: payload.fetch("panel"), measured: false),
        Report::Row.new(key: "runs", value: runs, measured: false)
      ]
      result = payload.fetch("interactions").fetch("frame deltas")
      failures = Integer(result.fetch("failures"))
      samples = Array(result["samples_ms"]).map { |sample| BigDecimal(sample) }
      complete = failures.zero? && result["ok"] == true && samples.length.positive?
      slow = complete ? samples.count { |sample| sample > BigDecimal("20") } : nil
      rows << Report::Row.new(key: "frame median ms", value: complete ? Stats.median(samples) : nil, measured: true)
      rows << Report::Row.new(key: "frame p95 ms", value: complete ? Stats.p95(samples) : nil, measured: true)
      rows << Report::Row.new(key: "frame max ms", value: complete ? samples.max : nil, measured: true)
      rows << Report::Row.new(key: "frame slow (>20ms) count", value: slow, measured: true)
      rows << Report::Row.new(key: "frame failures", value: failures, measured: true)
      rows << Report::Row.new(key: "frame samples", value: complete ? samples.length : nil, measured: true)
      rows << Report::Row.new(key: "frame runs completed", value: complete ? Integer(result.fetch("runs_completed")) : nil, measured: true)
      return rows unless complete

      samples.each_with_index do |sample, index|
        rows << Report::Row.new(key: "frame sample #{index + 1}", value: sample, measured: true)
      end
      rows
    end
  end
end
