#!/bin/sh
# Turns the renders into small web images: sh design/clay/pack.sh <render dir> <image dir>
mkdir -p "$2"
for f in "$1"/*.png; do
  n=$(basename "$f" .png)
  case $n in
    bead) v="scale=90:-1" ;;
    knob-w) v="curves=r='0/0.03 0.92/0.975':g='0/0.03 0.9/0.962':b='0/0.03 0.84/0.915',scale=180:-1" ;;
    knob) v="curves=all='0/0.02 0.85/0.9',scale=180:-1" ;;
    slab) v="curves=r='0/0.03 0.92/0.975':g='0/0.03 0.9/0.962':b='0/0.03 0.84/0.915'" ;;
    slab-ink) v="curves=all='0/0.03 0.2/0.25 1/1'" ;;
    slab-*) v="curves=all='0/0.02 0.85/0.9'" ;;
    hero) v="crop=820:980:50:70,eq=saturation=.88" ;;
    results) v="crop=680:900:88:92,eq=saturation=.88" ;;
    btn) v="null" ;;
    *) v="eq=saturation=.88" ;;
  esac
  # colour filters drop transparency, so the cut-out shape is put back afterwards
  case $v in *crop=*) c="${v%%,*}" ;; *scale=*) c="${v##*,}" ;; *) c="null" ;; esac
  if ffprobe -v error -show_entries stream=pix_fmt -of csv=p=0 "$f" | grep -q a; then
    ffmpeg -v error -y -i "$f" -filter_complex "split[x][y];[x]format=rgb24,$v,format=rgb24[p];[y]alphaextract,$c[m];[p][m]alphamerge" -c:v libwebp -quality 84 -compression_level 6 "$2/$n.webp"
  else
    ffmpeg -v error -y -i "$f" -vf "$v" -c:v libwebp -quality 84 -compression_level 6 "$2/$n.webp"
  fi
done
