# frozen_string_literal: true

require "digest"
require_relative "lines"
require_relative "properties_app"
require_relative "report"
require_relative "state_lines"
require_relative "state_lines_rule"
require_relative "versions"

module Scorecard
  class PropertiesStateLines
    REACT_PANEL_CODE_SKIP = %w[
      frontend/properties/panel.css
      frontend/properties/react.ts
      frontend/properties/mount.tsx
    ].freeze

    def self.measure(app, root: Dir.pwd)
      unclassified = []
      mismatched = []
      invalid_lines = []
      counted = []
      borderline = []
      total = 0
      decision_key = PropertiesApp.decision_key(app)

      scan(root, app: app).each do |path|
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

        decision = entry[decision_key]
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

    def self.scan(root, app: nil)
      roots, helpers = scan_targets(app)
      paths = roots.flat_map do |relative_root|
        Dir[File.join(root, relative_root, "**", "*")]
      end
      helpers.each do |relative|
        helper = File.join(root, relative)
        paths << helper if File.file?(helper)
      end
      paths.select do |path|
        File.file?(path) &&
          StateLinesRule::EXTENSIONS.include?(File.extname(path)) &&
          StateLinesRule.properties_panel_path?(path.delete_prefix("#{root}/"))
      end.sort
    end

    def self.scan_targets(app)
      case app.to_s
      when "react", "hotwire"
        [ StateLinesRule::PROPERTIES_SCAN_ROOTS_REACT_HOTWIRE, StateLinesRule::PROPERTIES_HELPERS_REACT_HOTWIRE ]
      when "hotwire-actions"
        [ StateLinesRule::PROPERTIES_SCAN_ROOTS_ACTIONS, StateLinesRule::PROPERTIES_HELPERS_ACTIONS ]
      else
        [ StateLinesRule::PROPERTIES_SCAN_ROOTS, StateLinesRule::PROPERTIES_HELPERS ]
      end
    end

    # Judgment-free: every non-blank, non-comment line in the panel trees.
    # No per-line classification. Sits next to state_lines so readers can see
    # the classified number is not hiding volume.
    def self.panel_code_lines(app, root: Dir.pwd)
      panel_code_paths(app, root: root).sum do |path|
        language = path.end_with?(".rb", ".erb") ? :ruby : :js
        Lines.count(File.read(path), language)
      end
    end

    def self.panel_code_paths(app, root: Dir.pwd)
      case app.to_s
      when "react"
        Dir[File.join(root, "frontend/properties", "**", "*")].select do |path|
          next false unless File.file?(path)

          relative = path.delete_prefix("#{root}/")
          next false if relative.match?(/\.test\./)
          next false if REACT_PANEL_CODE_SKIP.include?(relative)
          next false unless StateLinesRule::EXTENSIONS.include?(File.extname(path))

          true
        end.sort
      when "hotwire-actions"
        hotwire_panel_code_paths(
          root: root,
          controllers: "app/javascript/controllers/properties_actions",
          views: "app/views/hotwire/actions/properties",
          helper: "app/helpers/hotwire/actions/properties_helper.rb",
          show: "app/views/hotwire/actions/properties/documents/show.html.erb",
          mount: "app/javascript/controllers/properties_actions/mount_controller.js"
        )
      else
        hotwire_panel_code_paths(
          root: root,
          controllers: "app/javascript/controllers/properties",
          views: "app/views/hotwire/properties",
          helper: "app/helpers/hotwire/properties_helper.rb",
          show: "app/views/hotwire/properties/documents/show.html.erb",
          mount: "app/javascript/controllers/properties/mount_controller.js"
        )
      end
    end

    def self.hotwire_panel_code_paths(root:, controllers:, views:, helper:, show:, mount:)
      paths = Dir[File.join(root, controllers, "**", "*")]
      paths += Dir[File.join(root, views, "**", "*")]
      helper_path = File.join(root, helper)
      paths << helper_path if File.file?(helper_path)
      paths.select do |path|
        next false unless File.file?(path)

        relative = path.delete_prefix("#{root}/")
        next false if relative.match?(/\.test\./)
        next false if relative == mount || relative.end_with?("/mount_controller.js")
        next false if relative == show
        next false unless StateLinesRule::EXTENSIONS.include?(File.extname(path))

        true
      end.sort
    end

    def self.rows(app, root: Dir.pwd)
      result = measure(app, root: root)
      rows = Versions.rows
      rows << Report::Row.new(key: "rule", value: StateLinesRule::PROPERTIES_TEXT, measured: false)
      rows << Report::Row.new(key: "panel_code_lines", value: panel_code_lines(app, root: root), measured: true)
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
