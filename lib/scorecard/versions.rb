# frozen_string_literal: true

require "json"
require "open3"
require_relative "provenance"
require_relative "report"

module Scorecard
  module Versions
    module_function

    def rows
      [
        Report::Row.new(key: "node", value: capture("node", "-v"), measured: true),
        Report::Row.new(key: "ruby", value: capture("ruby", "-v"), measured: true),
        Report::Row.new(key: "playwright", value: playwright_version, measured: true),
        Report::Row.new(key: "browser", value: browser_version, measured: true)
      ]
    end

    def capture(*argv)
      text, ok = Provenance.read(*argv)
      ok && !text.empty? ? text : nil
    end

    def playwright_version
      text, ok = Provenance.read("npx", "playwright", "--version")
      ok && !text.empty? ? text : nil
    end

    def browser_version
      script = <<~JS
        const { chromium } = require("@playwright/test");
        (async () => {
          const browser = await chromium.launch({ headless: true });
          const version = browser.version();
          await browser.close();
          process.stdout.write(version);
        })().catch((error) => {
          console.error(error);
          process.exit(1);
        });
      JS
      stdout, status = Open3.capture2("node", "-e", script)
      return nil unless status.success?

      stdout.strip.empty? ? nil : "chromium #{stdout.strip}"
    end
  end
end
