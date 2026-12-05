require "test_helper"

class HotwireMovesTest < ActionDispatch::IntegrationTest
  setup do
    @board = Board::Seed.call
  end

  test "the board page exposes a pointer drag surface and a hidden error banner" do
    get "/hotwire"

    assert_response :success
    assert_select "main[data-controller=?][data-board-drag-url-value=?]", "board-drag", "/hotwire/moves"
    assert_select "[data-testid=error-banner][hidden]", text: "That move did not save."
    assert_select "[data-testid=column]", 4
    assert_select "[data-testid=card][draggable=false]", 9
    assert_equal [ "Alpha", "Bravo", "Charlie", "Delta" ], card_titles("Todo")
  end

  test "POST /hotwire/moves persists the index and returns that board" do
    post "/hotwire/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Doing").id,
      index: 1
    }

    assert_response :success
    assert_equal [ "Bravo", "Charlie", "Delta" ], titles("Todo")
    assert_equal [ "Echo", "Alpha", "Foxtrot", "Golf" ], titles("Doing")
    assert_equal [ "Echo", "Alpha", "Foxtrot", "Golf" ], card_titles("Doing")
    assert_select "[data-testid=error-banner]", 0
  end

  test "a bad index returns 422 and writes nothing" do
    before = rows

    post "/hotwire/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Todo").id,
      index: "nope"
    }

    assert_response :unprocessable_entity
    assert_equal before, rows
  end

  test "X-Force-Error move returns 422 before any write" do
    before = rows

    post "/hotwire/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Doing").id,
      index: 1
    }, headers: { "X-Force-Error" => "move" }

    assert_response :unprocessable_entity
    assert_equal({ "error" => "forced_move_failure" }, response.parsed_body)
    assert_equal before, rows
  end

  private

    def column(title)
      Column.find_by!(board_id: @board.id, title: title)
    end

    def card(title)
      Card.joins(:column).find_by!(title: title, columns: { board_id: @board.id })
    end

    def titles(column_title)
      column = Column.find_by!(board_id: @board.id, title: column_title)
      Card.where(column_id: column.id).order(:position).pluck(:title)
    end

    def rows
      Card.order(:id).pluck(:id, :column_id, :position, :updated_at)
    end

    def card_titles(column_title)
      fragment = Nokogiri::HTML.fragment(response.body)
      column = fragment.css("[data-testid=column]").find { |node| node.at_css("h2")&.text == column_title }
      column.css("[data-testid=card]").map { |node| node.text.strip }
    end
end
