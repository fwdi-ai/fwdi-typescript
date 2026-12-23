#!/usr/bin/env bash
set -euo pipefail
version=$(node -p 'require("./package.json").version')
package="$PWD/fwdi-sdk-$version.tgz"
example=$(mktemp -d)
trap 'rm -rf -- "$example"' EXIT
cp scripts/check-install.mjs "$example/"
cd "$example"
npm init -y >/dev/null
npm install --ignore-scripts --no-audit "$package"
node check-install.mjs
