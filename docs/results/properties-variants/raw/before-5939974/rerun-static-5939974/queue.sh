#!/bin/bash
cd /workspace/shootout-properties-actions-results/rerun-static-5939974
chmod +x run.sh
for kind in properties-bundle properties-state-lines properties-suite; do
 for app in react hotwire hotwire-actions; do
   ./run.sh "$kind-$app" 0 -- bin/scorecard "$kind" --app="$app"
 done
done
echo ALLDONE
