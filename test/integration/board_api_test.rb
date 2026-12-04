require "test_helper"
require "open3"

class BoardApiTest < ActionDispatch::IntegrationTest
  setup do
    @board = Board::Seed.call
  end

  test "GET /api/board returns string ids with columns and cards ordered by position" do
    column("Icebox").update_columns(position: 0)
    column("Done").update_columns(position: 1)
    column("Todo").update_columns(position: 2)
    column("Doing").update_columns(position: 3)
    card("Delta").update_columns(position: 0)
    card("Alpha").update_columns(position: 3)

    get "/api/board", as: :json

    assert_response :success
    body = response.parsed_body.fetch("board")
    assert_equal @board.id.to_s, body.fetch("id")
    assert_kind_of String, body.fetch("id")
    assert_equal "Round one", body.fetch("title")
    assert_equal [ "Icebox", "Done", "Todo", "Doing" ], body.fetch("columns").map { |column| column.fetch("title") }
    assert_equal [ "Delta", "Bravo", "Charlie", "Alpha" ], titles_in(body, "Todo")

    body.fetch("columns").each do |column|
      assert_kind_of String, column.fetch("id")
      assert_kind_of Integer, column.fetch("position")
      positions = column.fetch("cards").map { |card| card.fetch("position") }
      assert_equal (0...positions.size).to_a, positions
      column.fetch("cards").each do |card|
        assert_kind_of String, card.fetch("id")
        assert_kind_of Integer, card.fetch("position")
      end
    end
  end

  test "GET /api/board with no board returns 404" do
    Board.destroy_all

    get "/api/board", as: :json

    assert_response :not_found
    assert_equal({ "error" => "not_found" }, response.parsed_body)
  end

  test "GET /api/cards/:id returns the card and the full board" do
    alpha = card("Alpha")

    get "/api/cards/#{alpha.id}", as: :json

    assert_response :success
    body = response.parsed_body
    assert_equal({
      "id" => alpha.id.to_s,
      "title" => "Alpha",
      "column_id" => alpha.column_id.to_s,
      "position" => 0
    }, body.fetch("card"))
    assert_equal seed_layout, board_layout(body)
    assert_kind_of String, body.dig("board", "id")
  end

  test "GET /api/cards/:id for an unknown id returns 404" do
    get "/api/cards/0", as: :json

    assert_response :not_found
    assert_equal({ "error" => "not_found" }, response.parsed_body)
  end

  test "POST /api/moves with card_id returns the full board" do
    post "/api/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Todo").id,
      index: 1
    }, as: :json

    assert_response :success
    assert_equal [
      [ "Todo", [ "Bravo", "Alpha", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], board_layout
    assert_json_ids_are_strings
    assert_dense_json_positions
    assert_equal board_layout, layout
  end

  test "POST /api/moves with card_ids returns the full board" do
    post "/api/moves", params: {
      card_ids: [ card("Delta").id, card("Bravo").id ],
      column_id: column("Doing").id,
      index: 1
    }, as: :json

    assert_response :success
    assert_equal [
      [ "Todo", [ "Alpha", "Charlie" ] ],
      [ "Doing", [ "Echo", "Delta", "Bravo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], board_layout
    assert_equal board_layout, layout
  end

  test "POST /api/moves without cards returns 422 and writes nothing" do
    before = rows

    post "/api/moves", params: { column_id: column("Todo").id, index: 0 }, as: :json

    assert_response :unprocessable_entity
    assert_equal({ "error" => "card_id or card_ids required" }, response.parsed_body)
    assert_equal before, rows
  end

  test "POST /api/moves with a negative index returns 422 and writes nothing" do
    before = rows

    post "/api/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Todo").id,
      index: -1
    }, as: :json

    assert_response :unprocessable_entity
    assert_equal({ "error" => "index must be non-negative" }, response.parsed_body)
    assert_equal before, rows
  end

  test "POST /api/moves with a non numeric index returns 422 and writes nothing" do
    before = rows

    post "/api/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Todo").id,
      index: "nope"
    }, as: :json

    assert_response :unprocessable_entity
    assert_equal({ "error" => "index must be non-negative" }, response.parsed_body)
    assert_equal before, rows
  end

  test "POST /api/moves with an unknown card returns 404 and writes nothing" do
    before = rows

    post "/api/moves", params: {
      card_id: 0,
      column_id: column("Todo").id,
      index: 0
    }, as: :json

    assert_response :not_found
    assert_equal({ "error" => "not_found" }, response.parsed_body)
    assert_equal before, rows
  end

  test "POST /api/moves with an unknown column returns 404 and writes nothing" do
    before = rows

    post "/api/moves", params: {
      card_id: card("Alpha").id,
      column_id: 0,
      index: 0
    }, as: :json

    assert_response :not_found
    assert_equal({ "error" => "not_found" }, response.parsed_body)
    assert_equal before, rows
  end

  test "X-Force-Error move returns 422 before any write" do
    before = rows

    writes = sql_writes_during do
      post "/api/moves", params: {
        card_id: card("Alpha").id,
        column_id: column("Doing").id,
        index: 0
      }, headers: { "X-Force-Error" => "move" }, as: :json
    end

    assert_response :unprocessable_entity
    assert_equal({ "error" => "forced_move_failure" }, response.parsed_body)
    assert_empty writes
    assert_equal before, rows
    assert_equal seed_layout, layout
  end

  test "a different X-Force-Error value still moves the card" do
    post "/api/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Todo").id,
      index: 1
    }, headers: { "X-Force-Error" => "other" }, as: :json

    assert_response :success
    assert_equal [ "Bravo", "Alpha", "Charlie", "Delta" ], titles("Todo")
  end

  test "X-Force-Error is ignored outside the test environment" do
    original = Rails.env
    Rails.env = "development"

    post "/api/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Doing").id,
      index: 0
    }, headers: { "X-Force-Error" => "move" }, as: :json

    assert_response :success
    assert_equal [ "Alpha", "Echo", "Foxtrot", "Golf" ], titles("Doing")
  ensure
    Rails.env = original
  end

  test "POST /test/board/reset restores the seed board" do
    post "/api/moves", params: {
      card_id: card("Alpha").id,
      column_id: column("Doing").id,
      index: 0
    }, as: :json
    assert_response :success

    post "/test/board/reset", as: :json

    assert_response :success
    assert_equal seed_layout, board_layout
    assert_equal seed_layout, layout
    assert_kind_of String, response.parsed_body.dig("board", "id")
  end

  test "POST /test/board/move returns the full board" do
    post "/test/board/move", params: {
      card_id: card("Alpha").id,
      column_id: column("Todo").id,
      index: 1
    }, as: :json

    assert_response :success
    assert_equal [
      [ "Todo", [ "Bravo", "Alpha", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ], board_layout
    assert_equal board_layout, layout
  end

  test "X-Force-Error on the test move route returns 422 before any write" do
    before = rows

    writes = sql_writes_during do
      post "/test/board/move", params: {
        card_id: card("Alpha").id,
        column_id: column("Doing").id,
        index: 0
      }, headers: { "X-Force-Error" => "move" }, as: :json
    end

    assert_response :unprocessable_entity
    assert_equal({ "error" => "forced_move_failure" }, response.parsed_body)
    assert_empty writes
    assert_equal before, rows
  end

  test "test board routes are not drawn outside the test environment" do
    script = <<~'RUBY'
      routed = %w[/test/board/reset /test/board/move].select do |path|
        Rails.application.routes.recognize_path(path, method: :post)
        true
      rescue ActionController::RoutingError
        false
      end
      abort "routed #{routed.join(", ")}" if routed.any?

      Rails.application.routes.recognize_path("/api/board", method: :get)
      Rails.application.routes.recognize_path("/api/moves", method: :post)
    RUBY
    output, status = Open3.capture2e(
      { "RAILS_ENV" => "development" },
      "bin/rails", "runner", script,
      chdir: Rails.root.to_s
    )

    assert_predicate status, :success?, output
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

  def layout
    Column.where(board_id: @board.id).order(:position).map do |column|
      [ column.title, Card.where(column_id: column.id).order(:position).pluck(:title) ]
    end
  end

  def seed_layout
    [
      [ "Todo", [ "Alpha", "Bravo", "Charlie", "Delta" ] ],
      [ "Doing", [ "Echo", "Foxtrot", "Golf" ] ],
      [ "Done", [ "Hotel", "India" ] ],
      [ "Icebox", [] ]
    ]
  end

  def board_layout(body = response.parsed_body)
    body.fetch("board").fetch("columns").map do |column|
      [ column.fetch("title"), column.fetch("cards").map { |card| card.fetch("title") } ]
    end
  end

  def titles_in(board, column_title)
    column = board.fetch("columns").find { |item| item.fetch("title") == column_title }
    column.fetch("cards").map { |card| card.fetch("title") }
  end

  def assert_json_ids_are_strings
    board = response.parsed_body.fetch("board")
    assert_kind_of String, board.fetch("id")
    board.fetch("columns").each do |column|
      assert_kind_of String, column.fetch("id")
      column.fetch("cards").each do |card|
        assert_kind_of String, card.fetch("id")
      end
    end
  end

  def assert_dense_json_positions
    response.parsed_body.fetch("board").fetch("columns").each do |column|
      positions = column.fetch("cards").map { |card| card.fetch("position") }
      assert_equal (0...positions.size).to_a, positions, column.fetch("title")
    end
  end

  def rows
    Card.order(:id).pluck(:id, :title, :column_id, :position, :updated_at)
  end

  def sql_writes_during
    writes = []
    callback = lambda do |_name, _start, _finish, _id, payload|
      sql = payload[:sql].to_s
      writes << sql if sql.match?(/\A\s*(UPDATE|INSERT|DELETE)\b/i)
    end
    ActiveSupport::Notifications.subscribed(callback, "sql.active_record") do
      yield
    end
    writes
  end
end
