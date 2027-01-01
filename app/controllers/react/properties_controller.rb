module React
  class PropertiesController < ApplicationController
    layout false

    def show
      @document = Properties::Document.includes(:shapes).find(params[:document_id])
    end
  end
end
