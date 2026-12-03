#!/bin/bash
# Setup script for a Claude Code on the web environment. Paste these lines into the environment's
# "Setup script" field. It is also safe to run on your own machine.
# Skills ship inside the repo, so nothing here clones or installs skills.

# Python libraries: image measurement (threejs-visual-validation) and SVG rasterising
python3 -m pip install --user --break-system-packages pillow numpy cairosvg 2>/dev/null \
  || python3 -m pip install --user pillow numpy cairosvg \
  || true

# Headless browser CLI for one-off screenshots (scripts/visual-check.js)
npm install -g dev-browser || true
