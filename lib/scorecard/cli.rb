# frozen_string_literal: true

require_relative "bundle"
require_relative "canvas_bundle"
require_relative "canvas_frames"
require_relative "canvas_latency"
require_relative "canvas_state_lines"
require_relative "canvas_suite"
require_relative "error"
require_relative "latency"
require_relative "provenance"
require_relative "properties_app"
require_relative "properties_bundle"
require_relative "properties_frames"
require_relative "properties_latency"
require_relative "properties_state_lines"
require_relative "properties_suite"
require_relative "report"
require_relative "state_lines"
require_relative "suite"

module Scorecard
  class Cli
    ROOT = File.expand_path("../..", __dir__)
    USAGE = <<~TEXT
      usage: bin/scorecard bundle --app=react|hotwire
      usage: bin/scorecard latency --app=react|hotwire --runs=20
      usage: bin/scorecard state-lines --app=react|hotwire
      usage: bin/scorecard suite --app=react|hotwire
      usage: bin/scorecard canvas-bundle --app=react|hotwire
      usage: bin/scorecard canvas-frames --app=react|hotwire --shapes=1|50|500 --cpu=1|4 --runs=20
      usage: bin/scorecard canvas-latency --app=react|hotwire --runs=20
      usage: bin/scorecard canvas-state-lines --app=react|hotwire
      usage: bin/scorecard canvas-suite --app=react|hotwire
      usage: bin/scorecard properties-bundle --app=react|hotwire|hotwire-actions
      usage: bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=drag-fanout|select-all|field-edit [--shapes=1|50|500] [--cpu=1|4] --runs=20
      usage: bin/scorecard properties-frames --app=react|hotwire|hotwire-actions --shapes=1|50|500 --cpu=1|4 --runs=20 --panel=mounted|unmounted
      usage: bin/scorecard properties-state-lines --app=react|hotwire|hotwire-actions
      usage: bin/scorecard properties-suite --app=react|hotwire|hotwire-actions
    TEXT

    BOARD = %w[bundle latency state-lines suite].freeze
    CANVAS = %w[canvas-bundle canvas-frames canvas-latency canvas-state-lines canvas-suite].freeze
    PROPERTIES = %w[
      properties-bundle
      properties-frames
      properties-latency
      properties-state-lines
      properties-suite
    ].freeze

    def self.call(argv)
      Dir.chdir(ROOT)
      command, options = parse(argv)
      provenance = Provenance.capture("bin/scorecard #{argv.join(" ")}")
      rows = measure(command, options)
      $stdout.write(Report.present(provenance, rows))
    rescue Error => error
      warn error.message
      provenance = Provenance.capture("bin/scorecard #{argv.join(" ")}")
      $stdout.write(Report.present(provenance, [ Report::Row.new(key: "result", value: nil, measured: true) ]))
      exit 1
    end

    def self.measure(command, options)
      app = options.fetch("app")
      case command
      when "bundle"
        Bundle.rows(app)
      when "latency"
        Latency.rows(app, Integer(options.fetch("runs")))
      when "state-lines"
        StateLines.rows(app)
      when "suite"
        Suite.rows(app)
      when "canvas-bundle"
        CanvasBundle.rows(app)
      when "canvas-frames"
        CanvasFrames.rows(
          app,
          shapes: Integer(options.fetch("shapes")),
          cpu: Integer(options.fetch("cpu")),
          runs: Integer(options.fetch("runs"))
        )
      when "canvas-latency"
        CanvasLatency.rows(app, Integer(options.fetch("runs")))
      when "canvas-state-lines"
        CanvasStateLines.rows(app)
      when "canvas-suite"
        CanvasSuite.rows(app)
      when "properties-bundle"
        PropertiesBundle.rows(app)
      when "properties-latency"
        PropertiesLatency.rows(
          app,
          runs: Integer(options.fetch("runs")),
          interval: options.fetch("interval"),
          shapes: options["shapes"] && Integer(options["shapes"]),
          cpu: Integer(options.fetch("cpu"))
        )
      when "properties-frames"
        PropertiesFrames.rows(
          app,
          shapes: Integer(options.fetch("shapes")),
          cpu: Integer(options.fetch("cpu")),
          runs: Integer(options.fetch("runs")),
          panel: options.fetch("panel")
        )
      when "properties-state-lines"
        PropertiesStateLines.rows(app)
      when "properties-suite"
        PropertiesSuite.rows(app)
      end
    end

    def self.parse(argv)
      command = argv.first
      usage unless (BOARD + CANVAS + PROPERTIES).include?(command)

      options = {}
      argv.drop(1).each do |argument|
        key, value = argument.split("=", 2)
        name = key.to_s.delete_prefix("--")
        usage if value.nil? || !%w[app runs shapes cpu interval panel].include?(name)

        options[name] = value
      end
      if PROPERTIES.include?(command)
        usage unless PropertiesApp.known?(options["app"])
      else
        usage unless %w[react hotwire].include?(options["app"])
      end

      case command
      when "latency"
        usage unless options["runs"].to_s.match?(/\A[1-9][0-9]*\z/) && Integer(options["runs"]) >= 20
        usage if options.key?("shapes") || options.key?("cpu") || options.key?("interval") || options.key?("panel")
      when "canvas-latency"
        usage unless options["runs"].to_s.match?(/\A[1-9][0-9]*\z/)
        usage if options.key?("shapes") || options.key?("cpu") || options.key?("interval") || options.key?("panel")
      when "canvas-frames"
        usage unless options["runs"].to_s.match?(/\A[1-9][0-9]*\z/)
        usage unless %w[1 50 500].include?(options["shapes"])
        usage unless %w[1 4].include?(options["cpu"])
        usage if options.key?("interval") || options.key?("panel")
      when "properties-latency"
        usage unless options["runs"].to_s.match?(/\A[1-9][0-9]*\z/)
        usage unless %w[drag-fanout select-all field-edit].include?(options["interval"])
        usage if options.key?("panel")
        case options["interval"]
        when "drag-fanout"
          usage unless %w[1 50 500].include?(options["shapes"])
          usage unless %w[1 4].include?(options["cpu"])
        when "select-all"
          usage if options.key?("shapes")
          usage unless %w[1 4].include?(options["cpu"])
        when "field-edit"
          usage unless %w[1 50 500].include?(options["shapes"])
          options["cpu"] ||= "1"
          usage unless options["cpu"] == "1"
        end
      when "properties-frames"
        usage unless options["runs"].to_s.match?(/\A[1-9][0-9]*\z/)
        usage unless %w[1 50 500].include?(options["shapes"])
        usage unless %w[1 4].include?(options["cpu"])
        usage unless %w[mounted unmounted].include?(options["panel"])
        usage if options.key?("interval")
      else
        usage if options.key?("runs") || options.key?("shapes") || options.key?("cpu") ||
          options.key?("interval") || options.key?("panel")
      end
      [ command, options ]
    end

    def self.usage
      warn USAGE
      exit 1
    end
  end
end
