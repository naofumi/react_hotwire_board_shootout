#!/bin/bash
export PATH="/workspace/shootout-canvas-bench/node22/bin:$HOME/.rbenv/shims:$HOME/.rbenv/bin:$PATH"
O=/workspace/stimulus-attrfilter; cond=$1
cd $O/wt
RAILS_ENV=test bin/rails server -b 127.0.0.1 -p 3971 > /dev/null 2>&1 &
sp=$!
for i in $(seq 1 60); do curl -sf -o /dev/null http://127.0.0.1:3971/up && break; sleep 1; done
for p in hotwire/properties/2 hotwire_actions/properties/2; do u=$(curl -s http://127.0.0.1:3971/$p | grep -o '/assets/stimulus\.min[^"]*' | head -1); curl -s http://127.0.0.1:3971$u -o $O/diagnostics/served-$cond-$(echo $p|tr / _).js; echo "$cond $p url=$u sha256=$(sha256sum $O/diagnostics/served-$cond-$(echo $p|tr / _).js | cut -d' ' -f1) attributeFilter_count=$(grep -o attributeFilter $O/diagnostics/served-$cond-$(echo $p|tr / _).js | wc -l)"; done | tee $O/diagnostics/served-$cond.txt
kill $sp; wait $sp 2>/dev/null
