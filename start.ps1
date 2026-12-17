# E-Yantra Service Launcher
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "Starting E-Yantra Wildlife Monitoring System..." -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Cyan

$root = $PSScriptRoot

# Backend auto-setup
if (-not (Test-Path "$root\backend\.env") -and (Test-Path "$root\backend\.env.example")) {
    Copy-Item "$root\backend\.env.example" "$root\backend\.env"
}
if (-not (Test-Path "$root\backend\venv\Scripts\python.exe")) {
    Write-Host "[Setup] Creating Python virtual environment in backend\venv..." -ForegroundColor Yellow
    python -m venv "$root\backend\venv"
    Write-Host "[Setup] Installing backend requirements..." -ForegroundColor Yellow
    & "$root\backend\venv\Scripts\pip.exe" install -r "$root\backend\requirements.txt"
}

# Frontend auto-setup
if (-not (Test-Path "$root\frontend\.env") -and (Test-Path "$root\frontend\.env.example")) {
    Copy-Item "$root\frontend\.env.example" "$root\frontend\.env"
}
if (-not (Test-Path "$root\frontend\node_modules")) {
    Write-Host "[Setup] Installing frontend node_modules..." -ForegroundColor Yellow
    npm --prefix "$root\frontend" install
}

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host "Services launched in background windows:" -ForegroundColor Yellow
Write-Host " - Backend API: http://127.0.0.1:8000" -ForegroundColor White
Write-Host " - API Docs:    http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host " - Frontend UI: http://localhost:5173" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Cyan
