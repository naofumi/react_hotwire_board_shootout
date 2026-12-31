module Hotwire
  module CanvasHelper
    TemplateShape = Struct.new(
      :id, :shape_type, :x, :y, :width, :height, :z_index, :text,
      keyword_init: true
    )

    def canvas_template_shape(type)
      case type
      when "text"
        TemplateShape.new(
          id: 0,
          shape_type: "text",
          x: 0,
          y: 0,
          width: nil,
          height: nil,
          z_index: 0,
          text: "Text"
        )
      else
        TemplateShape.new(
          id: 0,
          shape_type: type,
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          z_index: 0,
          text: nil
        )
      end
    end
  end
end
