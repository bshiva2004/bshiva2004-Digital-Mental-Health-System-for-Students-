# ============================================================
# MANAS — Stop All Servers
# ============================================================

Write-Host ""
Write-Host "======================================" -ForegroundColor Red
Write-Host "   MANAS - Stopping All Services      " -ForegroundColor Red
Write-Host "======================================" -ForegroundColor Red
Write-Host ""

# Kill Node.js processes (Backend + Vite frontend)
$nodeProcs = Get-Process node -ErrorAction SilentlyContinue
if ($nodeProcs) {
    $nodeProcs | Stop-Process -Force
    Write-Host "[OK] Stopped Node.js (Backend + Frontend)" -ForegroundColor Green
} else {
    Write-Host "[--] No Node.js processes found" -ForegroundColor Gray
}

# Kill Python uvicorn processes (AI Chatbot Service)
$pythonProcs = Get-Process python -ErrorAction SilentlyContinue
if ($pythonProcs) {
    $pythonProcs | Stop-Process -Force
    Write-Host "[OK] Stopped Python (AI Chatbot Service)" -ForegroundColor Green
} else {
    Write-Host "[--] No Python processes found" -ForegroundColor Gray
}

# Kill mongod (MongoDB)
$mongoProcs = Get-Process mongod -ErrorAction SilentlyContinue
if ($mongoProcs) {
    $mongoProcs | Stop-Process -Force
    Write-Host "[OK] Stopped MongoDB" -ForegroundColor Green
} else {
    Write-Host "[--] No MongoDB process found" -ForegroundColor Gray
}

Write-Host ""
Write-Host "All MANAS services stopped." -ForegroundColor Cyan
Write-Host ""
