class Board < ApplicationRecord
  has_many :columns, -> { order(:position) }, dependent: :destroy, inverse_of: :board

  validates :title, presence: true, uniqueness: true

  def as_api_json
    {
      board: {
        id: id.to_s,
        title: title,
        columns: columns.map do |column|
          {
            id: column.id.to_s,
            title: column.title,
            position: column.position,
            cards: column.cards.map do |card|
              {
                id: card.id.to_s,
                title: card.title,
                position: card.position
              }
            end
          }
        end
      }
    }
  end
end
