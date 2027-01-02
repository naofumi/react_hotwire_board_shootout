#!/bin/bash
# usage: run.sh <name> <condition> <timed:0|1> -- <command...>
export PATH="/workspace/shootout-canvas-bench/node22/bin:$HOME/.rbenv/shims:$HOME/.rbenv/bin:$PATH"
export TZ=Asia/Tokyo
O=/workspace/stimulus-attrfilter
REPO=/workspace/stimulus-attrfilter/wt
name=$1; cond=$2; timed=$3; shift 4
out="$O/raw/$name.txt"
load1() { cut -d' ' -f1 /proc/loadavg; }
notes=""
if [ "$timed" = 1 ]; then
  waited=0
  while awk -v l="$(load1)" 'BEGIN{exit !(l>1.5)}'; do
    if [ $waited -ge 300 ]; then notes="load stayed >1.5 after waiting $waited s; ran anyway. "; break; fi
    sleep 15; waited=$((waited+15))
  done
  if [ $waited -gt 0 ] && [ -z "$notes" ]; then notes="waited $waited s for load <=1.5. "; fi
fi
before_up="$(uptime)"
start="$(date '+%Y-%m-%d %H:%M:%S %Z')"
cd "$REPO"
{ echo "# command: $*"; echo "# condition: $cond"; echo "# cwd: $REPO"; echo "# commit: $(git rev-parse HEAD)"; echo "# vendor stimulus: $( [ -f vendor/javascript/stimulus.min.js ] && sha256sum vendor/javascript/stimulus.min.js || echo absent)"; echo "# start: $start"; echo "# uptime before: $before_up"; echo "# nproc: $(nproc)"; echo "# ---- stdout ----"; } > "$out"
"$@" > "$out.stdout" 2> "$out.stderr" &
cmd_pid=$!
proof=""
while kill -0 $cmd_pid 2>/dev/null; do
  if curl -sf -o /dev/null http://127.0.0.1:3971/up 2>/dev/null; then
    u=$(curl -s http://127.0.0.1:3971/hotwire/properties/1 | grep -o '/assets/stimulus\.min[^"]*' | head -1)
    if [ -n "$u" ]; then
      curl -s "http://127.0.0.1:3971$u" -o "$O/served/$name.js"
      proof="url=$u sha256=$(sha256sum "$O/served/$name.js" | cut -d' ' -f1) attributeFilter_count=$(grep -o attributeFilter "$O/served/$name.js" | wc -l)"
      break
    fi
  fi
  sleep 0.5
done
wait $cmd_pid
code=$?
end="$(date '+%Y-%m-%d %H:%M:%S %Z')"
cat "$out.stdout" >> "$out"
{ echo "# ---- stderr ----"; cat "$out.stderr"; echo "# ---- end ----"; echo "# end: $end"; echo "# exit code: $code"; echo "# uptime after: $(uptime)"; echo "# notes: ${notes:-none}"; echo "# served stimulus during run: ${proof:-not captured}"; echo "# worktree after: $(git status --porcelain | tr '\n' ' ')"; } >> "$out"
rm -f "$out.stdout" "$out.stderr"
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$start" "$*" "$cond" "$code" "$name.txt" "$end" "${proof:-not captured}" >> "$O/run-log.tsv"
echo "$name cond=$cond exit=$code start=$start end=$end proof=${proof:-none}"
