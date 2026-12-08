#!/usr/bin/env bash
# ─────────────────────────────────────────────
# Cosmic Tools V15 — Quick-start script
# ─────────────────────────────────────────────
set -e

VENV_DIR=".venv"

# 1. Create venv if not present
if [ ! -d "$VENV_DIR" ]; then
  echo "✦ Creating virtual environment…"
  python3 -m venv "$VENV_DIR"
fi

# 2. Install dependencies
echo "✦ Installing dependencies…"
"$VENV_DIR/bin/pip" install -q -r requirements.txt

# 3. Init database (idempotent)
echo "✦ Initialising database…"
"$VENV_DIR/bin/python" - <<'PY'
from app import init_db
init_db()
print("  ✔ Database ready.")
PY

# 4. Launch
echo "✦ Starting Cosmic Tools on http://0.0.0.0:5000"
echo "  Admin: CosmicAdmin / 9941025619"
echo ""
"$VENV_DIR/bin/python" app.py
