#!/bin/bash
# Lanza una sesión nueva de Claude Code: ./lanzar.sh <sin|con> <número>. Consume uso de tu cuenta.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
out="$(mktemp -d)/$1-$2"
git clone -q "$repo" "$out" && cd "$out" && git checkout -q d79f358
if [ "$1" = sin ]; then rm -r .claude; fi
# Historia nueva y sin remoto: la sesión no puede ver el examen ni subir nada.
rm -rf .git && git init -q && git add -A && git commit -qm base
npm ci --no-fund --no-audit >/dev/null
claude -p "$(cat "$here/tarea.txt")" --model claude-opus-5-6 --permission-mode acceptEdits --strict-mcp-config \
  --allowedTools "Bash(npm *)" "Bash(node *)" "Bash(git status*)" "Bash(git diff*)" "Bash(ls *)" "Bash(cat *)" "Bash(grep *)" "Skill"
echo "Resultado en $out"
node "$here/examen.mjs" "$out"
