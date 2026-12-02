module Test
  class BoardsController < ApplicationController
    include ForceMoveError

    protect_from_forgery with: :null_session

    before_action :reject_forced_move_error, only: :move

    def reset
      board = Board::Seed.call
      render json: board.as_api_json
    end

    def move
      board = Board::MoveCards.call(
        card_id: params[:card_id],
        card_ids: params[:card_ids],
        column_id: params[:column_id],
        index: parse_index
      )
      render json: board.as_api_json
    rescue Board::MoveCards::InvalidMove => e
      render json: { error: e.message }, status: :unprocessable_entity
    rescue ActiveRecord::RecordNotFound
      render json: { error: "not_found" }, status: :not_found
    end

    private

    def parse_index
      return nil if params[:index].nil?

      Integer(params[:index])
    rescue ArgumentError, TypeError
      nil
    end
  end
end
