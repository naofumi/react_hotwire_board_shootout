class Canvas::Document < ApplicationRecord
  self.table_name = "canvas_documents"

  has_many :shapes,
    -> { order(:z_index) },
    class_name: "Canvas::Shape",
    foreign_key: :canvas_document_id,
    inverse_of: :document,
    dependent: :destroy

  validates :title, presence: true, uniqueness: true
  validates :save_seq, presence: true, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validates :save_epoch, presence: true, numericality: { only_integer: true, greater_than_or_equal_to: 0 }

  def as_api_json
    {
      document: {
        id: id.to_s,
        title: title,
        save_seq: save_seq,
        save_epoch: save_epoch,
        shapes: shapes.map(&:as_api_json)
      }
    }
  end
end
