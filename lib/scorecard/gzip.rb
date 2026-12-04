# frozen_string_literal: true

require "zlib"

module Scorecard
  module Gzip
    module_function

    def bytes(body)
      Zlib.gzip(body).bytesize
    end
  end
end
