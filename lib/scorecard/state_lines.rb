# frozen_string_literal: true

require "digest"
require_relative "lines"
require_relative "report"
require_relative "state_lines_rule"

module Scorecard
  class StateLines
    Result = Struct.new(:value, :counted, :borderline, :unclassified, :mismatched, :invalid_lines, keyword_init: true)

    def self.measure(app, root: Dir.pwd)
      unclassified = []
      mismatched = []
      invalid_lines = []
      counted = []
      borderline = []
      total = 0

      scan(root).each do |path|
        relative = path.delete_prefix("#{root}/")
        next if StateLinesRule.canvas_path?(relative)
        next if StateLinesRule.properties_path?(relative)

        entry = StateLinesRule.files[relative]
        if entry.nil?
          unclassified << relative
          next
        end

        source = File.read(path)
        if Digest::SHA256.file(path).hexdigest != entry[:sha256]
          mismatched << relative
          next
        end

        decision = entry[app.to_sym]
        language = relative.end_with?(".rb", ".erb") ? :ruby : :js
        count = count_decision(source, language, decision, relative, invalid_lines)
        next if count.nil?

        if decision[:mode] != :exclude
          counted << [ relative, count, entry[:reason] ]
          total += count
        end
        next unless entry[:borderline]

        borderline << [ relative, decision_word(decision), entry[:reason] ]
      end

      value = if unclassified.empty? && mismatched.empty? && invalid_lines.empty?
        total
      end
      Result.new(
        value: value,
        counted: value.nil? ? [] : counted.sort_by(&:first),
        borderline: value.nil? ? [] : borderline.sort_by(&:first),
        unclassified: unclassified.sort,
        mismatched: mismatched.sort,
        invalid_lines: invalid_lines.sort
      )
    end

    def self.scan(root)
      StateLinesRule::SCAN_ROOTS.flat_map do |relative_root|
        Dir[File.join(root, relative_root, "**", "*")]
      end.select { |path| File.file?(path) && StateLinesRule::EXTENSIONS.include?(File.extname(path)) }.sort
    end

    def self.count_decision(source, language, decision, relative, invalid_lines)
      case decision[:mode]
      when :include
        Lines.count(source, language)
      when :exclude
        0
      when :lines, :except
        code_numbers = Lines.code_line_numbers(source, language)
        missing = decision[:lines] - code_numbers
        if missing.any?
          invalid_lines << relative
          return nil
        end
        if decision[:mode] == :except
          (code_numbers - decision[:lines]).length
        else
          decision[:lines].length
        end
      else
        invalid_lines << relative
        nil
      end
    end

    def self.decision_word(decision)
      decision[:mode] == :exclude ? "exclude" : "include"
    end

    def self.rows(app, root: Dir.pwd)
      result = measure(app, root: root)
      rows = [ Report::Row.new(key: "rule", value: StateLinesRule::TEXT, measured: false) ]
      if result.value.nil?
        rows << Report::Row.new(key: "state_lines", value: nil, measured: true)
        result.unclassified.each do |path|
          rows << Report::Row.new(key: "unclassified #{path}", value: "unclassified", measured: false)
        end
        result.mismatched.each do |path|
          rows << Report::Row.new(key: "changed #{path}", value: "bytes changed since the rule was locked", measured: false)
        end
        result.invalid_lines.each do |path|
          rows << Report::Row.new(key: "invalid #{path}", value: "a listed line is not a code line", measured: false)
        end
        return rows
      end

      rows << Report::Row.new(key: "state_lines", value: result.value, measured: true)
      result.counted.each do |path, count, reason|
        rows << Report::Row.new(key: "counted #{path}", value: count, measured: true)
        rows << Report::Row.new(key: "counted #{path} reason", value: reason, measured: false)
      end
      result.borderline.each do |path, word, reason|
        rows << Report::Row.new(key: "borderline #{path}", value: "#{word}. #{reason}", measured: false)
      end
      rows
    end
  end
end
