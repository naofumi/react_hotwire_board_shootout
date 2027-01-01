# frozen_string_literal: true

require "json"
require "uri"
require_relative "app_server"
require_relative "asset_graph"
require_relative "gzip"
require_relative "http"
require_relative "report"
require_relative "versions"

module Scorecard
  class PropertiesBundle
    SMALL_DOCUMENT_ID = 1
    PANEL = "panel"
    SHARED = "shared"
    VENDOR = "vendor"
    OTHER = "other"

    def self.rows(app)
      rows = Versions.rows
      rows << Report::Row.new(
        key: "gzip",
        value: "Zlib.gzip default compression of each shipped JS and CSS file; panel vs shared split uses Vite source maps for React entry chunks and URL path rules for Hotwire",
        measured: false
      )
      AppServer.with_server("production") do |url|
        page_url = "#{url}/#{app}/properties/#{SMALL_DOCUMENT_ID}"
        html = Http.get(page_url)
        files = AssetGraph.collect(html, page_url, fetcher: ->(asset_url) { Http.get(asset_url) })
        buckets = Hash.new(0)
        detail = []

        files.each do |asset_url, file|
          size = Gzip.bytes(file[:body])
          classified = classify(app, asset_url, file[:body], size)
          classified.each do |bucket, bytes|
            buckets[bucket] += bytes
            detail << [ bucket, asset_url, bytes ]
          end
        end

        rows << Report::Row.new(key: "panel_js_css_gzip_bytes", value: buckets[PANEL], measured: true)
        rows << Report::Row.new(key: "shared_js_css_gzip_bytes", value: buckets[SHARED], measured: true)
        rows << Report::Row.new(key: "vendor_js_css_gzip_bytes", value: buckets[VENDOR], measured: true)
        rows << Report::Row.new(key: "other_js_css_gzip_bytes", value: buckets[OTHER], measured: true)
        detail.sort_by { |bucket, asset_url, _| [ bucket, asset_url ] }.each do |bucket, asset_url, bytes|
          rows << Report::Row.new(key: "#{bucket} asset #{asset_url}", value: bytes, measured: true)
        end
      end
      rows
    end

    def self.classify(app, asset_url, body, gzip_size)
      path = URI(asset_url).path.to_s
      if app == "react"
        return classify_react(path, body, gzip_size)
      end

      classify_hotwire(path, gzip_size)
    end

    def self.classify_hotwire(path, gzip_size)
      if path.match?(%r{/controllers/properties/mount_controller}i)
        return { SHARED => gzip_size }
      end
      if path.match?(%r{/controllers/properties/}i) || path.match?(%r{/properties-[a-f0-9]+\.js\z}i)
        return { PANEL => gzip_size }
      end
      if path.match?(%r{/shared/properties/}i)
        return { SHARED => gzip_size }
      end
      if path.match?(%r{/properties-[a-f0-9]+\.css\z}i) || path.end_with?("/properties.css")
        return { SHARED => gzip_size }
      end
      if path.match?(%r{(stimulus|turbo|rails-ujs)}i)
        return { VENDOR => gzip_size }
      end

      { OTHER => gzip_size }
    end

    def self.classify_react(path, _body, gzip_size)
      if path.match?(%r{jsx-runtime}i)
        return { VENDOR => gzip_size }
      end

      if path.match?(%r{/react-[^/]+\.js\z}i)
        return split_react_js(path, gzip_size)
      end

      if path.match?(%r{/react-[^/]+\.css\z}i)
        return split_react_css(gzip_size)
      end

      { OTHER => gzip_size }
    end

    def self.split_react_js(path, gzip_size)
      map_path = source_map_path(path)
      weights = source_weights(map_path)
      return { OTHER => gzip_size } if weights.empty?

      panel = 0
      shared = 0
      other = 0
      weights.each do |source, weight|
        if source.include?("/frontend/properties/")
          panel += weight
        elsif source.include?("/frontend/shared/properties/")
          shared += weight
        else
          other += weight
        end
      end
      total = panel + shared + other
      return { OTHER => gzip_size } if total.zero?

      {
        PANEL => ((gzip_size * panel) / total.to_f).round,
        SHARED => ((gzip_size * shared) / total.to_f).round,
        OTHER => ((gzip_size * other) / total.to_f).round
      }.reject { |_, bytes| bytes.zero? }
    end

    def self.split_react_css(gzip_size)
      panel = File.exist?("frontend/properties/panel.css") ? File.size("frontend/properties/panel.css") : 0
      shared = File.exist?("app/assets/stylesheets/properties.css") ? File.size("app/assets/stylesheets/properties.css") : 0
      total = panel + shared
      return { OTHER => gzip_size } if total.zero?

      {
        PANEL => ((gzip_size * panel) / total.to_f).round,
        SHARED => ((gzip_size * shared) / total.to_f).round
      }.reject { |_, bytes| bytes.zero? }
    end

    def self.source_map_path(asset_path)
      dir = File.join("public", File.dirname(asset_path.sub(%r{\A/}, "")))
      name = File.basename(asset_path)
      candidate = File.join(dir, "#{name}.map")
      return candidate if File.exist?(candidate)

      Dir[File.join("public/vite/assets", "react-*.js.map")].max_by { |path| File.mtime(path) }
    end

    def self.source_weights(map_path)
      return {} if map_path.nil? || !File.exist?(map_path)

      map = JSON.parse(File.read(map_path))
      sources = Array(map["sources"])
      contents = Array(map["sourcesContent"])
      weights = {}
      sources.each_with_index do |source, index|
        content = contents[index]
        next if content.nil?

        weights[source] = content.bytesize
      end
      weights
    end
  end
end
