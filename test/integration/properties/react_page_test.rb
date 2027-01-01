require "test_helper"

class Properties::ReactPageTest < ActionDispatch::IntegrationTest
  setup do
    ViteRuby.instance.manifest.define_singleton_method(:resolve_entries) do |*names, **|
      { scripts: names.map { |name| "/vite-test/#{name}" }, imports: [], stylesheets: [] }
    end
    @documents = Properties::Seed.call
    @small = @documents.fetch(:small)
  end

  teardown do
    ViteRuby.instance.manifest.singleton_class.remove_method(:resolve_entries)
  end

  test "GET /react/properties/:document_id hydrates the document and mounts the properties entry" do
    get "/react/properties/#{@small.id}"

    assert_response :success
    assert_select "[data-testid=properties-root]"
    assert_select "[data-testid=properties-canvas]"
    assert_select "[data-testid=properties-panel][data-panel-empty=true]"
    assert_select "script#properties-document-data[type='application/json']"
    assert_match(/"title":"Properties small"/, response.body)
    assert_match(/"id":"1"/, response.body)
    assert_select "script[src='/vite-test/properties/react.ts']"
    assert_select "script[src='/vite-test/application.tsx']", count: 0
    assert_select "script[src='/vite-test/canvas/canvas.tsx']", count: 0
    assert Rails.root.join("frontend/properties/react.ts").file?
  end

  test "board and canvas pages do not load the properties entry" do
    get "/react"
    assert_response :success
    assert_select "script[src='/vite-test/properties/react.ts']", count: 0

    get "/react/canvas/1"
    assert_response :success
    assert_select "script[src='/vite-test/properties/react.ts']", count: 0
  end
end
