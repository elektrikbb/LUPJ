#!/bin/sh
set -eu
file=public/thorsten-fd270eb3.onnx
verify() {
  echo "fd270eb3d1ebf91d763f8a0f949b1b1bebdfefaea18c3aaf8577dd34536e064f  $file" | sha256sum -c -
}
if test -f "$file" && verify; then exit 0; fi
curl --retry 3 -fsSL https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/medium/de_DE-thorsten-medium.onnx -o "$file"
verify
