#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if [ -d "backend/venv" ]; then
  source backend/venv/bin/activate
fi

echo "================================================"
echo "  SCADA Statie Electrica – Pornire server"
echo "  Dashboard: http://localhost:8080"
echo "================================================"

cd backend
python main.py
