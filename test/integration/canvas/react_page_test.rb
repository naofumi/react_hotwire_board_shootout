require "test_helper"

class Canvas::ReactPageTest < ActionDispatch::IntegrationTest
  # The Rails CI job has no frontend build, so resolve Vite entries by name.
  setup do
    ViteRuby.instance.manifest.define_singleton_method(:resolve_entries) do |*names, **|
      { scripts: names.map { |name| "/vite-test/#{name}" }, imports: [], stylesheets: [] }
    end
  end

  teardown do
    ViteRuby.instance.manifest.singleton_class.remove_method(:resolve_entries)
  end

  test "GET /react/canvas/:document_id mounts the canvas entry with the document id" do
    get "/react/canvas/1"

    assert_response :success
    assert_select "#root[data-document-id='1']"
    assert_select "script[src='/vite-test/canvas/canvas.tsx']"
    assert_select "script[src='/vite-test/application.tsx']", count: 0
    assert Rails.root.join("frontend/canvas/canvas.tsx").file?
  end

  test "the board page does not load the canvas entry" do
    get "/react"

    assert_response :success
    assert_select "script[src='/vite-test/application.tsx']"
    assert_select "script[src='/vite-test/canvas/canvas.tsx']", count: 0
  end
end
