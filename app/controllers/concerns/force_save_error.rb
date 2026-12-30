module ForceSaveError
  extend ActiveSupport::Concern

  private

  def reject_forced_save_error
    return unless Rails.env.test?
    return unless request.headers["X-Force-Error"] == "save"

    render json: { error: "forced_save_failure" }, status: :unprocessable_entity
  end
end
