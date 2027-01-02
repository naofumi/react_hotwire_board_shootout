#!/bin/bash
cd /workspace/shootout-properties-actions-results
R=./run.sh
A="react hotwire hotwire-actions"
for app in $A; do $R properties-bundle-$app 0 -- bin/scorecard properties-bundle --app=$app; done
for app in $A; do $R properties-state-lines-$app 0 -- bin/scorecard properties-state-lines --app=$app; done
for app in $A; do $R properties-suite-$app 0 -- bin/scorecard properties-suite --app=$app; done
for s in 1 50 500; do for c in 1 4; do for app in $A; do
  $R properties-latency-drag-fanout-s$s-cpu$c-$app 1 -- bin/scorecard properties-latency --app=$app --interval=drag-fanout --shapes=$s --cpu=$c --runs=20
done; done; done
for c in 1 4; do for app in $A; do
  $R properties-latency-select-all-cpu$c-$app 1 -- bin/scorecard properties-latency --app=$app --interval=select-all --cpu=$c --runs=20
done; done
for s in 1 50 500; do for app in $A; do
  $R properties-latency-field-edit-s$s-cpu1-$app 1 -- bin/scorecard properties-latency --app=$app --interval=field-edit --shapes=$s --cpu=1 --runs=20
done; done
for s in 1 50 500; do for c in 1 4; do for p in mounted unmounted; do for app in $A; do
  $R properties-frames-s$s-cpu$c-$p-$app 1 -- bin/scorecard properties-frames --app=$app --shapes=$s --cpu=$c --runs=20 --panel=$p
done; done; done; done
echo ALLDONE
