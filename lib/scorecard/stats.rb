# frozen_string_literal: true

require "bigdecimal"
require_relative "error"

module Scorecard
  module Stats
    module_function

    def median(samples)
      sorted = samples.sort
      raise Scorecard::Error, "median needs samples" if sorted.empty?

      midpoint = sorted.length / 2
      return sorted[midpoint] if sorted.length.odd?

      (sorted[midpoint - 1] + sorted[midpoint]) / 2
    end

    def p95(samples)
      sorted = samples.sort
      raise Scorecard::Error, "p95 needs samples" if sorted.empty?

      rank = (BigDecimal("95") * sorted.length / 100).ceil
      sorted[rank - 1]
    end
  end
end
