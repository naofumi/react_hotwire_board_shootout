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
  class Interactions
    NAMES = [
      "drag a card across columns",
      "keyboard-move a card",
      "bulk-select and move",
      "open card detail"
    ].freeze

    def self.run(mode:, app:, base_url:, runs:, reseed:, env:)
      stdout, stderr, status = Open3.capture3(
        env,
        "node", "script/scorecard/interactions.mjs",
        "--mode=#{mode}",
        "--app=#{app}",
        "--runs=#{runs}",
        "--base-url=#{base_url}",
        "--reseed=#{reseed}"
      )
      raise Error, "interaction script failed\n#{stderr}\n#{stdout}" unless status.success?

      JSON.parse(stdout)
    end

    def self.latency_rows(payload, runs)
      rows = definition_rows(payload)
      rows << Report::Row.new(key: "cpu_throttle_rate", value: Integer(payload.fetch("cpu_throttle_rate")), measured: false)
      rows << Report::Row.new(key: "runs", value: runs, measured: false)
      NAMES.each do |name|
        result = payload.fetch("interactions").fetch(name)
        samples = Array(result["samples_ms"]).map { |sample| BigDecimal(sample) }
        failures = Integer(result.fetch("failures"))
        complete = result["ok"] == true && failures.zero? && samples.length == runs
        rows << Report::Row.new(
          key: "#{name} median ms",
          value: complete ? Stats.median(samples) : nil,
          measured: true
        )
        rows << Report::Row.new(
          key: "#{name} p95 ms",
          value: complete ? Stats.p95(samples) : nil,
          measured: true
        )
        rows << Report::Row.new(key: "#{name} failures", value: failures, measured: true)
        rows << Report::Row.new(key: "#{name} samples", value: complete ? samples.length : nil, measured: true)
        next unless complete

        samples.each_with_index do |sample, index|
          rows << Report::Row.new(key: "#{name} sample #{index + 1}", value: sample, measured: true)
        end
      end
      rows
    end

    def self.html_rows(payload)
      rows = []
      NAMES.each do |name|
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

    def self.definition_rows(payload)
      payload.fetch("definitions").map do |name, definition|
        Report::Row.new(
          key: "#{name} interval",
          value: "start #{definition.fetch("start")}. end #{definition.fetch("end")}.",
          measured: false
        )
      end
    end
  end
end
