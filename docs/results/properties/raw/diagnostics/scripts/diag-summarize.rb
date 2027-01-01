require "json"
require "bigdecimal"
require_relative "../lib/scorecard/stats"
payload = JSON.parse(File.read(ARGV[0]).lines.last)
it = payload.fetch("interactions").fetch("frame deltas")
samples = it.fetch("samples_ms").map { |s| BigDecimal(s) }
puts "shapes: #{payload["shapes"]}"
puts "cpu_throttle_rate: #{payload["cpu_throttle_rate"]}"
puts "panel: #{payload["panel"]}"
puts "frame median ms: #{Scorecard::Stats.median(samples).to_s("F")}"
puts "frame p95 ms: #{Scorecard::Stats.p95(samples).to_s("F")}"
puts "frame max ms: #{samples.max.to_s("F")}"
puts "frame slow (>20ms) count: #{samples.count { |s| s > BigDecimal("20") }}"
puts "frame failures: #{it["failures"]}"
puts "frame samples: #{samples.length}"
puts "frame runs completed: #{it["runs_completed"]}"
