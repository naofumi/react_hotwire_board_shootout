module Hotwire
  module Actions
    module Properties
      class DocumentsController < ApplicationController
        layout "hotwire/actions/properties"

        def show
          @document = ::Properties::Document.includes(:shapes).find(params[:document_id])
        end
      end
    end
  end
end
