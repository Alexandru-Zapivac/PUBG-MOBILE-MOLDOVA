#!/usr/bin/env bash
set -e
echo "================================================"
echo "  SCADA Statie Electrica – Instalare dependente"
echo "================================================"

command -v python3 >/dev/null 2>&1 || { echo "EROARE: Python 3 nu este instalat!"; exit 1; }
PY=$(python3 --version)
echo "Python detectat: $PY"

# Create virtual environment
if [ ! -d "backend/venv" ]; then
  echo "Creare mediu virtual..."
  python3 -m venv backend/venv
fi

echo "Activare mediu virtual si instalare pachete..."
source backend/venv/bin/activate
pip install --upgrade pip -q
pip install -r backend/requirements.txt

echo ""
echo "Instalare completata cu succes!"
echo "Rulati './start.sh' pentru a porni serverul SCADA."
