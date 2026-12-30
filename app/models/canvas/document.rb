class Canvas::Document < ApplicationRecord
  self.table_name = "canvas_documents"

  has_many :shapes,
    -> { order(:z_index) },
    class_name: "Canvas::Shape",
    foreign_key: :canvas_document_id,
    inverse_of: :document,
    dependent: :destroy

  validates :title, presence: true, uniqueness: true

  def as_api_json
    {
      document: {
        id: id.to_s,
        title: title,
        shapes: shapes.map(&:as_api_json)
      }
    }
  end
end
