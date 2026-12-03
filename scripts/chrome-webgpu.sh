#!/bin/sh
# Chrome with the flags WebGPU needs on Linux. Pass to dev-browser with --chrome.
exec /usr/bin/google-chrome --enable-unsafe-webgpu --enable-features=Vulkan "$@"
