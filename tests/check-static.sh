#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node --check external-converter/aqara_downlight_t2.mjs
node --check home-assistant/aqara-t2-card.js
if command -v sha256sum >/dev/null 2>&1; then
  sha256sum -c SHA256SUMS
else
  shasum -a 256 -c SHA256SUMS
fi
git apply --stat windfront/windfront-custom.4.patch
node -e 'const a=require("./tests/windfront-npm-audit.json"); console.log("Stored audit snapshot:", a.metadata.vulnerabilities)'
echo 'Static checks passed; this is not a runtime integration test.'
