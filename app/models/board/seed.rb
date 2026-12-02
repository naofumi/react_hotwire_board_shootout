class Board::Seed
  COLUMN_CARDS = {
    "Todo" => %w[Alpha Bravo Charlie Delta],
    "Doing" => %w[Echo Foxtrot Golf],
    "Done" => %w[Hotel India],
    "Icebox" => []
  }.freeze

  def self.call
    new.call
  end

  def call
    Board.transaction do
      board = Board.find_or_initialize_by(title: "Round one")
      board.save!

      if board.columns.any?
        board.columns.update_all("position = -(id + 1)")
        card_ids = Card.joins(:column).where(columns: { board_id: board.id }).pluck(:id)
        Card.where(id: card_ids).update_all("position = -(id + 1)") if card_ids.any?
      end

      COLUMN_CARDS.each_with_index do |(column_title, card_titles), column_position|
        column = board.columns.find_or_initialize_by(title: column_title)
        column.position = column_position
        column.save!

        existing = Card.joins(:column).where(columns: { board_id: board.id }).index_by(&:title)

        card_titles.each_with_index do |card_title, card_position|
          card = existing[card_title] || column.cards.build(title: card_title)
          card.column = column
          card.position = card_position
          card.save!
        end

        column.cards.where.not(title: card_titles).find_each(&:destroy!)
      end

      board.columns.where.not(title: COLUMN_CARDS.keys).find_each(&:destroy!)
      board.reload
    end
  end
end
