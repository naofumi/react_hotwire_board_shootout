module Api
  class BoardsController < BaseController
    def show
      board = Board.includes(columns: :cards).first!
      render json: board.as_api_json
    end
  end
end
