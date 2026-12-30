module Hotwire
  module Canvas
    class DocumentsController < ApplicationController
      layout "hotwire/canvas"

      def show
        @document = ::Canvas::Document.includes(:shapes).find(params[:document_id])
      end
    end
  end
end
