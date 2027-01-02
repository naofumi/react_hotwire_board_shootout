#!/bin/bash
export PATH="/workspace/shootout-canvas-bench/node22/bin:$HOME/.rbenv/shims:$HOME/.rbenv/bin:$PATH"
export TZ=Asia/Tokyo
O=/workspace/stimulus-attrfilter
cond=$1
cd $O/wt
if [ $cond = patched ]; then cp $O/patched/stimulus.min.js vendor/javascript/stimulus.min.js; else rm -f vendor/javascript/stimulus.min.js; fi
RAILS_ENV=test SECRET_KEY_BASE=diag RAILS_LOG_LEVEL=warn bin/rails server -b 127.0.0.1 -p 3971 > $O/diagnostics/server-$cond.log 2>&1 &
sp=$!
for i in $(seq 1 60); do curl -sf -o /dev/null http://127.0.0.1:3971/up && break; sleep 1; done
start="$(date '+%Y-%m-%d %H:%M:%S %Z')"
cd $O/wt && cp $O/diag-mut-records.mjs tmp/diag-mut-records.mjs && node tmp/diag-mut-records.mjs $cond > $O/diagnostics/mutation-records-$cond.txt 2>&1
code=$?
end="$(date '+%Y-%m-%d %H:%M:%S %Z')"
kill $sp; wait $sp 2>/dev/null
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$start" "node diag-mut-records.mjs $cond (RAILS_ENV=test server on 3971, commit $(git rev-parse HEAD))" "$cond" "$code" "diagnostics/mutation-records-$cond.txt" "$end" "see diagnostics/served-$cond.txt" >> $O/run-log.tsv
echo "diag $cond exit=$code $start -> $end"
