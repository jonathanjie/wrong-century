#!/bin/sh
# make.sh <marine|gunner|sniper> [cloth] : builds the title-screen man into assets/. HERO_SRC is the folder with the downloads named in the README.
# With "cloth" (and the first time) the garments are draped again, which takes a few minutes. Work files stay in this folder.
set -e; cd "$(dirname "$0")"; K=$1
[ -f rast.so ] || { gcc -O3 -march=native -shared -fPIC rast.c -o rast.so -lm; gcc -O3 -march=native -shared -fPIC bvh.c -o bvh.so -lm -lpthread; }
[ -f m4.npz ] || python3 m4.py
[ "$2" != cloth ] && [ -f cl_${K}_pants.npz ] || { python3 cloth.py $K shirt; python3 cloth.py $K pants; }
python3 build.py $K; python3 head.py $K; python3 bake.py $K 2048; python3 preview.py $K; python3 pack.py $K ../../assets
