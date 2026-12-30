module Api
  module Canvas
    class ShapesController < BaseController
      include ForceSaveError

      before_action :reject_forced_save_error, only: :create

      def create
        document = ::Canvas::UpdateShapes.call(
          document_id: params[:document_id],
          upserts: shape_upserts,
          deletes: shape_deletes
        )
        render json: document.as_api_json
      rescue ::Canvas::UpdateShapes::InvalidUpdate => e
        render json: { error: e.message }, status: :unprocessable_entity
      end

      private

      def shape_upserts
        raw = params[:upserts].presence || params[:shapes]
        return [] if raw.blank?

        Array(raw)
      end

      def shape_deletes
        raw = params[:deletes].presence || params[:delete_ids]
        return [] if raw.blank?

        Array(raw)
      end
    end
  end
end
