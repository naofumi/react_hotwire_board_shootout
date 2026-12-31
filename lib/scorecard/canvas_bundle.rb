# frozen_string_literal: true

require_relative "app_server"
require_relative "asset_graph"
require_relative "canvas_interactions"
require_relative "gzip"
require_relative "http"
require_relative "report"

module Scorecard
  class CanvasBundle
    SMALL_DOCUMENT_ID = 1

    def self.rows(app)
      AppServer.with_server("production") do |url|
        page_url = "#{url}/#{app}/canvas/#{SMALL_DOCUMENT_ID}"
        html = Http.get(page_url)
        files = AssetGraph.collect(html, page_url, fetcher: ->(asset_url) { Http.get(asset_url) })
        sizes = files.map { |asset_url, file| [ asset_url, Gzip.bytes(file[:body]) ] }.sort_by(&:first)
        rows = [
          Report::Row.new(
            key: "gzip",
            value: "Zlib.gzip default compression of each shipped JS and CSS file, summed",
            measured: false
          ),
          Report::Row.new(key: "js_css_gzip_bytes", value: sizes.sum(&:last), measured: true)
        ]
        sizes.each do |asset_url, size|
          rows << Report::Row.new(key: "asset #{asset_url}", value: size, measured: true)
        end
        rows.concat(hotwire_html(url)) if app == "hotwire"
        rows
      end
    end

    def self.hotwire_html(url)
      payload = CanvasInteractions.run(
        mode: "html",
        app: "hotwire",
        base_url: url,
        runs: 1,
        reseed: "runner",
        env: AppServer.child_env("production")
      )
      CanvasInteractions.html_rows(payload)
    end
  end
end
