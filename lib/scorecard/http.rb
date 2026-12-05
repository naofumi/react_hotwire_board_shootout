# frozen_string_literal: true

require "net/http"
require "uri"
require_relative "error"

module Scorecard
  module Http
    module_function

    def get(url)
      uri = URI(url)
      5.times do
        response = request(uri)
        if response.is_a?(Net::HTTPRedirection)
          location = response["location"]
          raise Error, "redirect from #{url} has no location" if location.nil?

          uri = URI.join(uri, location)
          next
        end
        raise Error, "GET #{uri} returned #{response.code}" unless response.is_a?(Net::HTTPSuccess)

        return response.body
      end
      raise Error, "too many redirects for #{url}"
    end

    def request(uri)
      Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 10, read_timeout: 30) do |http|
        http.get(uri.request_uri)
      end
    end
  end
end
