module Api
  module Canvas
    class DocumentsController < BaseController
      def show
        document = ::Canvas::Document.find(params[:id])
        render json: document.as_api_json
      end
    end
  end
end
