# frozen_string_literal: true

require "json"
require "nokogiri"
require "uri"
require_relative "error"

module Scorecard
  class AssetGraph
    JS_IMPORT = /
      \bimport\s*["']([^"']+)["']
      |
      \bfrom\s*["']([^"']+)["']
      |
      \bimport\s*\(\s*["']([^"']+)["']\s*\)
    /x
    CSS_IMPORT = /@import\s+(?:url\(\s*)?["']([^"']+)["']/

    def self.collect(html, page_url, fetcher:)
      page = URI(page_url)
      document = Nokogiri::HTML(html)
      importmap = import_map(document, page)
      queue = seeds(document, page, importmap)
      files = {}

      until queue.empty?
        url, kind = queue.shift
        next if url.nil? || files.key?(url)
        next unless same_origin?(url, page)

        body = fetcher.call(url)
        raise Error, "missing asset #{url}" if body.nil?

        files[url] = { body: body, kind: kind }
        specifiers(body, kind).each do |specifier|
          child = resolve(specifier, URI(url), importmap)
          next if child.nil?

          queue << [ child, kind_for(child) ]
        end
      end

      raise Error, "page shipped no JS or CSS" if files.empty?

      files
    end

    def self.seeds(document, page, importmap)
      queue = []
      document.css("script[src]").each do |node|
        queue << [ absolute(node["src"], page), :js ]
      end
      document.css('link[rel="stylesheet"], link[rel="modulepreload"]').each do |node|
        kind = node["rel"] == "stylesheet" ? :css : :js
        queue << [ absolute(node["href"], page), kind ]
      end
      document.css('script[type="module"]').each do |node|
        next if node["src"]

        specifiers(node.text.to_s, :js).each do |specifier|
          url = resolve(specifier, page, importmap)
          queue << [ url, :js ] if url
        end
      end
      queue
    end

    def self.import_map(document, page)
      map = {}
      document.css('script[type="importmap"]').each do |node|
        parsed = JSON.parse(node.text)
        imports = parsed.fetch("imports", {})
        imports.each do |specifier, target|
          map[specifier] = absolute(target, page)
        end
      end
      map
    end

    def self.specifiers(source, kind)
      pattern = kind == :css ? CSS_IMPORT : JS_IMPORT
      found = source.scan(pattern).flatten.compact
      raise Error, "import specifier is too long to follow" if found.any? { |specifier| specifier.length > 180 }

      found
    end

    def self.resolve(specifier, from, importmap)
      return nil if specifier.nil? || specifier.empty?
      return nil if specifier.start_with?("data:", "http://", "https://")

      mapped = importmap[specifier]
      return mapped if mapped
      return absolute(specifier, from) if specifier.start_with?(".", "/")

      nil
    end

    def self.absolute(href, base)
      return nil if href.nil? || href.empty?
      return nil if href.start_with?("data:", "javascript:", "mailto:")

      URI.join(base, href).to_s.sub(/#.*\z/, "")
    end

    def self.same_origin?(url, page)
      uri = URI(url)
      uri.host == page.host && uri.port == page.port && uri.scheme == page.scheme
    end

    def self.kind_for(url)
      path = URI(url).path
      path.end_with?(".css") ? :css : :js
    end
  end
end
