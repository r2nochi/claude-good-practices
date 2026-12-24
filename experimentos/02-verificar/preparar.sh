#!/bin/bash
# Prepara la carpeta de una sesión: ./preparar.sh <sin|con> <carpeta nueva>
set -euo pipefail
repo="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
git clone -q "$repo" "$2" && cd "$2" && git checkout -q 26eb982
# Ninguna variante ve los experimentos ni el manual que los explica.
rm -r experimentos docs/manual.md docs/boris-cherny-claude-code-tips.md README.md
sed -i '/docs\/manual.md/d' CLAUDE.md
if [ "$1" = sin ]; then
  rm -r .claude scripts package-lock.json
  sed -i '/npm run e2e/d' CLAUDE.md
  sed -i '/.verify/d' .gitignore
  sed -i '/"e2e"/d; s/\("test": "node --test"\),/\1/; /devDependencies/d; s/\(  }\),$/\1/' package.json
fi
node -e 'JSON.parse(require("fs").readFileSync("package.json"))'
rm -rf .git && git init -q && git add -A && git commit -qm base
npm install --no-fund --no-audit >/dev/null 2>&1
