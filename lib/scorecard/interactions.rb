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
        failures = Integer(result.fetch("failures"))
        rows.concat(sample_rows(name, "optimistic", result["samples_ms"], failures, runs)) if result.key?("server_samples_ms")
        rows.concat(sample_rows(name, nil, result["samples_ms"], failures, runs)) unless result.key?("server_samples_ms")
        rows.concat(sample_rows(name, "server confirmed", result["server_samples_ms"], failures, runs)) if result.key?("server_samples_ms")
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

    def self.sample_rows(name, label, raw_samples, failures, runs)
      samples = Array(raw_samples).map { |sample| BigDecimal(sample) }
      complete = failures.zero? && samples.length == runs
      prefix = label ? "#{name} #{label}" : name
      rows = [
        Report::Row.new(key: "#{prefix} median ms", value: complete ? Stats.median(samples) : nil, measured: true),
        Report::Row.new(key: "#{prefix} p95 ms", value: complete ? Stats.p95(samples) : nil, measured: true),
        Report::Row.new(key: "#{prefix} failures", value: failures, measured: true),
        Report::Row.new(key: "#{prefix} samples", value: complete ? samples.length : nil, measured: true)
      ]
      return rows unless complete

      samples.each_with_index do |sample, index|
        rows << Report::Row.new(key: "#{prefix} sample #{index + 1}", value: sample, measured: true)
      end
      rows
    end

    def self.definition_rows(payload)
      payload.fetch("definitions").map do |name, definition|
        text = if definition["server_end"]
          "start #{definition.fetch("start")}. optimistic end #{definition.fetch("end")}. server confirmed end #{definition.fetch("server_end")}."
        else
          "start #{definition.fetch("start")}. end #{definition.fetch("end")}."
        end
        Report::Row.new(key: "#{name} interval", value: text, measured: false)
      end
    end
  end
end
