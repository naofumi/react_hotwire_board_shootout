# Be sure to restart your server when you modify this file.

# Version of your assets, change this if you want to expire all your assets.
Rails.application.config.assets.version = "1.0"

# Shared properties ES modules live under frontend/shared and are loaded by
# Hotwire via importmap (Propshaft) and by React via the Vite alias.
Rails.application.config.assets.paths << Rails.root.join("frontend")
