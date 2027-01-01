require "test_helper"

class Properties::HotwirePageTest < ActionDispatch::IntegrationTest
  setup do
    ViteRuby.instance.manifest.define_singleton_method(:resolve_entries) do |*names, **|
      { scripts: names.map { |name| "/vite-test/#{name}" }, imports: [], stylesheets: [] }
    end
    @documents = Properties::Seed.call
    @small = @documents.fetch(:small)
    @stress = @documents.fetch(:stress)
  end

  teardown do
    ViteRuby.instance.manifest.singleton_class.remove_method(:resolve_entries)
  end

  test "GET /hotwire/properties/:id hydrates the small document and mounts the shared canvas host" do
    get "/hotwire/properties/#{@small.id}"

    assert_response :success
    assert_select "[data-testid=properties-root]"
    assert_select "[data-testid=properties-canvas]"
    assert_select "[data-testid=properties-panel][data-panel-empty=true]"
    assert_select "script#properties-document-data[type='application/json']"
    assert_match(/"title":"Properties small"/, response.body)
    assert_select "script[src='/vite-test/properties/hotwire.ts']"
    assert_select "script[src='/vite-test/application.tsx']", count: 0
    assert_select "script[src='/vite-test/canvas/canvas.tsx']", count: 0
    assert_no_match(/import "application"/, response.body)
    assert_no_match(/import "canvas"/, response.body)
  end

  test "GET /hotwire/properties/:id hydrates the stress document" do
    get "/hotwire/properties/#{@stress.id}"

    assert_response :success
    assert_match(/"title":"Properties stress"/, response.body)
    shapes = JSON.parse(css_select("script#properties-document-data").first.text).fetch("shapes")
    assert_equal 500, shapes.length
  end

  test "GET /hotwire/properties/:id returns not found for a missing document" do
    get "/hotwire/properties/999999"
    assert_response :not_found
  end
end
