# frozen_string_literal: true

module Scorecard
  module Lines
    module_function

    def code_line_numbers(source, language)
      numbers = []
      in_block = false
      source.each_line.with_index(1) do |raw, number|
        text = raw.sub(/\r?\n\z/, "")
        code, in_block = code?(text, language, in_block)
        numbers << number if code
      end
      numbers
    end

    def count(source, language)
      code_line_numbers(source, language).length
    end

    def count_numbers(source, language, numbers)
      wanted = numbers.to_set
      code_line_numbers(source, language).count { |number| wanted.include?(number) }
    end

    def code?(text, language, in_block)
      return ruby_code?(text, in_block) if language == :ruby

      js_code?(text, in_block)
    end

    def ruby_code?(text, in_block)
      stripped = text.strip
      if in_block
        return [ false, false ] if stripped == "=end"

        return [ false, true ]
      end
      return [ false, true ] if stripped == "=begin"
      return [ false, false ] if stripped.empty? || stripped.start_with?("#")

      [ true, false ]
    end

    def js_code?(text, in_block)
      code = false
      index = 0
      while index < text.length
        if in_block
          if text[index, 2] == "*/"
            in_block = false
            index += 2
          else
            index += 1
          end
        elsif text[index, 2] == "/*"
          in_block = true
          index += 2
        elsif text[index, 2] == "//"
          break
        else
          code = true unless text[index].match?(/\s/)
          index += 1
        end
      end
      [ code, in_block ]
    end
  end
end
