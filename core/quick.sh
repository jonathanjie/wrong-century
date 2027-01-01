#!/bin/sh
# A faster, larger build for trying things out. Run build.sh before committing.
set -e
cd "$(dirname "$0")"
cargo build --profile quick --locked $FEATURES --target wasm32-unknown-unknown ${JOBS:+-j$JOBS}
cp target/wasm32-unknown-unknown/quick/wrong_century_core.wasm ../assets/core.wasm
