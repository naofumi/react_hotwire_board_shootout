module Hotwire
  class MovesController < ApplicationController
    layout false

    before_action :reject_forced_move_error

    def create
      board = Board::MoveCards.call(
        card_ids: params[:card_ids],
        column_id: params[:column_id],
        index: integer_index
      )
      render partial: "hotwire/boards/board", locals: { board: board }
    rescue Board::MoveCards::InvalidMove
      head :unprocessable_entity
    end

    private

    def reject_forced_move_error
      return unless Rails.env.test?
      return unless request.headers["X-Force-Error"] == "move"

      head :unprocessable_entity
    end

    def integer_index
      Integer(params[:index])
    rescue ArgumentError, TypeError
      nil
    end
  end
end
