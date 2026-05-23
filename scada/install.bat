@echo off
echo ================================================
echo   SCADA Statie Electrica - Instalare dependente
echo ================================================

python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo EROARE: Python nu este instalat sau nu este in PATH!
    pause & exit /b 1
)

if not exist "backend\venv" (
    echo Creare mediu virtual...
    python -m venv backend\venv
)

echo Activare mediu virtual si instalare pachete...
call backend\venv\Scripts\activate.bat
pip install --upgrade pip -q
pip install -r backend\requirements.txt

echo.
echo Instalare completata cu succes!
echo Rulati 'start.bat' pentru a porni serverul SCADA.
pause
