module React
  class CanvasController < ApplicationController
    layout false

    def show
      @document_id = params[:document_id]
    end
  end
end
