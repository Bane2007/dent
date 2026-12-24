#!/usr/bin/env bash
# Stills for the "under the hood" diagram, cut from the real app recording (assets/app/wide.mp4).
# Re-run after re-recording; times come from assets/app/wide.events.json markers.
set -e
cd "$(dirname "$0")/.."
T_DENT=${T_DENT:-13.6}   # just after the 2nd tap on the red car
T_GRID=${T_GRID:-23.0}   # picture grid filled in
T_PLACE=${T_PLACE:-28.6} # after the drag
ffmpeg -y -loglevel error -ss "$T_DENT" -i assets/app/wide.mp4 -frames:v 1 -vf "scale=1920:1080,crop=1020:660:900:0" assets/img/evidence-dent.png
ffmpeg -y -loglevel error -ss "$T_GRID" -i assets/app/wide.mp4 -frames:v 1 -vf "scale=1920:1080,crop=1460:900:230:140" assets/img/search-grid.png
ffmpeg -y -loglevel error -ss "$T_PLACE" -i assets/app/wide.mp4 -frames:v 1 -vf "scale=1920:1080,crop=1200:760:720:200" assets/img/evidence-place.png
echo "crops written"
