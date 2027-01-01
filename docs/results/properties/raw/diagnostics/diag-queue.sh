#!/bin/bash
export PATH=/workspace/shootout-canvas-bench/node22/bin:$HOME/.rbenv/shims:$HOME/.rbenv/bin:$PATH
export TZ=Asia/Tokyo
D=/workspace/shootout-properties-results/diagnostics
cd /workspace/shootout-canvas-bench/repo
pkill -f 'rails server -b 127.0.0.1 -p 3971' ; sleep 2
run() { name=$1; shift; out=$D/$name.txt; start="$(date '+%Y-%m-%d %H:%M:%S %Z')"; { echo "# diagnostic: $name"; echo "# command: $*"; echo "# commit: $(git rev-parse HEAD)"; echo "# start: $start"; echo "# uptime before: $(uptime)"; } > $out; "$@" > $out.json 2> $out.err; code=$?; ruby tmp/diag-summarize.rb $out.json >> $out 2>>$out.err; { echo "# stderr:"; cat $out.err; echo "# exit code: $code"; echo "# end: $(date '+%Y-%m-%d %H:%M:%S %Z')"; } >> $out; rm -f $out.err; printf '%s\t%s\t%s\t%s\n' "$start" "$*" "$code" "$name.txt" >> $D/diag-run-log.tsv; echo "$name exit=$code"; }
printf 'start_jst\tcommand\texit_code\toutput_file\n' > $D/diag-run-log.tsv
B="http://127.0.0.1:3971"
RAILS_ENV=test SECRET_KEY_BASE=$(printf '0%.0s' {1..128}) bin/rails server -b 127.0.0.1 -p 3971 > tmp/diag-server.log 2>&1 &
sleep 6
run diag-baseline-repeat-unmounted-react node script/scorecard/properties_frames.mjs --app=react --runs=20 --shapes=500 --cpu=4 --panel=unmounted --base-url=$B
run diag-baseline-repeat-unmounted-hotwire node script/scorecard/properties_frames.mjs --app=hotwire --runs=20 --shapes=500 --cpu=4 --panel=unmounted --base-url=$B
run diag-stimulus-stopped-unmounted-hotwire node tmp/diag-frames-stimulus-stopped.mjs --app=hotwire --runs=20 --shapes=500 --cpu=4 --panel=unmounted --base-url=$B
run diag-stimulus-stopped-unmounted-react node tmp/diag-frames-stimulus-stopped.mjs --app=react --runs=20 --shapes=500 --cpu=4 --panel=unmounted --base-url=$B
run diag-equal-viewport-unmounted-hotwire node tmp/diag-frames-hotwire-equal-viewport.mjs --app=hotwire --runs=20 --shapes=500 --cpu=4 --panel=unmounted --base-url=$B
run diag-stimulus-stopped-mounted-hotwire node tmp/diag-frames-stimulus-stopped.mjs --app=hotwire --runs=20 --shapes=500 --cpu=4 --panel=mounted --base-url=$B
pkill -f 'rails server -b 127.0.0.1 -p 3971'
echo DIAGDONE
