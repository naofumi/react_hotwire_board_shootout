module Hotwire
  module Actions
    module PropertiesHelper
      CONTROLLER = "properties-actions--fields"

      FIELD_ACTIONS = [
        "focus->#{CONTROLLER}#focusField",
        "blur->#{CONTROLLER}#blurField",
        "keydown.enter->#{CONTROLLER}#commitOnEnter:prevent",
        "keydown.esc->#{CONTROLLER}#cancelOnEscape:prevent"
      ].join(" ").freeze

      SELECT_ACTIONS = [
        "focus->#{CONTROLLER}#focusField",
        "blur->#{CONTROLLER}#blurField",
        "change->#{CONTROLLER}#changeSelect",
        "keydown.enter->#{CONTROLLER}#commitOnEnter:prevent",
        "keydown.esc->#{CONTROLLER}#cancelOnEscape:prevent"
      ].join(" ").freeze

      CONSTRAINT_ACTIONS = "change->#{CONTROLLER}#toggleConstraint".freeze
      ALIGN_ACTIONS = "click->#{CONTROLLER}#alignSelection".freeze
      DISTRIBUTE_ACTIONS = "click->#{CONTROLLER}#distributeSelection".freeze
      TEXT_ALIGN_ACTIONS = "click->#{CONTROLLER}#setTextAlign".freeze

      GEOMETRY_FIELDS = [
        { testid: "prop-x", prop: "x", label: "X", inputmode: "numeric" },
        { testid: "prop-y", prop: "y", label: "Y", inputmode: "numeric" },
        { testid: "prop-width", prop: "width", label: "W", inputmode: "numeric" },
        { testid: "prop-height", prop: "height", label: "H", inputmode: "numeric" },
        { testid: "prop-rotation", prop: "rotation", label: "°", inputmode: "numeric" },
        { testid: "prop-corner-radius", prop: "corner-radius", label: "Radius", inputmode: "numeric", hidden: true }
      ].freeze

      APPEARANCE_FIELDS = [
        { testid: "prop-fill", prop: "fill", label: "Fill" },
        { testid: "prop-fill-opacity", prop: "fill-opacity", label: "Fill opacity", inputmode: "decimal" },
        { testid: "prop-stroke", prop: "stroke", label: "Stroke" },
        { testid: "prop-stroke-width", prop: "stroke-width", label: "Stroke width", inputmode: "numeric" },
        { testid: "prop-stroke-opacity", prop: "stroke-opacity", label: "Stroke opacity", inputmode: "decimal" },
        { testid: "prop-opacity", prop: "opacity", label: "Opacity", inputmode: "decimal" }
      ].freeze

      ALIGN_BUTTONS = [
        { testid: "btn-align-left", edge: "left", label: "Left" },
        { testid: "btn-align-center", edge: "center", label: "Center" },
        { testid: "btn-align-right", edge: "right", label: "Right" },
        { testid: "btn-align-top", edge: "top", label: "Top" },
        { testid: "btn-align-middle", edge: "middle", label: "Middle" },
        { testid: "btn-align-bottom", edge: "bottom", label: "Bottom" }
      ].freeze

      DISTRIBUTE_BUTTONS = [
        { testid: "btn-distribute-h", axis: "horizontal", label: "Distribute H" },
        { testid: "btn-distribute-v", axis: "vertical", label: "Distribute V" }
      ].freeze

      CONSTRAINT_FIELDS = [
        { testid: "prop-constraint-left", prop: "constraint-left", label: "Left" },
        { testid: "prop-constraint-right", prop: "constraint-right", label: "Right" },
        { testid: "prop-constraint-top", prop: "constraint-top", label: "Top" },
        { testid: "prop-constraint-bottom", prop: "constraint-bottom", label: "Bottom" },
        { testid: "prop-constraint-center-h", prop: "constraint-center-h", label: "Center H" },
        { testid: "prop-constraint-center-v", prop: "constraint-center-v", label: "Center V" }
      ].freeze

      TEXT_FIELDS = [
        { testid: "prop-text", prop: "text", label: "Text", kind: :text },
        { testid: "prop-font-size", prop: "font-size", label: "Size", kind: :number },
        { testid: "prop-font-weight", prop: "font-weight", label: "Weight", kind: :font_weight }
      ].freeze

      TEXT_ALIGN_BUTTONS = [
        { testid: "btn-text-align-left", align: "left", label: "Left" },
        { testid: "btn-text-align-center", align: "center", label: "Center" },
        { testid: "btn-text-align-right", align: "right", label: "Right" }
      ].freeze

      FONT_WEIGHT_OPTIONS = [ 400, 700 ].freeze
    end
  end
end
