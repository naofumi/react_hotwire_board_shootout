# frozen_string_literal: true

require "test_helper"
require_relative "../../lib/scorecard/lines"

class ScorecardLinesTest < ActiveSupport::TestCase
  test "ruby count skips blanks and full line comments" do
    source = <<~RUBY
      # comment
      class Board

        def call
          value = 1 # kept
        end
      end
    RUBY

    assert_equal [ 2, 4, 5, 6, 7 ], Scorecard::Lines.code_line_numbers(source, :ruby)
  end

  test "javascript count skips block comments and keeps a trailing comment line" do
    source = <<~JS
      /*
       * note
       */
      const value = 1 // kept
      // gone
    JS

    assert_equal [ 4 ], Scorecard::Lines.code_line_numbers(source, :js)
  end
end
