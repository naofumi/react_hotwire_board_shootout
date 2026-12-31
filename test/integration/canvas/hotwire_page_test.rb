require "test_helper"

class Canvas::HotwirePageTest < ActionDispatch::IntegrationTest
  setup do
    @documents = Canvas::Seed.call
    @small = @documents.fetch(:small)
    @stress = @documents.fetch(:stress)
  end

  test "GET /hotwire/canvas/:id renders the seed document as SVG shapes" do
    get "/hotwire/canvas/#{@small.id}"

    assert_response :success
    assert_select "[data-testid=canvas-root][data-controller=?]", "canvas--camera canvas--selection"
    assert_select "[data-testid=canvas-viewport]"
    assert_select "[data-testid=canvas-scene]", 1
    assert_select "[data-testid=selection-box][pointer-events=none][hidden]", 1
    assert_select "[data-testid=resize-handle]", 8
    assert_select "[data-testid=shape]", 200

    assert_select %(rect[data-testid=shape][data-shape-id="1"][data-shape-type=rectangle][data-selected=false][x="100"][y="100"][width="120"][height="80"])
    assert_select %(ellipse[data-testid=shape][data-shape-id="2"][data-shape-type=ellipse][data-selected=false][cx="330.0"][cy="150.0"][rx="50.0"][ry="50.0"])
    assert_select %(text[data-testid=shape][data-shape-id="3"][data-shape-type=text][data-selected=false][x="100"][y="240"]), text: "Label Alpha"
  end

  test "GET /hotwire/canvas/:id renders the stress document" do
    get "/hotwire/canvas/#{@stress.id}"

    assert_response :success
    assert_select "[data-testid=shape]", 2_000
  end

  test "GET /hotwire/canvas/:id returns not found for a missing document" do
    get "/hotwire/canvas/999999"

    assert_response :not_found
  end

  test "canvas layout loads the canvas entry and stylesheet, not the board page assets" do
    get "/hotwire/canvas/#{@small.id}"

    assert_response :success
    assert_match %r{href="/assets/hotwire_canvas[^"]*\.css"}, response.body
    assert_match %r{import "canvas"}, response.body
    assert_includes modulepreloads(response.body), matching_asset(response.body, "canvas")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/canvas/camera_controller")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/canvas/selection_controller")
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/canvas/geometry")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "controllers/board_controller")
    assert_no_match %r{href="/assets/hotwire[^_]}, response.body
    assert_no_match %r{import "application"}, response.body
  end

  test "board page still boots the board controllers entry without canvas JS" do
    Board::Seed.call
    get "/hotwire"

    assert_response :success
    assert_match %r{import "application"}, response.body
    assert_no_match %r{import "canvas"}, response.body
    assert_includes modulepreloads(response.body), matching_asset(response.body, "controllers/board_controller")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "canvas")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "controllers/canvas/camera_controller")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "controllers/canvas/selection_controller")
    assert_not_includes modulepreloads(response.body), matching_asset(response.body, "controllers/canvas/geometry")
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
