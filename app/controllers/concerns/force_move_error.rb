module ForceMoveError
  extend ActiveSupport::Concern

  private

  def reject_forced_move_error
    return unless Rails.env.test?
    return unless request.headers["X-Force-Error"] == "move"

    render json: { error: "forced_move_failure" }, status: :unprocessable_entity
  end
end
