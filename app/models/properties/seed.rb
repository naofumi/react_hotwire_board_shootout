class Properties::Seed
  SMALL_ID = 1
  STRESS_ID = 2
  SMALL_TITLE = "Properties small"
  STRESS_TITLE = "Properties stress"
  SMALL_COUNT = 40
  STRESS_COUNT = 500
  STRESS_ID_OFFSET = 1_000

  # Fixed fixtures the contract suite can assert against.
  SMALL_FIXTURES = [
    {
      id: 1,
      shape_type: "rectangle",
      x: 40,
      y: 40,
      width: 120,
      height: 80,
      rotation: 0,
      corner_radius: 8,
      fill: "#e11d48",
      fill_opacity: 1.0,
      stroke: "#881337",
      stroke_width: 2,
      stroke_opacity: 1.0,
      opacity: 1.0,
      text: "",
      font_size: 16,
      font_weight: 400,
      text_align: "left",
      z_index: 0
    },
    {
      id: 2,
      shape_type: "ellipse",
      x: 200,
      y: 40,
      width: 100,
      height: 100,
      rotation: 15,
      corner_radius: 0,
      fill: "#2563eb",
      fill_opacity: 1.0,
      stroke: "#1e3a8a",
      stroke_width: 2,
      stroke_opacity: 1.0,
      opacity: 1.0,
      text: "",
      font_size: 16,
      font_weight: 400,
      text_align: "left",
      z_index: 1
    },
    {
      id: 3,
      shape_type: "text",
      x: 40,
      y: 160,
      width: 160,
      height: 32,
      rotation: 0,
      corner_radius: 0,
      fill: "#111827",
      fill_opacity: 1.0,
      stroke: "#111827",
      stroke_width: 0,
      stroke_opacity: 1.0,
      opacity: 1.0,
      text: "Properties Alpha",
      font_size: 18,
      font_weight: 700,
      text_align: "left",
      z_index: 2
    },
    {
      id: 4,
      shape_type: "rectangle",
      x: 220,
      y: 180,
      width: 90,
      height: 60,
      rotation: 0,
      corner_radius: 0,
      fill: "#16a34a",
      fill_opacity: 1.0,
      stroke: "#14532d",
      stroke_width: 1,
      stroke_opacity: 1.0,
      opacity: 1.0,
      text: "",
      font_size: 16,
      font_weight: 400,
      text_align: "left",
      z_index: 3
    },
    {
      id: 5,
      shape_type: "rectangle",
      x: 40,
      y: 240,
      width: 70,
      height: 50,
      rotation: 30,
      corner_radius: 4,
      fill: "#e11d48",
      fill_opacity: 0.8,
      stroke: "#881337",
      stroke_width: 1,
      stroke_opacity: 1.0,
      opacity: 1.0,
      text: "",
      font_size: 16,
      font_weight: 400,
      text_align: "left",
      z_index: 4
    }
  ].freeze

  def self.call
    new.call
  end

  def call
    Properties::Document.transaction do
      now = Time.current
      replace_documents!(now)
      replace_shapes!(now)
      sync_sqlite_sequence!(Properties::Document)
      sync_sqlite_sequence!(Properties::Shape)
    end

    {
      small: Properties::Document.find(SMALL_ID),
      stress: Properties::Document.find(STRESS_ID)
    }
  end

  private

  def replace_documents!(now)
    Properties::Shape.delete_all
    Properties::Document.delete_all
    Properties::Document.insert_all!([
      { id: SMALL_ID, title: SMALL_TITLE, created_at: now, updated_at: now },
      { id: STRESS_ID, title: STRESS_TITLE, created_at: now, updated_at: now }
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
    Properties::Shape.insert_all!(rows)
  end

  def shape_rows(document_id:, count:, id_offset:, fixtures:, now:)
    fixtures_by_id = fixtures.index_by { |row| row[:id] }

    Array.new(count) do |index|
      shape_id = id_offset + index + 1
      spec = fixtures_by_id[shape_id] || generated_shape(shape_id: shape_id, id_offset: id_offset)
      {
        id: shape_id,
        properties_document_id: document_id,
        shape_type: spec[:shape_type],
        x: spec[:x],
        y: spec[:y],
        width: spec[:width],
        height: spec[:height],
        rotation: spec[:rotation],
        corner_radius: spec[:corner_radius],
        fill: spec[:fill],
        fill_opacity: spec[:fill_opacity],
        stroke: spec[:stroke],
        stroke_width: spec[:stroke_width],
        stroke_opacity: spec[:stroke_opacity],
        opacity: spec[:opacity],
        constraint_left: false,
        constraint_right: false,
        constraint_top: false,
        constraint_bottom: false,
        constraint_center_h: false,
        constraint_center_v: false,
        text: spec[:text],
        font_size: spec[:font_size],
        font_weight: spec[:font_weight],
        text_align: spec[:text_align],
        z_index: spec[:z_index],
        created_at: now,
        updated_at: now
      }
    end
  end

  def generated_shape(shape_id:, id_offset:)
    local_index = shape_id - id_offset - 1
    type = %w[rectangle ellipse text][local_index % 3]
    col = local_index % 20
    row = local_index / 20
    # Keep fillers away from the fixed fixtures around (40,40)-(310,290).
    x = 360 + (col * 70)
    y = 40 + (row * 70)
    fills = %w[#f97316 #0ea5e9 #a855f7 #84cc16 #f43f5e]

    {
      shape_type: type,
      x: x,
      y: y,
      width: type == "text" ? 120 : 60,
      height: type == "text" ? 28 : 40,
      rotation: local_index.even? ? 0 : 10,
      corner_radius: type == "rectangle" ? (local_index % 5) : 0,
      fill: fills[local_index % fills.length],
      fill_opacity: 1.0,
      stroke: "#111827",
      stroke_width: 1,
      stroke_opacity: 1.0,
      opacity: 1.0,
      text: type == "text" ? "Shape #{shape_id}" : "",
      font_size: 14,
      font_weight: local_index.even? ? 400 : 700,
      text_align: "left",
      z_index: local_index
    }
  end

  def sync_sqlite_sequence!(model)
    connection = model.connection
    return unless connection.adapter_name.match?(/sqlite/i)

    max_id = model.maximum(:id).to_i
    quoted_name = connection.quote(model.table_name)
    exists = connection.select_value(
      "SELECT 1 FROM sqlite_sequence WHERE name = #{quoted_name}"
    )
    if exists
      connection.execute(
        "UPDATE sqlite_sequence SET seq = #{max_id} WHERE name = #{quoted_name}"
      )
    elsif max_id > 0
      connection.execute(
        "INSERT INTO sqlite_sequence (name, seq) VALUES (#{quoted_name}, #{max_id})"
      )
    end
  end
end
