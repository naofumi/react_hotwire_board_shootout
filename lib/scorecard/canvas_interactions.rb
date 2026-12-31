# frozen_string_literal: true

require "base64"
require "bigdecimal"
require "json"
require "open3"
require_relative "error"
require_relative "gzip"
require_relative "report"
require_relative "stats"

module Scorecard
  class CanvasInteractions
    HTML_NAMES = [
      "drag-move one shape",
      "drag-move fifty selected shapes",
      "resize one shape",
      "undo one step",
      "commit a property edit"
    ].freeze

    LATENCY_NAMES = [
      "pointer-up to saved",
      "drag-move one shape",
      "undo one step",
      "commit a property edit"
    ].freeze

    def self.run(mode:, app:, base_url:, runs:, reseed:, env:, shapes: nil, cpu: nil)
      argv = [
        "node", "script/scorecard/canvas_interactions.mjs",
        "--mode=#{mode}",
        "--app=#{app}",
        "--runs=#{runs}",
        "--base-url=#{base_url}",
        "--reseed=#{reseed}"
      ]
      argv << "--shapes=#{shapes}" if shapes
      argv << "--cpu=#{cpu}" if cpu
      stdout, stderr, status = Open3.capture3(env, *argv)
      raise Error, "canvas interaction script failed\n#{stderr}\n#{stdout}" unless status.success?

      JSON.parse(stdout)
    end

    def self.run_frames(app:, base_url:, runs:, shapes:, cpu:, reseed:, env:)
      argv = [
        "node", "script/scorecard/canvas_frames.mjs",
        "--app=#{app}",
        "--runs=#{runs}",
        "--shapes=#{shapes}",
        "--cpu=#{cpu}",
        "--base-url=#{base_url}",
        "--reseed=#{reseed}"
      ]
      stdout, stderr, status = Open3.capture3(env, *argv)
      raise Error, "canvas frames script failed\n#{stderr}\n#{stdout}" unless status.success?

      JSON.parse(stdout)
    end

    def self.latency_rows(payload, runs)
      rows = definition_rows(payload, LATENCY_NAMES)
      rows << Report::Row.new(key: "cpu_throttle_rate", value: Integer(payload.fetch("cpu_throttle_rate")), measured: false)
      rows << Report::Row.new(key: "runs", value: runs, measured: false)
      LATENCY_NAMES.each do |name|
        result = payload.fetch("interactions").fetch(name)
        failures = Integer(result.fetch("failures"))
        rows.concat(sample_rows(name, result["samples_ms"], failures, runs))
      end
      rows
    end

    def self.html_rows(payload)
      rows = []
      HTML_NAMES.each do |name|
        result = payload.fetch("interactions").fetch(name)
        failures = Integer(result.fetch("failures"))
        rows << Report::Row.new(key: "#{name} html failures", value: failures, measured: true)
        unless result["ok"] == true
          rows << Report::Row.new(key: "#{name} html gzip bytes", value: nil, measured: true)
          next
        end

        parts = Array(result["html"]).select { |item| Integer(item.fetch("status")).between?(200, 299) }
        sizes = parts.map { |item| Gzip.bytes(Base64.decode64(item.fetch("body_base64"))) }
        rows << Report::Row.new(key: "#{name} html gzip bytes", value: sizes.sum, measured: true)
        rows << Report::Row.new(key: "#{name} html responses", value: sizes.length, measured: true)
        parts.zip(sizes).each do |item, size|
          rows << Report::Row.new(key: "#{name} html #{item.fetch("url")}", value: size, measured: true)
        end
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

    def self.sample_rows(name, raw_samples, failures, runs)
      samples = Array(raw_samples).map { |sample| BigDecimal(sample) }
      complete = failures.zero? && samples.length == runs
      rows = [
        Report::Row.new(key: "#{name} median ms", value: complete ? Stats.median(samples) : nil, measured: true),
        Report::Row.new(key: "#{name} p95 ms", value: complete ? Stats.p95(samples) : nil, measured: true),
        Report::Row.new(key: "#{name} failures", value: failures, measured: true),
        Report::Row.new(key: "#{name} samples", value: complete ? samples.length : nil, measured: true)
      ]
      return rows unless complete

      samples.each_with_index do |sample, index|
        rows << Report::Row.new(key: "#{name} sample #{index + 1}", value: sample, measured: true)
      end
      rows
    end

    def self.definition_rows(payload, names)
      names.map do |name|
        definition = payload.fetch("definitions").fetch(name)
        text = "start #{definition.fetch("start")}. end #{definition.fetch("end")}."
        Report::Row.new(key: "#{name} interval", value: text, measured: false)
      end
    end
  end
end
