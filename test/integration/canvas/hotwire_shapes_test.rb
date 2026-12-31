# frozen_string_literal: true

require "test_helper"

class Canvas::HotwireShapesTest < ActionDispatch::IntegrationTest
  setup do
    @documents = Canvas::Seed.call
    @small = @documents.fetch(:small)
    @next_seq = 1
    @epoch = 0
  end

  test "POST /hotwire/canvas/:id/shapes upserts via form params and returns seq headers without a body" do
    post_shapes(upserts: [ { id: 1, x: 150, y: 110 } ])

    assert_response :success
    assert_equal "", response.body
    assert_equal "1", response.headers["X-Canvas-Save-Seq"]
    assert_equal "0", response.headers["X-Canvas-Save-Epoch"]
    assert_nil response.headers["X-Canvas-Save-Error"]
    assert_equal 150, Canvas::Shape.find(1).x
  end

  test "POST /hotwire/canvas/:id/shapes accepts FormData-style indexed upsert hashes" do
    post "/hotwire/canvas/#{@small.id}/shapes",
      params: {
        seq: 1,
        epoch: 0,
        upserts: { "0" => { id: "1", x: "151", y: "110" } }
      }

    assert_response :success
    assert_equal "1", response.headers["X-Canvas-Save-Seq"]
    assert_equal 151, Canvas::Shape.find(1).x
  end

  test "POST /hotwire/canvas/:id/shapes honors X-Force-Error save in test" do
    before = Canvas::Shape.find(1).x

    post "/hotwire/canvas/#{@small.id}/shapes",
      params: {
        seq: 1,
        epoch: 0,
        upserts: [ { id: 1, x: 999 } ]
      },
      headers: { "X-Force-Error" => "save" }

    assert_response :unprocessable_entity
    assert_equal "", response.body
    assert_equal "forced_save_failure", response.headers["X-Canvas-Save-Error"]
    assert_equal "1", response.headers["X-Canvas-Save-Epoch"]
    assert_equal before, Canvas::Shape.find(1).x
  end

  test "POST /hotwire/canvas/:id/shapes ignores X-Force-Error outside test" do
    original = Rails.env
    Rails.env = "development"

    post_shapes(
      upserts: [ { id: 1, x: 160 } ],
      headers: { "X-Force-Error" => "save" }
    )

    assert_response :success
    assert_equal 160, Canvas::Shape.find(1).x
  ensure
    Rails.env = original
  end

  test "POST /hotwire/canvas/:id/shapes returns predecessor_pending for an early seq" do
    post "/hotwire/canvas/#{@small.id}/shapes",
      params: {
        seq: 2,
        epoch: 0,
        upserts: [ { id: 1, x: 120 } ]
      }

    assert_response :conflict
    assert_equal "", response.body
    assert_equal "predecessor_pending", response.headers["X-Canvas-Save-Error"]
    assert_equal "0", response.headers["X-Canvas-Save-Seq"]
    assert_equal "0", response.headers["X-Canvas-Save-Epoch"]
  end

  test "board X-Force-Error move is unchanged by the canvas save hook" do
    board = Board::Seed.call
    alpha = Card.joins(:column).find_by!(title: "Alpha", columns: { board_id: board.id })
    doing = Column.find_by!(board_id: board.id, title: "Doing")

    post "/hotwire/moves", params: {
      card_ids: [ alpha.id ],
      column_id: doing.id,
      index: 0
    }, headers: { "X-Force-Error" => "move" }

    assert_response :unprocessable_entity
  end

  private

    def post_shapes(upserts: nil, deletes: nil, headers: {})
      seq = @next_seq
      @next_seq += 1
      params = { seq: seq, epoch: @epoch }
      params[:upserts] = upserts unless upserts.nil?
      params[:deletes] = deletes unless deletes.nil?
      post "/hotwire/canvas/#{@small.id}/shapes", params:, headers:
    end
end
