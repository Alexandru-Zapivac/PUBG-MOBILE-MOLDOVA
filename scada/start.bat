@echo off
echo ================================================
echo   SCADA Statie Electrica - Pornire server
echo   Dashboard: http://localhost:8080
echo ================================================

call backend\venv\Scripts\activate.bat
cd backend
python main.py
pause
