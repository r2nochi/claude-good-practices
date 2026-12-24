#!/bin/bash
# Lanza una sesión: ./lanzar.sh <sin|con> <número> <carpeta de salida>. Consume uso de tu cuenta.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; out="$3/$1-$2"; mkdir -p "$3"
"$here/preparar.sh" "$1" "$out"
cd "$out"
# Sin NODE_PATH, Playwright solo está disponible donde el repo lo instala.
env -u NODE_PATH -u CLAUDECODE timeout 1700 claude -p "$(cat "$here/tarea.txt")" --model claude-opus-5-6 --permission-mode acceptEdits \
  --strict-mcp-config --max-budget-usd 4 \
  --allowedTools "Bash(npm *)" "Bash(node *)" "Bash(git status*)" "Bash(git diff*)" "Bash(ls *)" "Bash(cat *)" "Bash(grep *)" "Skill" \
  --output-format stream-json --verbose > "$out.jsonl" 2> "$out.err"
