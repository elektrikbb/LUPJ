#!/bin/sh
set -eu
mkdir -p public/whisper/onnx
cd public/whisper
while read -r digest path; do
 if ! echo "$digest  $path" | sha256sum --check --status; then
   curl -fsSL --retry 3 "https://huggingface.co/Xenova/whisper-tiny/resolve/5332fcc35e32a33b86612b9a57a89be7906102b1/$path" -o "$path"
   echo "$digest  $path" | sha256sum --check
 fi
done < ../../whisper.sha256
