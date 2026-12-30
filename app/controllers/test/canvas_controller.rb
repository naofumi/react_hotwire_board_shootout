module Test
  class CanvasController < ApplicationController
    include ForceSaveError

    protect_from_forgery with: :null_session

    before_action :reject_forced_save_error, only: :save

    def reset
      documents = Canvas::Seed.call
      render json: {
        documents: [
          documents.fetch(:small).as_api_json.fetch(:document),
          documents.fetch(:stress).as_api_json.fetch(:document)
        ]
      }
    end

    def save
      document = Canvas::UpdateShapes.call(
        document_id: params[:document_id],
        upserts: Array(params[:upserts].presence || params[:shapes] || []),
        deletes: Array(params[:deletes].presence || params[:delete_ids] || [])
      )
      render json: document.as_api_json
    rescue Canvas::UpdateShapes::InvalidUpdate => e
      render json: { error: e.message }, status: :unprocessable_entity
    rescue ActiveRecord::RecordNotFound
      render json: { error: "not_found" }, status: :not_found
    end
  end
end
