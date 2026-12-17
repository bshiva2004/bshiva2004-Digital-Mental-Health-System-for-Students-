# ============================================================
# MANAS — Start All Servers
# Run this from the project root folder
# ============================================================

$ROOT = $PSScriptRoot

Write-Host ""
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "   MANAS - Starting All Services      " -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# ── 1. Ensure MongoDB data folder exists ──
$mongoData = "$HOME\.manas_mongodb"
if (-not (Test-Path $mongoData)) {
    New-Item -ItemType Directory -Path $mongoData -Force | Out-Null
    Write-Host "[OK] Created MongoDB data folder: $mongoData" -ForegroundColor Green
}

# ── 2. Check if MongoDB is already running ──
$mongoRunning = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -InformationLevel Quiet -WarningAction SilentlyContinue
if ($mongoRunning) {
    Write-Host "[OK] MongoDB already running on port 27017" -ForegroundColor Green
} else {
    Write-Host "[..] Starting MongoDB..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList "-NoExit -Command `"& 'C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe' --dbpath '$mongoData' --bind_ip 127.0.0.1 --port 27017; pause`"" -WindowStyle Normal
    Start-Sleep -Seconds 2
    Write-Host "[OK] MongoDB started" -ForegroundColor Green
}

# ── 3. Open Window 1: Backend API (Node.js) ──
Write-Host "[..] Starting Backend API (port 8000)..." -ForegroundColor Yellow
$backendCmd = "cd '$ROOT\backend'; Write-Host 'MANAS Backend' -ForegroundColor Cyan; node server.js; pause"
Start-Process powershell -ArgumentList "-NoExit -Command `"$backendCmd`"" -WindowStyle Normal

Start-Sleep -Seconds 1

# ── 4. Open Window 2: AI Chatbot + Frontend (side by side in one window) ──
Write-Host "[..] Starting AI Chatbot Service (port 8001)..." -ForegroundColor Yellow
$chatbotCmd = "cd '$ROOT\chatbot-service'; Write-Host 'MANAS AI Chatbot' -ForegroundColor Magenta; `$env:PYTHONIOENCODING='utf-8'; .\.venv\Scripts\uvicorn.exe main:app --port 8001 --host 127.0.0.1 --reload; pause"
Start-Process powershell -ArgumentList "-NoExit -Command `"$chatbotCmd`"" -WindowStyle Normal

Start-Sleep -Seconds 1

# ── 5. Open Window 3: Frontend (React + Vite) ──
Write-Host "[..] Starting Frontend (port 5173)..." -ForegroundColor Yellow
$frontendCmd = "cd '$ROOT\frontend'; Write-Host 'MANAS Frontend' -ForegroundColor Yellow; npx vite --port 5173; pause"
Start-Process powershell -ArgumentList "-NoExit -Command `"$frontendCmd`"" -WindowStyle Normal

Write-Host ""
Write-Host "======================================" -ForegroundColor Green
Write-Host "  All services are starting up!       " -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Frontend  ->  http://localhost:5173 " -ForegroundColor White
Write-Host "  Backend   ->  http://localhost:8000 " -ForegroundColor White
Write-Host "  AI Chat   ->  http://localhost:8001 " -ForegroundColor White
Write-Host ""
Write-Host "  Wait 5-10 seconds then open your browser!" -ForegroundColor Cyan
Write-Host ""

# ── Auto-open browser after 6 seconds ──
Start-Sleep -Seconds 6
Start-Process "http://localhost:5173"
