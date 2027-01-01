# frozen_string_literal: true

require "digest"
require_relative "lines"
require_relative "report"
require_relative "state_lines"
require_relative "state_lines_rule"
require_relative "versions"

module Scorecard
  class PropertiesStateLines
    def self.measure(app, root: Dir.pwd)
      unclassified = []
      mismatched = []
      invalid_lines = []
      counted = []
      borderline = []
      total = 0

      scan(root).each do |path|
        relative = path.delete_prefix("#{root}/")
        entry = StateLinesRule.properties_files[relative]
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
        count = StateLines.count_decision(source, language, decision, relative, invalid_lines)
        next if count.nil?

        if decision[:mode] != :exclude
          counted << [ relative, count, entry[:reason] ]
          total += count
        end
        next unless entry[:borderline]

        borderline << [ relative, StateLines.decision_word(decision), entry[:reason] ]
      end

      value = if unclassified.empty? && mismatched.empty? && invalid_lines.empty?
        total
      end
      StateLines::Result.new(
        value: value,
        counted: value.nil? ? [] : counted.sort_by(&:first),
        borderline: value.nil? ? [] : borderline.sort_by(&:first),
        unclassified: unclassified.sort,
        mismatched: mismatched.sort,
        invalid_lines: invalid_lines.sort
      )
    end

    def self.scan(root)
      paths = StateLinesRule::PROPERTIES_SCAN_ROOTS.flat_map do |relative_root|
        Dir[File.join(root, relative_root, "**", "*")]
      end
      helper = File.join(root, "app/helpers/hotwire/properties_helper.rb")
      paths << helper if File.file?(helper)
      paths.select do |path|
        File.file?(path) &&
          StateLinesRule::EXTENSIONS.include?(File.extname(path)) &&
          StateLinesRule.properties_panel_path?(path.delete_prefix("#{root}/"))
      end.sort
    end

    def self.rows(app, root: Dir.pwd)
      result = measure(app, root: root)
      rows = Versions.rows
      rows << Report::Row.new(key: "rule", value: StateLinesRule::PROPERTIES_TEXT, measured: false)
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
