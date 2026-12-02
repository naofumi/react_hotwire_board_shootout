class Card < ApplicationRecord
  belongs_to :column, inverse_of: :cards

  validates :title, presence: true
  validates :position, presence: true, uniqueness: { scope: :column_id }
  validate :title_unique_on_board

  private

  def title_unique_on_board
    return if column.blank? || title.blank?

    scope = Card.joins(:column).where(columns: { board_id: column.board_id }, title: title)
    scope = scope.where.not(id: id) if persisted?
    errors.add(:title, "has already been taken on this board") if scope.exists?
  end
end
