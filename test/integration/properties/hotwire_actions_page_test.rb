require "test_helper"

class Properties::HotwireActionsPageTest < ActionDispatch::IntegrationTest
  setup do
    @documents = Properties::Seed.call
    @small = @documents.fetch(:small)
    @stress = @documents.fetch(:stress)
  end

  test "GET /hotwire_actions/properties/:id hydrates the small document and mounts the shared canvas host" do
    get "/hotwire_actions/properties/#{@small.id}"

    assert_response :success
    assert_select "[data-testid=properties-root].properties-page:not([data-controller])"
    assert_select "[data-testid=properties-canvas]"
    assert_select "[data-testid=properties-panel][data-controller=?]", "properties-actions--mount properties-actions--fields"
    assert_select "script#properties-document-data[type='application/json']"
    assert_match(/"title":"Properties small"/, response.body)
    assert_match %r{href="/assets/properties[^"]*\.css"}, response.body
    assert_match %r{import "properties_actions"}, response.body
    assert_no_match %r{import "properties"}, response.body
    assert_no_match %r{import "application"}, response.body
    assert_no_match %r{import "canvas"}, response.body
  end

  test "GET /hotwire_actions/properties/:id hydrates the stress document" do
    get "/hotwire_actions/properties/#{@stress.id}"

    assert_response :success
    assert_match(/"title":"Properties stress"/, response.body)
    shapes = JSON.parse(css_select("script#properties-document-data").first.text).fetch("shapes")
    assert_equal 500, shapes.length
  end

  test "GET /hotwire_actions/properties/:id returns not found for a missing document" do
    get "/hotwire_actions/properties/999999"
    assert_response :not_found
  end

  test "actions layout loads the properties_actions entry and shared modules, not the hand-wired panel" do
    get "/hotwire_actions/properties/#{@small.id}"

    assert_response :success
    assert_includes modulepreloads(response.body), matching_asset(response.body, "properties_actions")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/properties_actions/mount_controller")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/properties_actions/fields_controller")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/properties_actions/display")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "shared/properties/boot")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "shared/properties/store")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "shared/properties/renderer")
    assert_not_includes modulepreloads(response.body), matching_asset_optional(response.body, "controllers/properties/fields_controller")
    assert_not_includes modulepreloads(response.body), matching_asset_optional(response.body, "controllers/properties/display")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "controllers/board_controller")
    assert_no_match %r{href="/assets/hotwire_canvas}, response.body
  end

  test "actions panel declares data-action wiring on controls" do
    get "/hotwire_actions/properties/#{@small.id}"

    assert_response :success
    assert_select "[data-testid=properties-panel][data-controller=?]", "properties-actions--mount properties-actions--fields"
    assert_select "[data-testid=prop-x][data-action*='focus->properties-actions--fields#focusField']"
    assert_select "[data-testid=prop-x][data-action*='blur->properties-actions--fields#blurField']"
    assert_select "[data-testid=btn-align-left][data-action=?]", "click->properties-actions--fields#alignSelection"
    assert_select "[data-testid=prop-constraint-left][data-action=?]", "change->properties-actions--fields#toggleConstraint"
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

    def matching_asset_optional(body, logical_name)
      match = body.match(%r{"#{Regexp.escape(logical_name)}":\s*"([^"]+)"})
      match && match[1]
    end
end
