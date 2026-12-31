#!/usr/bin/env bash
set -euo pipefail

ORT_VERSION="1.31.1"
BASE_URL="https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/libs"

mkdir -p "$OUT_DIR"

files=(
  "ort.webgpu.min.js"
  "ort-wasm-simd-threaded.asyncify.mjs"
  "ort-wasm-simd-threaded.asyncify.wasm"
)

for file in "${files[@]}"; do
  echo "Downloading ${file}..."
  curl -fL --silent --show-error "${BASE_URL}/${file}" -o "${OUT_DIR}/${file}"
done

echo "Done. Saved ONNX Runtime Web ${ORT_VERSION} to ${OUT_DIR}"
