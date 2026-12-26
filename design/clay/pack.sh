#!/bin/sh
# Turns the renders into small web images: sh design/clay/pack.sh <render dir> <image dir>
mkdir -p "$2"
for f in "$1"/*.png; do
  n=$(basename "$f" .png)
  # moulded pieces keep a soft contact shadow, without the faint square it would leave
  soft="format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(gt(alpha(X,Y),240),alpha(X,Y),max(0,(alpha(X,Y)-62)*0.6))'"
  case $n in
    bead) v="-vf $soft,scale=90:-1" ;;
    knob*) v="-vf $soft,scale=180:-1" ;;
    btn|slab*) v="-vf $soft" ;;
    *) v="" ;;
  esac
  ffmpeg -v error -y -i "$f" $v -c:v libwebp -quality 84 -compression_level 6 "$2/$n.webp"
done
