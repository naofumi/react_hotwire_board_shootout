module Hotwire
  module Properties
    class DocumentsController < ApplicationController
      layout "hotwire/properties"
      helper Hotwire::PropertiesHelper

      def show
        @document = ::Properties::Document.includes(:shapes).find(params[:document_id])
      end
    end
  end
end
