#!/bin/sh
# Builds ../assets/core.wasm and ../assets/core.wasm.js from the source here. Needs rustup and node; everything else is pinned
# (rust-toolchain.toml, Cargo.lock, tools/package-lock.json), so the same source gives the same bytes on any machine.
set -e
cd "$(dirname "$0")"; here=$(pwd); home=${CARGO_HOME:-$HOME/.cargo}
cargo build --release --locked --target wasm32-unknown-unknown ${JOBS:+-j$JOBS} --config "target.wasm32-unknown-unknown.rustflags=['--remap-path-prefix=$home=/cargo','--remap-path-prefix=$here=/core']"
[ -d tools/node_modules/binaryen ] || npm ci --prefix tools --ignore-scripts --no-audit --no-fund
node tools/node_modules/binaryen/bin/wasm-opt -O3 --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals --strip-debug --strip-producers target/wasm32-unknown-unknown/release/wrong_century_core.wasm -o ../assets/core.wasm
node tools/pack.js ../assets/core.wasm ../assets/core.wasm.js
