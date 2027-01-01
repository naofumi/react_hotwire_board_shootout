class Properties::Shape < ApplicationRecord
  self.table_name = "properties_shapes"

  TYPES = %w[rectangle ellipse text].freeze
  TEXT_ALIGNS = %w[left center right].freeze

  belongs_to :document,
    class_name: "Properties::Document",
    foreign_key: :properties_document_id,
    inverse_of: :shapes

  validates :shape_type, presence: true, inclusion: { in: TYPES }
  validates :x, :y, :width, :height, :z_index, presence: true
  validates :text_align, inclusion: { in: TEXT_ALIGNS }

  def as_client_json
    {
      id: id.to_s,
      type: shape_type,
      x: x,
      y: y,
      width: width,
      height: height,
      rotation: rotation,
      cornerRadius: corner_radius,
      fill: fill,
      fillOpacity: fill_opacity,
      stroke: stroke,
      strokeWidth: stroke_width,
      strokeOpacity: stroke_opacity,
      opacity: opacity,
      constraintLeft: constraint_left,
      constraintRight: constraint_right,
      constraintTop: constraint_top,
      constraintBottom: constraint_bottom,
      constraintCenterH: constraint_center_h,
      constraintCenterV: constraint_center_v,
      text: text,
      fontSize: font_size,
      fontWeight: font_weight,
      textAlign: text_align,
      zIndex: z_index
    }
  end
end
