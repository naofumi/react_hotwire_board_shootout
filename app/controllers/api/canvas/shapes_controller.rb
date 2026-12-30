module Api
  module Canvas
    class ShapesController < BaseController
      def create
        document = ::Canvas::UpdateShapes.call(
          document_id: params[:document_id],
          seq: params.require(:seq),
          upserts: Array(params[:upserts]),
          deletes: Array(params[:deletes]),
          force_error: forced_save_error?
        )
        render json: document.as_api_json
      rescue ::Canvas::UpdateShapes::InvalidUpdate => e
        render json: { error: e.message }, status: :unprocessable_entity
      rescue ::Canvas::UpdateShapes::OutOfOrder => e
        render json: { error: e.message }, status: :conflict
      rescue ::Canvas::UpdateShapes::ForcedError
        render json: { error: "forced_save_failure" }, status: :unprocessable_entity
      end

      private

      def forced_save_error?
        Rails.env.test? && request.headers["X-Force-Error"] == "save"
      end
    end
  end
end
