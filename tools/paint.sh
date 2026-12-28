#!/bin/sh
# Paints every map, or the ones named. Marble and ash halls use backdrop.ts, the rest terrain.ts.
cd "$(dirname "$0")/.." || exit 1
for m in ${@:-gate throne raid-ash world keep drowned raid-bone raid-tide}; do
  case $m in gate|throne|raid-ash) node tools/backdrop.ts "$m" ;; *) node tools/terrain.ts "$m" ;; esac
done
