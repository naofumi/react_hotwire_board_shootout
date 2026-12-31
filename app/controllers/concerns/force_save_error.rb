module ForceSaveError
  extend ActiveSupport::Concern

  private

  def forced_save_error?
    Rails.env.test? && request.headers["X-Force-Error"] == "save"
  end
end
