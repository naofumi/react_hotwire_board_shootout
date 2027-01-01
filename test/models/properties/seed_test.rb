require "test_helper"

class Properties::SeedTest < ActiveSupport::TestCase
  setup do
    @documents = Properties::Seed.call
    @small = @documents.fetch(:small)
    @stress = @documents.fetch(:stress)
  end

  test "seeds the small and stress documents with fixed counts and fixtures" do
    assert_equal "Properties small", @small.title
    assert_equal "Properties stress", @stress.title
    assert_equal 40, @small.shapes.count
    assert_equal 500, @stress.shapes.count

    rect = @small.shapes.find(1)
    ellipse = @small.shapes.find(2)
    text = @small.shapes.find(3)

    assert_equal "rectangle", rect.shape_type
    assert_equal [ 40, 40, 120, 80, 8, "#e11d48" ], [
      rect.x, rect.y, rect.width, rect.height, rect.corner_radius, rect.fill
    ]

    assert_equal "ellipse", ellipse.shape_type
    assert_equal [ 200, 40, 100, 100, "#2563eb", 15 ], [
      ellipse.x, ellipse.y, ellipse.width, ellipse.height, ellipse.fill, ellipse.rotation
    ]

    assert_equal "text", text.shape_type
    assert_equal "Properties Alpha", text.text
    assert_equal [ 40, 160, 160, 32, 18, 700 ], [
      text.x, text.y, text.width, text.height, text.font_size, text.font_weight
    ]
  end

  test "client json uses camelCase keys matching the shared store shape" do
    payload = @small.as_client_json
    shape = payload.fetch(:shapes).first

    assert_equal @small.id.to_s, payload.fetch(:id)
    assert_equal "1", shape.fetch(:id)
    assert_equal "rectangle", shape.fetch(:type)
    assert shape.key?(:cornerRadius)
    assert shape.key?(:fillOpacity)
    assert shape.key?(:constraintLeft)
    assert shape.key?(:textAlign)
    assert shape.key?(:zIndex)
  end
end
