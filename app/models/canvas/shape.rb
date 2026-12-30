class Canvas::Shape < ApplicationRecord
  self.table_name = "canvas_shapes"

  TYPES = %w[rectangle ellipse text].freeze

  belongs_to :document,
    class_name: "Canvas::Document",
    foreign_key: :canvas_document_id,
    inverse_of: :shapes

  validates :shape_type, presence: true, inclusion: { in: TYPES }
  validates :x, :y, :z_index, presence: true
  validates :width, :height, presence: true, unless: :text_shape?
  validates :text, presence: true, if: :text_shape?

  def text_shape?
    shape_type == "text"
  end

  def as_api_json
    payload = {
      id: id.to_s,
      type: shape_type,
      x: x,
      y: y,
      z_index: z_index
    }
    payload[:width] = width unless width.nil?
    payload[:height] = height unless height.nil?
    payload[:text] = text unless text.nil?
    payload
  end
end
