# frozen_string_literal: true

require_relative "error"

module Scorecard
  module PropertiesApp
    APPS = %w[react hotwire hotwire-actions].freeze

    module_function

    def known?(app)
      APPS.include?(app.to_s)
    end

    def route_segment(app)
      case app.to_s
      when "react" then "react"
      when "hotwire" then "hotwire"
      when "hotwire-actions" then "hotwire_actions"
      else
        raise Error, "unknown properties app #{app}"
      end
    end

    def page_path(app, document_id)
      "/#{route_segment(app)}/properties/#{document_id}"
    end

    def decision_key(app)
      case app.to_s
      when "hotwire-actions" then :hotwire_actions
      else app.to_sym
      end
    end

    def hotwire_family?(app)
      app.to_s == "hotwire" || app.to_s == "hotwire-actions"
    end
  end
end
