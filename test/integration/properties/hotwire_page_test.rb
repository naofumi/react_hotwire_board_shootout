require "test_helper"

class Properties::HotwirePageTest < ActionDispatch::IntegrationTest
  setup do
    @documents = Properties::Seed.call
    @small = @documents.fetch(:small)
    @stress = @documents.fetch(:stress)
  end

  test "GET /hotwire/properties/:id hydrates the small document and mounts the shared canvas host" do
    get "/hotwire/properties/#{@small.id}"

    assert_response :success
    assert_select "body.properties-page", count: 0
    assert_select "[data-testid=properties-root].properties-page:not([data-controller])"
    assert_select "[data-testid=properties-canvas]"
    assert_select "[data-testid=properties-panel][data-controller=?]", "properties--mount properties--fields"
    assert_select "[data-testid=prop-x]"
    assert_select "[data-testid=prop-corner-radius]"
    assert_select "[data-testid=prop-fill]"
    assert_select "[data-testid=prop-opacity]"
    assert_select "[data-testid=btn-align-left]"
    assert_select "[data-testid=btn-distribute-h]"
    assert_select "[data-testid=section-constraints]"
    assert_select "[data-testid=prop-constraint-left]"
    assert_select "[data-testid=section-text][hidden]"
    assert_select "[data-testid=prop-text]"
    assert_select "[data-testid=prop-font-weight]"
    assert_select "[data-testid=btn-text-align-left]"
    assert_select "script#properties-document-data[type='application/json']"
    assert_match(/"title":"Properties small"/, response.body)
    assert_match %r{href="/assets/properties[^"]*\.css"}, response.body
    assert_match %r{import "properties"}, response.body
    assert_no_match %r{import "application"}, response.body
    assert_no_match %r{import "canvas"}, response.body
    assert_no_match %r{vite-test/properties/hotwire}, response.body
    assert_no_match %r{vite-dev/properties/hotwire}, response.body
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

  test "properties layout loads the properties entry and shared modules, not board or canvas assets" do
    get "/hotwire/properties/#{@small.id}"

    assert_response :success
    assert_includes modulepreloads(response.body), matching_asset(response.body, "properties")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/properties/mount_controller")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/properties/fields_controller")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/properties/display")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "shared/properties/boot")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "shared/properties/store")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "shared/properties/renderer")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "shared/properties/geometry")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "controllers/board_controller")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "canvas")
    assert_no_match %r{href="/assets/hotwire_canvas}, response.body
    assert_no_match %r{href="/assets/hotwire[^_]}, response.body
  end

  test "board page still boots the board controllers entry without properties JS" do
    Board::Seed.call
    get "/hotwire"

    assert_response :success
    assert_match %r{import "application"}, response.body
    assert_no_match %r{import "properties"}, response.body
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/board_controller")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "properties")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "controllers/properties/mount_controller")
    assert_select "main[data-controller=?]", "board"
  end

  private

    def modulepreloads(body)
      body.scan(%r{rel="modulepreload" href="([^"]+)"}).flatten
    end

    def matching_asset(body, logical_name)
      match = body.match(%r{"#{Regexp.escape(logical_name)}":\s*"([^"]+)"})
      assert match, "importmap missing #{logical_name}"
      match[1]
    end
end
