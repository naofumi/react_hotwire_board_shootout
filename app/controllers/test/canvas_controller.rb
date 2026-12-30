module Test
  class CanvasController < ApplicationController
    protect_from_forgery with: :null_session

    def reset
      documents = Canvas::Seed.call
      render json: {
        documents: [
          documents.fetch(:small).as_api_json.fetch(:document),
          documents.fetch(:stress).as_api_json.fetch(:document)
        ]
      }
    end
  end
end
