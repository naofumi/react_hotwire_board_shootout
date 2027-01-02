#!/bin/bash
cd /workspace/stimulus-attrfilter
R=./run.sh
setcond() {
  if [ "$1" = patched ]; then cp patched/stimulus.min.js wt/vendor/javascript/stimulus.min.js
  else rm -f wt/vendor/javascript/stimulus.min.js; fi
}
block() { # $1 cell label, $2 condition, $3 rep, rest = command args with APP placeholder
  local cell=$1 cond=$2 rep=$3; shift 3
  setcond $cond
  for app in react hotwire hotwire-actions; do
    local args="${*//APP/$app}"
    local c=$cond; [ $app = react ] && c="react-control(stimulus-$cond)"
    $R "$cell-rep$rep-$cond-$app" "$c" 1 -- bin/scorecard $args
  done
}
cell() { # label, args
  local label=$1; shift
  block $label stock 1 "$@"
  block $label patched 1 "$@"
  block $label stock 2 "$@"
  block $label patched 2 "$@"
}
cell select-all-cpu1 properties-latency --app=APP --interval=select-all --cpu=1 --runs=20
cell select-all-cpu4 properties-latency --app=APP --interval=select-all --cpu=4 --runs=20
cell field-edit-s500-cpu1 properties-latency --app=APP --interval=field-edit --shapes=500 --cpu=1 --runs=20
cell drag-fanout-s500-cpu4 properties-latency --app=APP --interval=drag-fanout --shapes=500 --cpu=4 --runs=20
cell frames-s500-cpu4-mounted properties-frames --app=APP --shapes=500 --cpu=4 --runs=20 --panel=mounted
cell frames-s500-cpu4-unmounted properties-frames --app=APP --shapes=500 --cpu=4 --runs=20 --panel=unmounted
setcond stock
echo ALLDONE
