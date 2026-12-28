#!/bin/sh
# Rebuilds every image from the sheets in the project folder. Usage: PY=path/to/python sh tools/assets.sh
# Python needs pillow, numpy, scipy, opencv-python and realesrgan-ncnn-py. The order matters.
set -e
cd "$(dirname "$0")/.."
: "${PY:=python}"
"$PY" tools/upscale.py; "$PY" tools/slice.py; "$PY" tools/slice2.py; "$PY" tools/edges.py; "$PY" tools/rig.py; node tools/armor.ts
"$PY" tools/people.py; "$PY" tools/upscale4.py; node tools/characters.ts; node tools/art.ts; "$PY" tools/folk.py
sh tools/paint.sh; node tools/meadow.ts; "$PY" tools/pack.py
