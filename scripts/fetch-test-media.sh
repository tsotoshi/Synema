#!/usr/bin/env bash
# Downloads CC-BY Blender open-movie audio/video used by the Phase 1A experiments.
# Licenses: Tears of Steel (CC-BY 3.0, Blender Foundation | mango.blender.org),
#           Sintel (CC-BY 3.0, Blender Foundation | durian.blender.org).
# Files go to test-media/ (gitignored). Re-running skips existing files.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p test-media && cd test-media
B=https://download.blender.org/demo/movies
get() { [ -s "$2" ] || { echo "downloading $2"; curl -fL --retry 4 -o "$2.part" "$1" && mv "$2.part" "$2"; }; }
get "$B/ToS/TOS_DVDSTEREOMIX.aif"                    tos_stereo.aif
get "$B/ToS/Surround-TOS_DVDSURROUND-Dolby%205.1.ac3" tos_51.ac3
get "$B/ToS/TOS_MUSIC%2BFX_NO_DIALOGUE.aif"          tos_mfx.aif
get "$B/Sintel.2010.720p.mkv.zip"                    sintel_720p.mkv.zip
[ -s sintel_720p.mkv ] || { unzip -o -q sintel_720p.mkv.zip && mv Sintel.2010.720p.mkv sintel_720p.mkv && rm sintel_720p.mkv.zip; }
# Normalise to 48 kHz mono WAV "masters"
mk() { [ -s "$2" ] || ffmpeg -loglevel error -y -i "$1" -ac 1 -ar 48000 -c:a pcm_s16le "$2"; }
mk tos_stereo.aif tos_stereo.wav
mk tos_51.ac3     tos_51_downmix.wav
mk tos_mfx.aif    tos_mfx.wav
mk sintel_720p.mkv sintel.wav
ls -la
