#!/bin/sh
# Turns the renders into small web images: sh design/clay/pack.sh <render dir> <image dir>
mkdir -p "$2"
lift="curves=all='0/0.06 0.88/1'" # keeps the white clay from looking beige
for f in "$1"/*.png; do
  n=$(basename "$f" .png)
  case $n in
    bead) v="scale=90:-1" ;;
    knob-w) v="$lift,scale=180:-1" ;;
    knob) v="scale=180:-1" ;;
    slab) v="$lift" ;;
    *) v="null" ;;
  esac
  ffmpeg -v error -y -i "$f" -vf "$v" -c:v libwebp -quality 84 -compression_level 6 "$2/$n.webp"
done
