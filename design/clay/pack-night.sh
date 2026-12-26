#!/bin/sh
# Dims the rendered pond clay for dark mode. Each channel is scaled, so dents and light keep their shape.
# Run from the project folder. Needs ffmpeg.
set -e
dim() { # name, colour now, colour wanted
  k=$(python -c "import sys;a,b=sys.argv[1:];print(':'.join(f'{c}={int(b[i:i+2],16)/int(a[i:i+2],16):.3f}' for c,i in (('rr',0),('gg',2),('bb',4))))" "$2" "$3")
  ffmpeg -v error -y -i "src/ui/otter/$1.webp" -vf "format=rgba,colorchannelmixer=$k" -c:v libwebp -quality 86 -pix_fmt yuva420p "src/ui/night/$1.webp"
}
dim slab fbf9ea 38545d
dim slab-water 9acdd5 2a5a66
dim slab-shell f3beb1 6b3d37
dim slab-kelp bfd3a8 3c5539
dim slab-sand ebce9f 5b4a2b
dim slab-deep 1e4d56 173a42
dim slab-yes abd2a7 2f5d3e
dim slab-no edaa96 7a3b31
dim btn 723f27 8c5137
dim stone 93c4cb 2f6875
