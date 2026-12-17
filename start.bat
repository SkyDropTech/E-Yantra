@echo off
echo ========================================================
echo Starting E-Yantra Wildlife Monitoring System
echo ========================================================

REM Setup & Start Backend Server
cd /d "%~dp0backend"
if not exist ".env" if exist ".env.example" copy ".env.example" ".env" >nul
if not exist "venv\Scripts\python.exe" (
    echo [Setup] Creating Python virtual environment...
    python -m venv venv
    echo [Setup] Installing backend dependencies...
    .\venv\Scripts\pip.exe install -r requirements.txt
)
start "E-Yantra Backend (FastAPI)" cmd /k "cd /d "%~dp0backend" && .\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

REM Setup & Start Frontend Server
cd /d "%~dp0frontend"
if not exist ".env" if exist ".env.example" copy ".env.example" ".env" >nul
if not exist "node_modules" (
    echo [Setup] Installing frontend dependencies...
    call npm install
)
start "E-Yantra Frontend (Vite)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo Both services are starting:
echo  - Backend API: http://127.0.0.1:8000
echo  - API Docs:    http://127.0.0.1:8000/docs
echo  - Frontend UI: http://localhost:5173
echo ========================================================
