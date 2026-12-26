#!/bin/sh
# Turns the otter renders into small web images: sh design/clay/pack-otter.sh <render dir> <image dir>
mkdir -p "$2"
for f in "$1"/*.png; do
  n=$(basename "$f" .png)
  case $n in
    otter-hero) v="crop=964:956:114:4" ;;
    otter-pair) v="crop=996:790:46:180" ;;
    otter-kelp) v="crop=480:400:110:36" ;;
    o-stone) v="crop=208:208:16:16,scale=180:-1" ;;
    o-bead) v="crop=208:208:16:16,scale=90:-1" ;;
    o-slab) v="colorchannelmixer=rr=1.065:gg=1.085:bb=1.1" ;;
    o-slab-*) v="colorchannelmixer=rr=1.05:gg=1.05:bb=1.05" ;;
    *) v="null" ;;
  esac
  ffmpeg -v error -y -i "$f" -vf "$v" -c:v libwebp -quality 84 -compression_level 6 "$2/${n#o-}.webp"
done
