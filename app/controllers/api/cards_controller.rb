module Api
  class CardsController < BaseController
    def show
      card = Card.find(params[:id])
      board = Board.includes(columns: :cards).find(card.column.board_id)
      render json: {
        card: {
          id: card.id.to_s,
          title: card.title,
          column_id: card.column_id.to_s,
          position: card.position
        },
        board: board.as_api_json[:board]
      }
    end
  end
end
