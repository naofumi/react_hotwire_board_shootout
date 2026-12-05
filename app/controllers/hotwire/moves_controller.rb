module Hotwire
  class MovesController < ApplicationController
    include ForceMoveError

    before_action :reject_forced_move_error

    def create
      moved = Board::MoveCards.call(
        card_id: params[:card_id],
        column_id: params[:column_id],
        index: Integer(params[:index])
      )
      @board = Board.includes(columns: :cards).find(moved.id)
      @focused_card = nil
      render partial: "hotwire/boards/board"
    rescue Board::MoveCards::InvalidMove, ArgumentError, TypeError
      head :unprocessable_entity
    end
  end
end
