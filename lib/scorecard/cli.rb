# frozen_string_literal: true

require_relative "bundle"
require_relative "error"
require_relative "latency"
require_relative "provenance"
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
    TEXT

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
      end
    end

    def self.parse(argv)
      command = argv.first
      usage unless %w[bundle latency state-lines suite].include?(command)

      options = {}
      argv.drop(1).each do |argument|
        key, value = argument.split("=", 2)
        name = key.to_s.delete_prefix("--")
        usage if value.nil? || !%w[app runs].include?(name)

        options[name] = value
      end
      usage unless %w[react hotwire].include?(options["app"])
      if command == "latency"
        usage unless options["runs"].to_s.match?(/\A[1-9][0-9]*\z/) && Integer(options["runs"]) >= 20
      elsif options.key?("runs")
        usage
      end
      [ command, options ]
    end

    def self.usage
      warn USAGE
      exit 1
    end
  end
end
