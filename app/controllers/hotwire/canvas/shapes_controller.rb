# frozen_string_literal: true

module Hotwire
  module Canvas
    class ShapesController < ApplicationController
      def create
        document = ::Canvas::UpdateShapes.call(
          document_id: params[:document_id],
          seq: params.require(:seq),
          epoch: params.require(:epoch),
          upserts: Array(params[:upserts]),
          deletes: Array(params[:deletes]),
          force_error: forced_save_error?
        )
        render json: {
          save_seq: document.save_seq,
          save_epoch: document.save_epoch
        }
      rescue ::Canvas::UpdateShapes::InvalidUpdate => e
        render json: { error: e.message }, status: :unprocessable_entity
      rescue ::Canvas::UpdateShapes::SequenceError => e
        render json: {
          error: e.code,
          save_seq: e.save_seq,
          save_epoch: e.save_epoch
        }, status: :conflict
      rescue ::Canvas::UpdateShapes::ForcedError => e
        render json: {
          error: "forced_save_failure",
          save_seq: e.save_seq,
          save_epoch: e.save_epoch
        }, status: :unprocessable_entity
      end

      private

        def forced_save_error?
          Rails.env.test? && request.headers["X-Force-Error"] == "save"
        end
    end
  end
end
