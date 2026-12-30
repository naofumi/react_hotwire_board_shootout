require "test_helper"
require "open3"

class Canvas::ApiTest < ActionDispatch::IntegrationTest
  setup do
    @documents = Canvas::Seed.call
    @small = @documents.fetch(:small)
    @next_seq = 1
    @epoch = 0
  end

  test "GET /api/canvas/documents/:id returns string ids, save_seq, save_epoch, and ordered shapes" do
    get "/api/canvas/documents/#{@small.id}", as: :json

    assert_response :success
    body = response.parsed_body.fetch("document")
    assert_equal @small.id.to_s, body.fetch("id")
    assert_equal "Canvas small", body.fetch("title")
    assert_equal 0, body.fetch("save_seq")
    assert_equal 0, body.fetch("save_epoch")
    assert_equal 200, body.fetch("shapes").size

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
  end

  test "POST /api/canvas/documents/:id/shapes upserts and deletes then returns the document" do
    post_shapes_json(
      upserts: [ { id: 1, x: 150, y: 110 } ],
      deletes: [ 4 ]
    )

    assert_response :success
    body = response.parsed_body.fetch("document")
    assert_equal 1, body.fetch("save_seq")
    assert_equal 0, body.fetch("save_epoch")
    assert_equal 150, Canvas::Shape.find(1).x
    assert_nil Canvas::Shape.find_by(id: 4)
  end

  test "early arrival returns predecessor_pending then succeeds when resent after the predecessor" do
    base_x = Canvas::Shape.find(1).x

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      seq: 2,
      epoch: 0,
      upserts: [ { id: 1, x: base_x + 2 } ]
    }, as: :json

    assert_response :conflict
    assert_equal(
      { "error" => "predecessor_pending", "save_seq" => 0, "save_epoch" => 0 },
      response.parsed_body
    )
    assert_equal base_x, Canvas::Shape.find(1).x

    post_shapes_json(upserts: [ { id: 1, x: base_x + 1 } ])
    assert_response :success

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      seq: 2,
      epoch: 0,
      upserts: [ { id: 1, x: base_x + 2 } ]
    }, as: :json
    assert_response :success
    assert_equal base_x + 2, Canvas::Shape.find(1).x
    assert_equal 2, @small.reload.save_seq
  end

  test "failed middle save bumps epoch and rejects a stale later seq from the dropped chain" do
    base_x = Canvas::Shape.find(1).x

    post_shapes_json(upserts: [ { id: 1, x: base_x + 1 } ])
    assert_response :success

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      seq: 2,
      epoch: 0,
      upserts: [ { id: 1, x: base_x + 2 } ]
    }, headers: { "X-Force-Error" => "save" }, as: :json

    assert_response :unprocessable_entity
    assert_equal(
      { "error" => "forced_save_failure", "save_seq" => 1, "save_epoch" => 1 },
      response.parsed_body
    )
    assert_equal base_x + 1, Canvas::Shape.find(1).x
    @epoch = 1

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      seq: 3,
      epoch: 0,
      upserts: [ { id: 1, x: base_x + 3 } ]
    }, as: :json
    assert_response :conflict
    assert_equal "stale_epoch", response.parsed_body.fetch("error")
    assert_equal base_x + 1, Canvas::Shape.find(1).x

    post_shapes_json(upserts: [ { id: 1, x: base_x + 10 } ])
    assert_response :success
    assert_equal base_x + 10, Canvas::Shape.find(1).x
  end

  test "JSON and form-encoded fractional x are both rejected" do
    before = rows

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      seq: 1,
      epoch: 0,
      upserts: [ { id: 1, x: 140.5 } ]
    }, as: :json
    assert_response :unprocessable_entity
    assert_match(/integer/, response.parsed_body.fetch("error"))
    assert_equal before, rows

    post "/api/canvas/documents/#{@small.id}/shapes",
      params: {
        seq: "1",
        epoch: "0",
        upserts: [ { id: "1", x: "140.5", y: "100", width: "120", height: "80", type: "rectangle", z_index: "0" } ]
      }
    assert_response :unprocessable_entity
    assert_match(/integer/, response.parsed_body.fetch("error"))
    assert_equal before, rows
  end

  test "JSON whole float and form digit string both save" do
    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      seq: 1,
      epoch: 0,
      upserts: [ { id: 1, x: 150.0 } ]
    }, as: :json
    assert_response :success
    assert_equal 150, Canvas::Shape.find(1).x

    post "/api/canvas/documents/#{@small.id}/shapes",
      params: {
        seq: "2",
        epoch: "0",
        upserts: [ { id: "1", x: "160" } ]
      }
    assert_response :success
    assert_equal 160, Canvas::Shape.find(1).x
  end

  test "X-Force-Error save returns 422 before any shape write" do
    before = rows

    writes = sql_writes_during do
      post "/api/canvas/documents/#{@small.id}/shapes", params: {
        seq: 1,
        epoch: 0,
        upserts: [ { id: 1, x: 999 } ]
      }, headers: { "X-Force-Error" => "save" }, as: :json
    end

    assert_response :unprocessable_entity
    assert_equal "forced_save_failure", response.parsed_body.fetch("error")
    assert_equal 1, response.parsed_body.fetch("save_epoch")
    shape_writes = writes.grep(/canvas_shapes/i)
    assert_empty shape_writes
    assert_equal before, rows
  end

  test "X-Force-Error save is ignored outside the test environment" do
    original = Rails.env
    Rails.env = "development"

    post_shapes_json(
      upserts: [ { id: 1, x: 160 } ],
      headers: { "X-Force-Error" => "save" }
    )

    assert_response :success
    assert_equal 160, Canvas::Shape.find(1).x
  ensure
    Rails.env = original
  end

  test "board X-Force-Error move is unchanged" do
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

  test "POST /test/canvas/reset restores documents, save_seq, and save_epoch" do
    post_shapes_json(upserts: [ { id: 1, x: 999 } ], deletes: [ 4 ])
    assert_response :success

    post "/api/canvas/documents/#{@small.id}/shapes", params: {
      seq: 2,
      epoch: 0,
      upserts: [ { id: 1, x: 1 } ]
    }, headers: { "X-Force-Error" => "save" }, as: :json
    assert_response :unprocessable_entity

    post "/test/canvas/reset", as: :json

    assert_response :success
    docs = response.parsed_body.fetch("documents")
    assert_equal 0, docs.first.fetch("save_seq")
    assert_equal 0, docs.first.fetch("save_epoch")
    assert_equal 100, Canvas::Shape.find(1).x
    assert_equal 0, Canvas::Document.find(1).save_seq
    assert_equal 0, Canvas::Document.find(1).save_epoch
  end

  test "test canvas routes are not drawn outside the test environment" do
    script = <<~'RUBY'
      routed = %w[/test/canvas/reset /test/canvas/save].select do |path|
        Rails.application.routes.recognize_path(path, method: :post)
        true
      rescue ActionController::RoutingError
        false
      end
      abort "routed #{routed.join(", ")}" unless routed == []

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

  def post_shapes_json(upserts: nil, deletes: nil, headers: {})
    seq = @next_seq
    @next_seq += 1
    params = { seq: seq, epoch: @epoch }
    params[:upserts] = upserts unless upserts.nil?
    params[:deletes] = deletes unless deletes.nil?
    post "/api/canvas/documents/#{@small.id}/shapes", params:, headers:, as: :json
  end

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
