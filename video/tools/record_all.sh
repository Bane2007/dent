#!/usr/bin/env bash
# Records both takes, retrying a take if Chrome crashes early (fewer than 1200 frames).
cd "$(dirname "$0")/.."
for take in wide phone; do
  for try in 1 2 3; do
    python tools/record_app.py $take > renders/rec_$take.log 2>&1
    n=$(python -c "import json;print(json.load(open('assets/app/$take.events.json'))['frames'])" 2>/dev/null || echo 0)
    echo "$take try $try: $n frames"
    [ "$n" -ge 1200 ] && break
  done
done
