module Hotwire
  class BoardsController < ApplicationController
    layout "hotwire"

    def show
      @board = Board.includes(columns: :cards).find_by!(title: "Round one")
      @open_card = find_card(params[:id])
      raise ActiveRecord::RecordNotFound if params[:id].present? && @open_card.nil?

      @focused_card = @open_card || find_card(params[:focused])
      render layout: false if turbo_frame_request?
    end

    private

      def find_card(id)
        return if id.blank?

        @board.columns.flat_map(&:cards).find { |card| card.id.to_s == id.to_s }
      end
  end
end
