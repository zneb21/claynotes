#!/bin/sh
# Turns the clay icons into small web images: sh design/clay/pack-icons.sh <render dir> <image dir>
mkdir -p "$2"
for f in "$1"/*.png; do
  ffmpeg -v error -y -i "$f" -c:v libwebp -quality 82 -compression_level 6 "$2/$(basename "$f" .png).webp"
done
