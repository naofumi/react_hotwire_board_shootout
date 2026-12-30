require "test_helper"

class Canvas::UpdateShapesTest < ActiveSupport::TestCase
  setup do
    @documents = Canvas::Seed.call
    @small = @documents.fetch(:small)
    @next_seq = 1
    @epoch = 0
  end

  test "seed fixtures match the Playwright geometry contract" do
    assert_equal 200, @small.shapes.count
    assert_equal 0, @small.save_seq
    assert_equal 0, @small.save_epoch
    assert_equal(
      [ 100, 100, 120, 80, "rectangle", 0 ],
      shape(1).then { |s| [ s.x, s.y, s.width, s.height, s.shape_type, s.z_index ] }
    )
    assert_equal(
      [ 280, 100, 100, 100, "ellipse", 1 ],
      shape(2).then { |s| [ s.x, s.y, s.width, s.height, s.shape_type, s.z_index ] }
    )
    assert_equal(
      [ 100, 240, "Label Alpha", "text", 2 ],
      shape(3).then { |s| [ s.x, s.y, s.text, s.shape_type, s.z_index ] }
    )
    assert_equal(
      [ 140, 140, 60, 50, "rectangle", 3 ],
      shape(4).then { |s| [ s.x, s.y, s.width, s.height, s.shape_type, s.z_index ] }
    )
  end

  test "stress seed has two thousand shapes with stable ids" do
    stress = @documents.fetch(:stress)
    assert_equal 2, stress.id
    assert_equal 2_000, stress.shapes.count
    assert_equal (1001..3000).to_a, stress.shapes.order(:id).pluck(:id)
  end

  test "updating geometry persists absolute values and advances save_seq" do
    update(upserts: [ { id: 1, x: 140, y: 120 } ])

    shape(1).reload
    assert_equal 140, shape(1).x
    assert_equal 120, shape(1).y
    assert_equal 1, @small.reload.save_seq
    assert_equal 0, @small.save_epoch
  end

  test "creating a shape without an id assigns one and keeps sibling fixtures" do
    document = update(
      upserts: [ { type: "rectangle", x: 420, y: 60, width: 100, height: 80, z_index: 200 } ]
    )

    created = document.shapes.order(:id).last
    assert_operator created.id, :>, 200
    assert_equal "rectangle", created.shape_type
    assert_equal 200, document.shapes.where(id: 1..200).count
  end

  test "creating with an explicit id restores a deleted shape for undo" do
    update(deletes: [ 1 ])
    assert_nil Canvas::Shape.find_by(id: 1)

    update(
      upserts: [ {
        id: 1,
        type: "rectangle",
        x: 100,
        y: 100,
        width: 120,
        height: 80,
        z_index: 0
      } ]
    )

    restored = shape(1)
    assert_equal [ 100, 100, 120, 80 ], [ restored.x, restored.y, restored.width, restored.height ]
  end

  test "deletes remove shapes from the document" do
    update(deletes: [ 4 ])
    assert_nil Canvas::Shape.find_by(id: 4)
    assert_equal 199, @small.shapes.count
  end

  test "an invalid upsert raises and writes nothing without bumping epoch" do
    before = rows

    assert_raises(Canvas::UpdateShapes::InvalidUpdate) do
      update(upserts: [ { id: 1, type: "triangle" } ])
    end
    assert_equal before, rows
    assert_equal 0, @small.reload.save_seq
    assert_equal 0, @small.save_epoch
  end

  test "fractional geometry is rejected for float and decimal-looking string" do
    before = rows

    error = assert_raises(Canvas::UpdateShapes::InvalidUpdate) do
      Canvas::UpdateShapes.call(
        document_id: @small.id,
        seq: 1,
        epoch: 0,
        upserts: [ { id: 1, x: 140.5 } ]
      )
    end
    assert_match(/x must be an integer/, error.message)
    assert_equal before, rows

    error = assert_raises(Canvas::UpdateShapes::InvalidUpdate) do
      Canvas::UpdateShapes.call(
        document_id: @small.id,
        seq: 1,
        epoch: 0,
        upserts: [ { id: 1, x: "140.5" } ]
      )
    end
    assert_match(/x must be an integer/, error.message)
    assert_equal before, rows
  end

  test "whole-number float and digit string are accepted the same way" do
    Canvas::UpdateShapes.call(
      document_id: @small.id,
      seq: 1,
      epoch: 0,
      upserts: [ { id: 1, x: 150.0 } ]
    )
    assert_equal 150, shape(1).reload.x

    Canvas::UpdateShapes.call(
      document_id: @small.id,
      seq: 2,
      epoch: 0,
      upserts: [ { id: 1, x: "160" } ]
    )
    assert_equal 160, shape(1).reload.x
  end

  test "leading-zero digit strings parse as base-10" do
    Canvas::UpdateShapes.call(
      document_id: @small.id,
      seq: 1,
      epoch: 0,
      upserts: [ { id: 1, x: "010" } ]
    )
    assert_equal 10, shape(1).reload.x
  end

  test "early arrival without a predecessor times out as predecessor_pending" do
    base_x = shape(1).x

    error = assert_raises(Canvas::UpdateShapes::SequenceError) do
      Canvas::UpdateShapes.call(
        document_id: @small.id,
        seq: 2,
        epoch: 0,
        upserts: [ { id: 1, x: base_x + 2 } ]
      )
    end
    assert_equal "predecessor_pending", error.code
    assert_equal 0, error.save_seq
    assert_equal base_x, shape(1).reload.x
  end

  test "early arrival waits for the predecessor then applies without a client resend" do
    base_x = shape(1).x

    early = Thread.new do
      ActiveRecord::Base.connection_pool.with_connection do
        Canvas::UpdateShapes.call(
          document_id: @small.id,
          seq: 2,
          epoch: 0,
          upserts: [ { id: 1, x: base_x + 2 } ]
        )
      end
    end

    sleep 0.05
    Canvas::UpdateShapes.call(
      document_id: @small.id,
      seq: 1,
      epoch: 0,
      upserts: [ { id: 1, x: base_x + 1 } ]
    )

    early.join
    assert_equal base_x + 2, shape(1).reload.x
    assert_equal 2, @small.reload.save_seq
  end

  test "forced error that arrives before its predecessor still fails after the wait" do
    base_x = shape(1).x

    force = Thread.new do
      ActiveRecord::Base.connection_pool.with_connection do
        Canvas::UpdateShapes.call(
          document_id: @small.id,
          seq: 2,
          epoch: 0,
          upserts: [ { id: 1, x: base_x + 2 } ],
          force_error: true
        )
      rescue => e
        e
      end
    end

    sleep 0.05
    Canvas::UpdateShapes.call(
      document_id: @small.id,
      seq: 1,
      epoch: 0,
      upserts: [ { id: 1, x: base_x + 1 } ]
    )

    error = force.value
    assert_instance_of Canvas::UpdateShapes::ForcedError, error
    assert_equal 1, error.save_seq
    assert_equal 1, error.save_epoch
    assert_equal base_x + 1, shape(1).reload.x
    assert_equal 1, @small.reload.save_seq
    assert_equal 1, @small.save_epoch
  end

  test "forced error bumps epoch so a stale later seq from the dropped chain cannot apply" do
    base_x = shape(1).x

    Canvas::UpdateShapes.call(
      document_id: @small.id,
      seq: 1,
      epoch: 0,
      upserts: [ { id: 1, x: base_x + 1 } ]
    )

    error = assert_raises(Canvas::UpdateShapes::ForcedError) do
      Canvas::UpdateShapes.call(
        document_id: @small.id,
        seq: 2,
        epoch: 0,
        upserts: [ { id: 1, x: base_x + 2 } ],
        force_error: true
      )
    end
    assert_equal 1, error.save_seq
    assert_equal 1, error.save_epoch
    assert_equal base_x + 1, shape(1).reload.x
    assert_equal 1, @small.reload.save_seq
    assert_equal 1, @small.save_epoch

    stale = assert_raises(Canvas::UpdateShapes::SequenceError) do
      Canvas::UpdateShapes.call(
        document_id: @small.id,
        seq: 3,
        epoch: 0,
        upserts: [ { id: 1, x: base_x + 3 } ]
      )
    end
    assert_equal "stale_epoch", stale.code
    assert_equal base_x + 1, shape(1).reload.x

    Canvas::UpdateShapes.call(
      document_id: @small.id,
      seq: 2,
      epoch: 1,
      upserts: [ { id: 1, x: base_x + 10 } ]
    )
    assert_equal base_x + 10, shape(1).reload.x
    assert_equal 2, @small.reload.save_seq
    assert_equal 1, @small.save_epoch

    stale_again = assert_raises(Canvas::UpdateShapes::SequenceError) do
      Canvas::UpdateShapes.call(
        document_id: @small.id,
        seq: 3,
        epoch: 0,
        upserts: [ { id: 1, x: base_x + 3 } ]
      )
    end
    assert_equal "stale_epoch", stale_again.code
    assert_equal base_x + 10, shape(1).reload.x
  end

  test "upserting a shape onto another document raises and writes nothing" do
    stress = @documents.fetch(:stress)
    before = rows

    error = assert_raises(Canvas::UpdateShapes::InvalidUpdate) do
      Canvas::UpdateShapes.call(
        document_id: stress.id,
        seq: 1,
        epoch: 0,
        upserts: [ { id: 1, type: "rectangle", x: 1, y: 1, width: 10, height: 10, z_index: 0 } ]
      )
    end
    assert_equal "shape belongs to another document", error.message
    assert_equal before, rows
  end

  test "filler shapes stay clear of suite empty-space regions" do
    forbidden = [
      { x: 8, y: 8, w: 16, h: 16 },
      { x: 420, y: 60, w: 100, h: 80 },
      { x: 410, y: 190, w: 40, h: 40 }
    ]

    @small.shapes.where("id > 4").find_each do |shape|
      next if shape.text_shape?

      forbidden.each do |region|
        refute shapes_intersect?(shape, region), "shape #{shape.id} intersects #{region}"
      end
    end
  end

  private

  def update(upserts: [], deletes: [])
    seq = @next_seq
    @next_seq += 1
    Canvas::UpdateShapes.call(document_id: @small.id, seq:, epoch: @epoch, upserts:, deletes:)
  end

  def shape(id)
    Canvas::Shape.find(id)
  end

  def rows
    Canvas::Shape.order(:id).pluck(:id, :canvas_document_id, :shape_type, :x, :y, :width, :height, :text, :z_index)
  end

  def shapes_intersect?(shape, region)
    return false if shape.width.nil? || shape.height.nil?

    shape.x < region[:x] + region[:w] &&
      shape.x + shape.width > region[:x] &&
      shape.y < region[:y] + region[:h] &&
      shape.y + shape.height > region[:y]
  end
end
