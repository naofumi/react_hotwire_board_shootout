# frozen_string_literal: true

require "open3"

module Scorecard
  class Provenance
    attr_reader :command, :commit, :machine, :worktree

    def self.capture(command)
      commit, commit_ok = read("git", "rev-parse", "HEAD")
      commit = nil unless commit_ok && commit.match?(/\A[0-9a-f]{40}\z/)
      status, status_ok = read("git", "status", "--porcelain")
      worktree = if !status_ok
        "unknown"
      elsif status.empty?
        "clean"
      else
        "dirty"
      end
      host, host_ok = read("hostname")
      uname, uname_ok = read("uname", "-srm")
      machine = if host_ok && uname_ok && !host.empty? && !uname.empty?
        "host=#{host} uname=#{uname}"
      end
      new(command, commit, machine, worktree)
    end

    def self.read(*argv)
      output, status = Open3.capture2(*argv)
      [ output.strip, status.success? ]
    end

    def initialize(command, commit, machine, worktree)
      @command = command
      @commit = commit
      @machine = machine
      @worktree = worktree
    end

    def publishable?
      !commit.nil? && !machine.nil? && worktree == "clean"
    end
  end
end
