Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  get "react", to: "react#show"
  get "react/cards/:id", to: "react#show"
  get "react/canvas/:document_id", to: "react/canvas#show"
  get "react/properties/:document_id", to: "react/properties#show"

  namespace :hotwire do
    root to: "boards#show"
    get "cards/:id", to: "boards#show", as: :card
    post "moves", to: "moves#create"

    namespace :canvas do
      get ":document_id", to: "documents#show", as: :document
      post ":document_id/shapes", to: "shapes#create", as: :shapes
    end

    namespace :properties do
      get ":document_id", to: "documents#show", as: :document
    end
  end

  namespace :hotwire_actions, module: "hotwire/actions" do
    namespace :properties do
      get ":document_id", to: "documents#show", as: :document
    end
  end

  namespace :api do
    get "board", to: "boards#show"
    get "cards/:id", to: "cards#show"
    post "moves", to: "moves#create"

    namespace :canvas do
      get "documents/:id", to: "documents#show"
      post "documents/:document_id/shapes", to: "shapes#create"
    end
  end

  if Rails.env.test?
    namespace :test do
      post "board/reset", to: "boards#reset"
      post "board/move", to: "boards#move"
      post "canvas/reset", to: "canvas#reset"
    end
  end
end
