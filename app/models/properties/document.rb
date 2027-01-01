class Properties::Document < ApplicationRecord
  self.table_name = "properties_documents"

  has_many :shapes,
    -> { order(:z_index) },
    class_name: "Properties::Shape",
    foreign_key: :properties_document_id,
    inverse_of: :document,
    dependent: :destroy

  validates :title, presence: true, uniqueness: true

  def as_client_json
    {
      id: id.to_s,
      title: title,
      shapes: shapes.map(&:as_client_json)
    }
  end
end
