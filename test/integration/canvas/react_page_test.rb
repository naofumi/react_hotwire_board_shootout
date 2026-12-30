require "test_helper"

class Canvas::ReactPageTest < ActionDispatch::IntegrationTest
  test "GET /react/canvas/:document_id mounts the canvas entry with the document id" do
    get "/react/canvas/1"

    assert_response :success
    assert_select "#root[data-document-id='1']"
    assert_select "script[src*='/canvas-']"
    assert_select "script[src*='/application-']", count: 0
  end

  test "the board page does not load the canvas entry" do
    get "/react"

    assert_response :success
    assert_select "script[src*='/application-']"
    assert_select "script[src*='/canvas-']", count: 0
  end
end
