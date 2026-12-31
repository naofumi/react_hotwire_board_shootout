# frozen_string_literal: true

module Hotwire
  module Canvas
    class ShapesController < ApplicationController
      include ForceSaveError

      def create
        document = ::Canvas::UpdateShapes.call(
          document_id: params[:document_id],
          seq: params.require(:seq),
          epoch: params.require(:epoch),
          upserts: list_param(:upserts),
          deletes: list_param(:deletes),
          force_error: forced_save_error?
        )
        head_save_status(:ok, save_seq: document.save_seq, save_epoch: document.save_epoch)
      rescue ::Canvas::UpdateShapes::InvalidUpdate => e
        head_save_status(:unprocessable_entity, error: e.message)
      rescue ::Canvas::UpdateShapes::SequenceError => e
        head_save_status(:conflict, error: e.code, save_seq: e.save_seq, save_epoch: e.save_epoch)
      rescue ::Canvas::UpdateShapes::ForcedError => e
        head_save_status(
          :unprocessable_entity,
          error: "forced_save_failure",
          save_seq: e.save_seq,
          save_epoch: e.save_epoch
        )
      end

      private

        def list_param(name)
          value = params[name]
          case value
          when nil
            []
          when Array
            value
          when ActionController::Parameters, Hash
            hash = value.is_a?(ActionController::Parameters) ? value.to_unsafe_h : value
            hash.sort_by { |key, _| key.to_s.to_i }.map(&:last)
          else
            Array(value)
          end
        end

        def head_save_status(status, save_seq: nil, save_epoch: nil, error: nil)
          response.set_header("X-Canvas-Save-Seq", save_seq.to_s) unless save_seq.nil?
          response.set_header("X-Canvas-Save-Epoch", save_epoch.to_s) unless save_epoch.nil?
          response.set_header("X-Canvas-Save-Error", error) unless error.nil?
          head status
        end
    end
  end
end
