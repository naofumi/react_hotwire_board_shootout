class Board::MoveCards
  class InvalidMove < StandardError; end

  def self.call(column_id:, index:, card_ids: nil, card_id: nil)
    new(column_id:, index:, card_ids:, card_id:).call
  end

  def initialize(column_id:, index:, card_ids: nil, card_id: nil)
    @column_id = column_id
    @index = index
    @card_ids = normalize_ids(card_ids, card_id)
  end

  def call
    raise InvalidMove, "card_id or card_ids required" if @card_ids.empty?
    raise InvalidMove, "index must be non-negative" if @index.nil? || @index < 0

    destination = Column.find(@column_id)
    cards = Card.where(id: @card_ids).to_a
    raise ActiveRecord::RecordNotFound, "card not found" if cards.size != @card_ids.size

    by_id = cards.index_by { |card| card.id.to_s }
    movers = @card_ids.map { |id| by_id.fetch(id.to_s) }

    Board.transaction do
      board = Board.lock.find(destination.board_id)
      apply_move!(destination, movers)
      board.reload
    end
  end

  private

  def normalize_ids(card_ids, card_id)
    if !card_ids.nil?
      Array(card_ids).map(&:to_s)
    elsif !card_id.nil?
      [card_id.to_s]
    else
      []
    end
  end

  def apply_move!(destination, movers)
    mover_ids = movers.map(&:id).to_set
    source_column_ids = movers.map(&:column_id).uniq
    affected_ids = (source_column_ids + [destination.id]).uniq

    ordered_by_column = affected_ids.index_with do |column_id|
      Card.where(column_id: column_id).order(:position).to_a
    end

    new_orders = {}

    source_column_ids.each do |column_id|
      next if column_id == destination.id

      new_orders[column_id] = ordered_by_column[column_id].reject { |card| mover_ids.include?(card.id) }
    end

    dest_remaining = ordered_by_column[destination.id].reject { |card| mover_ids.include?(card.id) }
    insert_at = [@index, dest_remaining.size].min
    new_orders[destination.id] = dest_remaining[0...insert_at] + movers + dest_remaining[insert_at..]

    Card.where(column_id: affected_ids).update_all("position = -(id + 1)")

    new_orders.each do |column_id, ordered_cards|
      ordered_cards.each_with_index do |card, position|
        card.update_columns(column_id: column_id, position: position, updated_at: Time.current)
      end
    end
  end
end
