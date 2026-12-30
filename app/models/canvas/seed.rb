class Canvas::Seed
  SMALL_ID = 1
  STRESS_ID = 2
  SMALL_TITLE = "Canvas small"
  STRESS_TITLE = "Canvas stress"
  SMALL_COUNT = 200
  STRESS_COUNT = 2_000
  STRESS_ID_OFFSET = 1_000

  # Fixture geometry the Playwright suite hard-codes.
  SMALL_FIXTURES = [
    { id: 1, shape_type: "rectangle", x: 100, y: 100, width: 120, height: 80, z_index: 0, text: nil },
    { id: 2, shape_type: "ellipse", x: 280, y: 100, width: 100, height: 100, z_index: 1, text: nil },
    { id: 3, shape_type: "text", x: 100, y: 240, width: nil, height: nil, z_index: 2, text: "Label Alpha" },
    { id: 4, shape_type: "rectangle", x: 140, y: 140, width: 60, height: 50, z_index: 3, text: nil }
  ].freeze

  def self.call
    new.call
  end

  def call
    Canvas::Document.transaction do
      now = Time.current
      replace_documents!(now)
      replace_shapes!(now)
      sync_sqlite_sequence!("canvas_documents")
      sync_sqlite_sequence!("canvas_shapes")
    end

    {
      small: Canvas::Document.find(SMALL_ID),
      stress: Canvas::Document.find(STRESS_ID)
    }
  end

  private

  def replace_documents!(now)
    Canvas::Shape.delete_all
    Canvas::Document.delete_all
    Canvas::Document.insert_all!([
      { id: SMALL_ID, title: SMALL_TITLE, save_seq: 0, save_epoch: 0, created_at: now, updated_at: now },
      { id: STRESS_ID, title: STRESS_TITLE, save_seq: 0, save_epoch: 0, created_at: now, updated_at: now }
    ])
  end

  def replace_shapes!(now)
    rows = shape_rows(
      document_id: SMALL_ID,
      count: SMALL_COUNT,
      id_offset: 0,
      fixtures: SMALL_FIXTURES,
      now: now
    ) + shape_rows(
      document_id: STRESS_ID,
      count: STRESS_COUNT,
      id_offset: STRESS_ID_OFFSET,
      fixtures: [],
      now: now
    )
    Canvas::Shape.insert_all!(rows)
  end

  def shape_rows(document_id:, count:, id_offset:, fixtures:, now:)
    fixtures_by_id = fixtures.index_by { |row| row[:id] }

    Array.new(count) do |index|
      shape_id = id_offset + index + 1
      spec = fixtures_by_id[shape_id] || generated_shape(shape_id: shape_id, id_offset: id_offset)
      {
        id: shape_id,
        canvas_document_id: document_id,
        shape_type: spec[:shape_type],
        x: spec[:x],
        y: spec[:y],
        width: spec[:width],
        height: spec[:height],
        text: spec[:text],
        z_index: spec[:z_index],
        created_at: now,
        updated_at: now
      }
    end
  end

  # Place filler shapes away from suite click/marquee/create empty space:
  # viewport (8,8)-(24,24), create rect (420,60)-(520,140), create text (420,200),
  # and the known fixtures around (100,100)-(380,290).
  def generated_shape(shape_id:, id_offset:)
    local_index = shape_id - id_offset - 1
    type = %w[rectangle ellipse text][local_index % 3]
    col = local_index % 20
    row = local_index / 20
    x = 600 + (col * 90)
    y = 40 + (row * 90)

    {
      id: shape_id,
      shape_type: type,
      x: x,
      y: y,
      width: type == "text" ? nil : 70,
      height: type == "text" ? nil : 50,
      text: type == "text" ? "Shape #{shape_id}" : nil,
      z_index: local_index
    }
  end

  def sync_sqlite_sequence!(table)
    return unless Canvas::Document.connection.adapter_name.match?(/sqlite/i)

    max_id = Canvas::Document.connection.select_value("SELECT MAX(id) FROM #{table}").to_i
    quoted = Canvas::Document.connection.quote(table)
    exists = Canvas::Document.connection.select_value(
      "SELECT 1 FROM sqlite_sequence WHERE name = #{quoted}"
    )
    if exists
      Canvas::Document.connection.execute(
        "UPDATE sqlite_sequence SET seq = #{max_id} WHERE name = #{quoted}"
      )
    elsif max_id > 0
      Canvas::Document.connection.execute(
        "INSERT INTO sqlite_sequence (name, seq) VALUES (#{quoted}, #{max_id})"
      )
    end
  end
end
