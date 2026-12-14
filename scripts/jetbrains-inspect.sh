#!/usr/bin/env bash
# Run the SkyFlick JetBrains inspection profile headlessly with a JetBrains IDE
# (IntelliJ IDEA / WebStorm / PyCharm all ship bin/inspect.sh).
# Usage: IDE_HOME=/path/to/idea scripts/jetbrains-inspect.sh [out-dir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-/tmp/skyflick-inspections}"
: "${IDE_HOME:?set IDE_HOME to your JetBrains IDE install dir}"
rm -rf "$OUT"
"$IDE_HOME/bin/inspect.sh" "$ROOT" "$ROOT/.idea/inspectionProfiles/SkyFlick.xml" "$OUT" -v1 -format json -d "$ROOT"
python3 - "$OUT" <<'PY'
import json, glob, sys, os
rows = []
for f in glob.glob(os.path.join(sys.argv[1], '*.json')):
    if os.path.basename(f).startswith('.'):
        continue
    rows += [(os.path.basename(f)[:-5], p.get('file'), p.get('line'), p.get('description')) for p in json.load(open(f)).get('problems', [])]
for r in rows:
    print(*r, sep=' | ')
print(f'{len(rows)} problem(s)')
sys.exit(1 if rows else 0)
PY
