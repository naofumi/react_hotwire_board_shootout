require "test_helper"
require "open3"

class Canvas::ApiTest < ActionDispatch::IntegrationTest
  setup do
    @documents = Canvas::Seed.call
    @small = @documents.fetch(:small)
  end

  test "GET /api/canvas/documents/:id returns string ids and ordered shapes" do
    get "/api/canvas/documents/#{@small.id}", as: :json

    assert_response :success
    body = response.parsed_body.fetch("document")
    assert_equal @small.id.to_s, body.fetch("id")
    assert_equal "Canvas small", body.fetch("title")
    assert_equal 200, body.fetch("shapes").size
    assert_equal (0...200).to_a, body.fetch("shapes").map { |shape| shape.fetch("z_index") }

    fixture = body.fetch("shapes").find { |shape| shape.fetch("id") == "1" }
    assert_equal(
      {
        "id" => "1",
        "type" => "rectangle",
        "x" => 100,
        "y" => 100,
        "width" => 120,
        "height" => 80,
        "z_index" => 0
      },
      fixture
    )

    text = body.fetch("shapes").find { |shape| shape.fetch("id") == "3" }
    assert_equal "text", text.fetch("type")
    assert_equal "Label Alpha", text.fetch("text")
    assert_equal 100, text.fetch("x")
    assert_equal 240, text.fetch("y")
  end

  test "GET /api/canvas/documents/:id for an unknown id returns 404" do
    get "/api/canvas/documents/0", as: :json

    assert_response :not_found
    assert_equal({ "error" => "not_found" }, response.parsed_body)
  end

  test "POST /api/canvas/documents/:id/shapes upserts and deletes then returns the document" do
    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      upserts: [ { id: 1, x: 150, y: 110 } ],
      deletes: [ 4 ]
    }, as: :json

    assert_response :success
    body = response.parsed_body.fetch("document")
    updated = body.fetch("shapes").find { |shape| shape.fetch("id") == "1" }
    assert_equal 150, updated.fetch("x")
    assert_equal 110, updated.fetch("y")
    assert_nil body.fetch("shapes").find { |shape| shape.fetch("id") == "4" }
    assert_equal 199, body.fetch("shapes").size
    assert_equal 150, Canvas::Shape.find(1).x
  end

  test "POST accepts shapes and delete_ids aliases" do
    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      shapes: [ { id: 2, x: 300 } ],
      delete_ids: [ 4 ]
    }, as: :json

    assert_response :success
    assert_equal 300, Canvas::Shape.find(2).x
    assert_nil Canvas::Shape.find_by(id: 4)
  end

  test "POST with invalid attrs returns 422 and writes nothing" do
    before = rows

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      upserts: [ { id: 1, type: "triangle" } ]
    }, as: :json

    assert_response :unprocessable_entity
    assert_equal before, rows
  end

  test "X-Force-Error save returns 422 before any write" do
    before = rows

    writes = sql_writes_during do
      post "/api/canvas/documents/#{@small.id}/shapes", params: {
        upserts: [ { id: 1, x: 999 } ]
      }, headers: { "X-Force-Error" => "save" }, as: :json
    end

    assert_response :unprocessable_entity
    assert_equal({ "error" => "forced_save_failure" }, response.parsed_body)
    assert_empty writes
    assert_equal before, rows
  end

  test "a different X-Force-Error value still saves" do
    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      upserts: [ { id: 1, x: 130 } ]
    }, headers: { "X-Force-Error" => "move" }, as: :json

    assert_response :success
    assert_equal 130, Canvas::Shape.find(1).x
  end

  test "X-Force-Error save is ignored outside the test environment" do
    original = Rails.env
    Rails.env = "development"

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      upserts: [ { id: 1, x: 160 } ]
    }, headers: { "X-Force-Error" => "save" }, as: :json

    assert_response :success
    assert_equal 160, Canvas::Shape.find(1).x
  ensure
    Rails.env = original
  end

  test "board X-Force-Error move is unchanged by the canvas concern" do
    board = Board::Seed.call
    alpha = Card.joins(:column).find_by!(title: "Alpha", columns: { board_id: board.id })
    doing = Column.find_by!(board_id: board.id, title: "Doing")

    post "/api/moves", params: {
      card_id: alpha.id,
      column_id: doing.id,
      index: 0
    }, headers: { "X-Force-Error" => "move" }, as: :json

    assert_response :unprocessable_entity
    assert_equal({ "error" => "forced_move_failure" }, response.parsed_body)
  end

  test "POST /test/canvas/reset restores both seed documents" do
    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      upserts: [ { id: 1, x: 999 } ],
      deletes: [ 4 ]
    }, as: :json
    assert_response :success

    post "/test/canvas/reset", as: :json

    assert_response :success
    docs = response.parsed_body.fetch("documents")
    assert_equal [ "1", "2" ], docs.map { |doc| doc.fetch("id") }
    assert_equal 200, docs.first.fetch("shapes").size
    assert_equal 2_000, docs.last.fetch("shapes").size
    assert_equal 100, Canvas::Shape.find(1).x
    assert_equal 200, Canvas::Document.find(1).shapes.count
    assert_equal 2_000, Canvas::Document.find(2).shapes.count
  end

  test "POST /test/canvas/save updates shapes and honors force error" do
    post "/test/canvas/save", params: {
      document_id: @small.id,
      upserts: [ { id: 1, x: 170 } ]
    }, as: :json

    assert_response :success
    assert_equal 170, Canvas::Shape.find(1).x

    before = rows
    post "/test/canvas/save", params: {
      document_id: @small.id,
      upserts: [ { id: 1, x: 1 } ]
    }, headers: { "X-Force-Error" => "save" }, as: :json

    assert_response :unprocessable_entity
    assert_equal before, rows
  end

  test "test canvas routes are not drawn outside the test environment" do
    script = <<~'RUBY'
      routed = %w[/test/canvas/reset /test/canvas/save].select do |path|
        Rails.application.routes.recognize_path(path, method: :post)
        true
      rescue ActionController::RoutingError
        false
      end
      abort "routed #{routed.join(", ")}" if routed.any?

      Rails.application.routes.recognize_path("/api/canvas/documents/1", method: :get)
      Rails.application.routes.recognize_path("/api/canvas/documents/1/shapes", method: :post)
    RUBY
    output, status = Open3.capture2e(
      { "RAILS_ENV" => "development" },
      "bin/rails", "runner", script,
      chdir: Rails.root.to_s
    )

    assert_predicate status, :success?, output
  end

  private

  def rows
    Canvas::Shape.order(:id).pluck(:id, :canvas_document_id, :shape_type, :x, :y, :width, :height, :text, :z_index, :updated_at)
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
