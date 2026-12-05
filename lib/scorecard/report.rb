# frozen_string_literal: true

require "bigdecimal"
require_relative "error"

module Scorecard
  class Report
    Row = Struct.new(:key, :value, :measured, keyword_init: true)

    def self.present(provenance, rows)
      lines = [
        "command: #{provenance.command}",
        "commit: #{provenance.commit || "not measured"}",
        "machine: #{provenance.machine || "not measured"}",
        "worktree: #{provenance.worktree}"
      ]
      rows.each do |row|
        value = row.measured && !provenance.publishable? ? nil : row.value
        lines << "#{row.key}: #{format_value(value)}"
      end
      "#{lines.join("\n")}\n"
    end

    def self.format_value(value)
      return "not measured" if value.nil?

      case value
      when Integer
        value.to_s
      when BigDecimal
        value.to_s("F")
      when String
        value
      else
        raise Scorecard::Error, "refusing to print #{value.class}"
      end
    end
  end
end
