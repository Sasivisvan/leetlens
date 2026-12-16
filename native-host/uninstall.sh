#!/usr/bin/env bash
# LeetLens — removes the Claude Code native messaging host registration.
set -euo pipefail
HOST_NAME="com.leetlens.claude"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ "$(uname)" == "Darwin" ]]; then
  ROOT="$HOME/Library/Application Support"
  BASES=("$ROOT/Google/Chrome" "$ROOT/Google/Chrome Beta" "$ROOT/Google/Chrome Canary" "$ROOT/Chromium" "$ROOT/BraveSoftware/Brave-Browser" "$ROOT/Microsoft Edge" "$ROOT/Arc/User Data")
else
  BASES=("$HOME/.config/google-chrome" "$HOME/.config/google-chrome-beta" "$HOME/.config/chromium" "$HOME/.config/BraveSoftware/Brave-Browser" "$HOME/.config/microsoft-edge")
fi
for base in "${BASES[@]}"; do
  f="$base/NativeMessagingHosts/$HOST_NAME.json"
  if [[ -f "$f" ]]; then rm -f "$f" && echo "Removed $f"; fi
done
rm -f "$DIR/leetlens-host.sh"
echo "LeetLens Claude Code bridge uninstalled."
