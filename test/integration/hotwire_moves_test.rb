require "test_helper"

class HotwireMovesTest < ActionDispatch::IntegrationTest
  setup do
    @board = Board::Seed.call
  end

  test "the board page shows one hidden move-failed banner" do
    get "/hotwire"

    assert_response :success
    assert_select "main[data-controller=?][data-board-move-url-value=?]", "board", "/hotwire/moves"
    assert_select "[data-testid=error-banner][hidden]", text: "Move failed"
    assert_select "[data-testid=column]", 4
    assert_select "[data-testid=card][draggable=false]", 9
  end

  test "POST /hotwire/moves moves a card and renders that order" do
    post hotwire_moves_path, params: {
      card_ids: [ card("Alpha").id ],
      column_id: column("Doing").id,
      index: 1
    }

    assert_response :success
    expected = [
      [ "Todo", [ "Bravo", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Alpha", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ]
    assert_equal expected, layout
    assert_equal expected, response_layout
    assert_select "[data-testid=error-banner]", 0
  end

  test "POST /hotwire/moves keeps card_ids order" do
    post hotwire_moves_path, params: {
      card_ids: [ card("Delta").id, card("Bravo").id ],
      column_id: column("Doing").id,
      index: 1
    }

    assert_response :success
    expected = [
      [ "Todo", [ "Alpha", "Charlie" ] ],
      [ "Doing", [ "Echo", "Delta", "Bravo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ]
    assert_equal expected, layout
    assert_equal expected, response_layout
  end

  test "sequential posts apply in order" do
    doing = column("Doing")

    post hotwire_moves_path, params: {
      card_ids: [ card("Alpha").id ],
      column_id: doing.id,
      index: 0
    }
    assert_response :success

    post hotwire_moves_path, params: {
      card_ids: [ card("Bravo").id ],
      column_id: doing.id,
      index: 0
    }

    assert_response :success
    expected = [
      [ "Todo", [ "Charlie", "Delta" ] ],
      [ "Doing", [ "Bravo", "Alpha", "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ]
    assert_equal expected, layout
    assert_equal expected, response_layout
  end

  test "X-Force-Error returns 422 and writes nothing" do
    before = rows

    post hotwire_moves_path, params: {
      card_ids: [ card("Alpha").id ],
      column_id: column("Doing").id,
      index: 0
    }, headers: { "X-Force-Error" => "move" }

    assert_response :unprocessable_entity
    assert_equal({ "error" => "forced_move_failure" }, response.parsed_body)
    assert_equal before, rows
  end

  test "a bad index returns 422 and writes nothing" do
    before = rows

    post hotwire_moves_path, params: {
      card_ids: [ card("Alpha").id ],
      column_id: column("Todo").id,
      index: "nope"
    }

    assert_response :unprocessable_entity
    assert_equal before, rows
  end

  test "a negative index returns 422 and writes nothing" do
    before = rows

    post hotwire_moves_path, params: {
      card_ids: [ card("Alpha").id ],
      column_id: column("Todo").id,
      index: -1
    }

    assert_response :unprocessable_entity
    assert_equal before, rows
  end

  private

    def column(title)
      Column.find_by!(board_id: @board.id, title: title)
    end

    def card(title)
      Card.joins(:column).find_by!(title: title, columns: { board_id: @board.id })
    end

    def layout
      Column.where(board_id: @board.id).order(:position).map do |column|
        [ column.title, Card.where(column_id: column.id).order(:position).pluck(:title) ]
      end
    end

    def response_layout
      css_select("[data-testid=column]").map do |column|
        [ column.at_css("h2").text, column.css("[data-testid=card]").map { |card| card.text.strip } ]
      end
    end

    def rows
      Card.order(:id).pluck(:id, :column_id, :position)
    end
end
