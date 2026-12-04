require "test_helper"

class Board::MoveCardsTest < ActiveSupport::TestCase
  setup do
    @board = Board::Seed.call
  end

  test "moving Alpha down one slot in Todo uses the index after removal" do
    move(card_id: card("Alpha").id, column_id: column("Todo").id, index: 1)

    assert_equal [
      [ "Todo", [ "Bravo", "Alpha", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], layout
    assert_dense_positions
  end

  test "a cross-column move inserts at the destination index and closes the source" do
    move(card_id: card("Alpha").id, column_id: column("Doing").id, index: 1)

    assert_equal [
      [ "Todo", [ "Bravo", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Alpha", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], layout
    assert_dense_positions
  end

  test "bulk movers become a contiguous block in request order" do
    move(
      card_ids: [ card("Delta").id, card("Bravo").id ],
      column_id: column("Doing").id,
      index: 1
    )

    assert_equal [
      [ "Todo", [ "Alpha", "Charlie" ] ],
      [ "Doing", [ "Echo", "Delta", "Bravo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], layout
    assert_dense_positions
  end

  test "a same-column bulk move keeps request order at the index after removal" do
    move(
      card_ids: [ card("Delta").id, card("Bravo").id ],
      column_id: column("Todo").id,
      index: 1
    )

    assert_equal [
      [ "Todo", [ "Alpha", "Delta", "Bravo", "Charlie" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], layout
    assert_dense_positions
  end

  test "moving into an empty column places the card at index 0" do
    move(card_id: card("Hotel").id, column_id: column("Icebox").id, index: 0)

    assert_equal [
      [ "Todo", [ "Alpha", "Bravo", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "India" ] ],
      [ "Icebox", [ "Hotel" ] ]
    ], layout
    assert_dense_positions
  end

  test "an index past the destination length appends the card" do
    move(card_id: card("Alpha").id, column_id: column("Doing").id, index: 9)

    assert_equal [
      [ "Todo", [ "Bravo", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf", "Alpha" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], layout
    assert_dense_positions
  end

  test "a negative index raises and writes nothing" do
    before = rows

    assert_raises(Board::MoveCards::InvalidMove) do
      move(card_id: card("Alpha").id, column_id: column("Todo").id, index: -1)
    end
    assert_equal before, rows
  end

  test "a missing index raises and writes nothing" do
    before = rows

    assert_raises(Board::MoveCards::InvalidMove) do
      Board::MoveCards.call(card_id: card("Alpha").id, column_id: column("Todo").id, index: nil)
    end
    assert_equal before, rows
  end

  test "missing card ids raise and write nothing" do
    before = rows

    assert_raises(Board::MoveCards::InvalidMove) do
      Board::MoveCards.call(column_id: column("Todo").id, index: 0)
    end
    assert_equal before, rows
  end

  test "an unknown card raises and writes nothing" do
    before = rows

    assert_raises(ActiveRecord::RecordNotFound) do
      move(card_id: 0, column_id: column("Todo").id, index: 0)
    end
    assert_equal before, rows
  end

  test "an unknown column raises and writes nothing" do
    before = rows

    assert_raises(ActiveRecord::RecordNotFound) do
      move(card_id: card("Alpha").id, column_id: 0, index: 0)
    end
    assert_equal before, rows
  end

  test "a card from another board moves onto the destination column" do
    other = Board.create!(title: "Other")
    later = other.columns.create!(title: "Later", position: 0)
    later.cards.create!(title: "Zulu", position: 0)
    later.cards.create!(title: "Yankee", position: 1)

    move(card_id: card("Zulu", other).id, column_id: column("Icebox").id, index: 0)

    assert_equal [
      [ "Todo", [ "Alpha", "Bravo", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [ "Zulu" ] ]
    ], layout
    assert_equal [ [ "Later", [ "Yankee" ] ] ], layout(other)
    assert_dense_positions
    assert_dense_positions(other)
  end

  private

  def move(column_id:, index:, card_id: nil, card_ids: nil)
    Board::MoveCards.call(column_id:, index:, card_id:, card_ids:)
  end

  def column(title, board = @board)
    Column.find_by!(board_id: board.id, title: title)
  end

  def card(title, board = @board)
    Card.joins(:column).find_by!(title: title, columns: { board_id: board.id })
  end

  def layout(board = @board)
    Column.where(board_id: board.id).order(:position).map do |column|
      [ column.title, Card.where(column_id: column.id).order(:position).pluck(:title) ]
    end
  end

  def assert_dense_positions(board = @board)
    Column.where(board_id: board.id).find_each do |column|
      positions = Card.where(column_id: column.id).order(:position).pluck(:position)
      assert_equal (0...positions.size).to_a, positions, column.title
    end
  end

  def rows
    Card.order(:id).pluck(:id, :title, :column_id, :position, :updated_at)
  end
end
