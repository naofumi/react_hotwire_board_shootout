# frozen_string_literal: true

if ENV["SCORECARD_HTTP"] == "1"
  Rails.application.configure do
    config.force_ssl = false
    config.assume_ssl = false
  end
end
