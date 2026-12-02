class Column < ApplicationRecord
  belongs_to :board, inverse_of: :columns
  has_many :cards, -> { order(:position) }, dependent: :destroy, inverse_of: :column

  validates :title, presence: true, uniqueness: { scope: :board_id }
  validates :position, presence: true, uniqueness: { scope: :board_id }
end
