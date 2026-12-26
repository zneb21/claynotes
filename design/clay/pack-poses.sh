#!/bin/sh
# Trims the empty edges and makes small web images: sh design/clay/pack-poses.sh <render dir> <image dir>
mkdir -p "$2"
for f in "$1"/*.png; do
  n=$(basename "$f" .png)
  c=$(ffmpeg -v info -loop 1 -i "$f" -frames:v 2 -vf "alphaextract,bbox=min_val=8" -f null - 2>&1 | sed -n 's/.*crop=\([0-9:]*\).*/\1/p' | tail -1)
  ffmpeg -v error -y -i "$f" -vf "crop=$c,scale=-1:'min(ih,${3:-480})'" -c:v libwebp -quality 84 -compression_level 6 "$2/$n.webp"
done
