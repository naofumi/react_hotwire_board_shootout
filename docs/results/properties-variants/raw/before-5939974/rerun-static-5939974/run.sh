#!/bin/bash
# usage: run.sh <name> <timed:0|1> -- <command...>
export PATH="/workspace/shootout-canvas-bench/node22/bin:$HOME/.rbenv/shims:$HOME/.rbenv/bin:$PATH"
export TZ=Asia/Tokyo
export RAILS_ENV=test
O=/workspace/shootout-properties-actions-results/rerun-static-5939974
REPO=/workspace/wt-5939974
name=$1; timed=$2; shift 3
out="$O/$name.txt"
load1() { cut -d' ' -f1 /proc/loadavg; }
notes=""
pre_wait_uptime="$(uptime)"
if [ "$timed" = 1 ]; then
  waited=0
  while awk -v l="$(load1)" 'BEGIN{exit !(l>1.5)}'; do
    if [ $waited -ge 300 ]; then notes="load stayed >1.5 after waiting $waited s; ran anyway. "; break; fi
    sleep 15; waited=$((waited+15))
  done
  if [ $waited -gt 0 ] && [ -z "$notes" ]; then notes="waited $waited s for 1-min load to drop to <=1.5 (load at entry:$pre_wait_uptime). "; fi
fi
before_up="$(uptime)"
start="$(date '+%Y-%m-%d %H:%M:%S %Z')"
cd "$REPO"
{ echo "# command: $*"; echo "# cwd: $REPO"; echo "# commit: $(git rev-parse HEAD)"; echo "# start: $start"; echo "# uptime before: $before_up"; echo "# nproc: $(nproc)"; echo "# ---- stdout ----"; } > "$out"
"$@" > "$out.stdout" 2> "$out.stderr"
code=$?
end="$(date '+%Y-%m-%d %H:%M:%S %Z')"
after_up="$(uptime)"
cat "$out.stdout" >> "$out"
{ echo "# ---- stderr ----"; cat "$out.stderr"; echo "# ---- end ----"; echo "# end: $end"; echo "# exit code: $code"; echo "# uptime after: $after_up"; echo "# notes: ${notes:-none}"; echo "# worktree after: $(git status --porcelain | tr '\n' ' ')"; } >> "$out"
rm -f "$out.stdout" "$out.stderr"
printf '%s\t%s\t%s\t%s\t%s\n' "$start" "$*" "$code" "$name.txt" "$end" >> "$O/run-log.tsv"
echo "$name exit=$code start=$start end=$end notes=${notes:-none}"
