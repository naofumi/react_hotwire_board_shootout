# frozen_string_literal: true

require "test_helper"
require_relative "../../lib/scorecard/asset_graph"

class ScorecardAssetGraphTest < ActiveSupport::TestCase
  test "collects the stylesheet, the module entry, and its import" do
    html = <<~HTML
      <script type="importmap">{"imports":{"application":"/assets/application.js","lib":"/assets/lib.js"}}</script>
      <script type="module">import "application"</script>
      <link rel="stylesheet" href="/assets/app.css">
    HTML
    bodies = {
      "http://127.0.0.1:3971/assets/application.js" => 'import "lib";',
      "http://127.0.0.1:3971/assets/lib.js" => "export const value = 1\n",
      "http://127.0.0.1:3971/assets/app.css" => "body { color: black }\n"
    }

    files = Scorecard::AssetGraph.collect(html, "http://127.0.0.1:3971/hotwire", fetcher: ->(url) { bodies[url] })

    assert_equal bodies.keys.sort, files.keys.sort
  end

  test "an unresolved bare specifier is not fetched" do
    html = '<script type="module">import "react"</script><script src="/assets/app.js"></script>'
    fetched = []

    Scorecard::AssetGraph.collect(html, "http://127.0.0.1:3971/react", fetcher: lambda { |url|
      fetched << url
      "const value = 1\n"
    })

    assert_equal [ "http://127.0.0.1:3971/assets/app.js" ], fetched
  end
end
