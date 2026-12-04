# frozen_string_literal: true

require "fileutils"
require "open3"
require "socket"
require "timeout"
require_relative "error"
require_relative "http"

module Scorecard
  class AppServer
    PORT = 3971
    SECRET = "0" * 128

    def self.with_server(rails_env)
      prepare(rails_env)
      raise Error, "127.0.0.1:#{PORT} is already in use" unless port_free?(PORT)

      log_path = File.join("tmp", "scorecard-server.log")
      FileUtils.mkdir_p("tmp")
      log = File.open(log_path, "w")
      pid = Process.spawn(
        child_env(rails_env),
        "bin/rails", "server", "-b", "127.0.0.1", "-p", PORT.to_s,
        out: log, err: log, pgroup: true
      )
      url = "http://127.0.0.1:#{PORT}"
      wait_until_up(url, pid, log_path)
      yield url
    ensure
      stop(pid)
      log&.close
    end

    def self.prepare(rails_env)
      env = child_env(rails_env)
      if rails_env == "production"
        run(env, "bin/rails", "assets:precompile")
      else
        run(env, "bin/vite", "build")
      end
      run(env, "bin/rails", "db:prepare")
      run(env, "bin/rails", "db:seed")
    end

    def self.child_env(rails_env)
      env = ENV.to_h.merge(
        "RAILS_ENV" => rails_env,
        "SECRET_KEY_BASE" => ENV.fetch("SECRET_KEY_BASE", SECRET),
        "RAILS_LOG_LEVEL" => "warn"
      )
      env["SCORECARD_HTTP"] = "1" if rails_env == "production"
      env
    end

    def self.run(env, *argv)
      output, status = Open3.capture2e(env, *argv)
      return if status.success?

      raise Error, "#{argv.join(" ")} failed\n#{output}"
    end

    def self.port_free?(port)
      server = TCPServer.new("127.0.0.1", port)
      server.close
      true
    rescue Errno::EADDRINUSE
      false
    end

    def self.wait_until_up(url, pid, log_path)
      Timeout.timeout(90) do
        loop do
          return if up?(url)
          raise Error, File.read(log_path) unless alive?(pid)

          sleep 0.5
        end
      end
    rescue Timeout::Error
      raise Error, "server did not open #{url}/up\n#{File.read(log_path)}"
    end

    def self.up?(url)
      Http.get("#{url}/up")
      true
    rescue StandardError
      false
    end

    def self.alive?(pid)
      Process.kill(0, pid)
      true
    rescue Errno::ESRCH
      false
    end

    def self.stop(pid)
      return if pid.nil?

      Process.kill("TERM", -pid)
      Process.wait(pid)
    rescue Errno::ESRCH, Errno::ECHILD
      nil
    end
  end
end
