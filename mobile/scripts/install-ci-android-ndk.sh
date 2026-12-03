#!/usr/bin/env bash
set -euo pipefail

# Match the NDK selected by the Expo/React Native Android template.
ndk_version=27.1.12297006
properties="${ANDROID_HOME:?Set ANDROID_HOME}/ndk/$ndk_version/source.properties"
ndk_ready() {
  grep -Eq "^Pkg.Revision[[:space:]]*=[[:space:]]*${ndk_version//./\\.}[[:space:]]*$" "$properties" 2>/dev/null
}

if ndk_ready; then exit 0; fi
for attempt in 1 2 3; do
  if sdkmanager --install "ndk;$ndk_version" && ndk_ready; then exit 0; fi
  if (( attempt < 3 )); then sleep 15; fi
done
echo "::error::Could not install or verify Android NDK $ndk_version" >&2
exit 1
