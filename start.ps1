$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "=== The Green Institute IMS ===" -ForegroundColor Green

# Ensure env files exist
$BackendEnv = Join-Path $BackendDir ".env"
$BackendEnvExample = Join-Path $BackendDir ".env.example"
if (-not (Test-Path $BackendEnv) -and (Test-Path $BackendEnvExample)) {
    Copy-Item $BackendEnvExample $BackendEnv
    Write-Host "Created backend\.env from .env.example" -ForegroundColor Yellow
}

$FrontendEnv = Join-Path $FrontendDir ".env.local"
$FrontendEnvExample = Join-Path $FrontendDir ".env.local.example"
if (-not (Test-Path $FrontendEnv) -and (Test-Path $FrontendEnvExample)) {
    Copy-Item $FrontendEnvExample $FrontendEnv
    Write-Host "Created frontend\.env.local from .env.local.example" -ForegroundColor Yellow
}

# Verify backend venv
$UvicornExe = Join-Path $BackendDir ".venv\Scripts\uvicorn.exe"
if (-not (Test-Path $UvicornExe)) {
    Write-Error "Backend virtual environment not found at $UvicornExe. Run 'python -m venv .venv' and 'pip install -r requirements.txt' in backend\."
    exit 1
}

# Verify frontend node_modules
$NodeModules = Join-Path $FrontendDir "node_modules"
if (-not (Test-Path $NodeModules)) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
    Push-Location $FrontendDir
    npm install
    Pop-Location
}

Write-Host "Starting FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$BackendProc = Start-Process -FilePath $UvicornExe `
    -ArgumentList "app.main:app", "--reload", "--port", "8000" `
    -WorkingDirectory $BackendDir `
    -PassThru `
    -NoNewWindow

Write-Host "Starting Next.js frontend on http://localhost:3000 ..." -ForegroundColor Cyan
$FrontendProc = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c", "npm run dev" `
    -WorkingDirectory $FrontendDir `
    -PassThru `
    -NoNewWindow

Write-Host ""
Write-Host "Both servers are running!" -ForegroundColor Green
Write-Host "  Public Website : http://localhost:3000"
Write-Host "  Staff Portal   : http://localhost:3000/admin"
Write-Host "  API Docs       : http://127.0.0.1:8000/docs"
Write-Host "Press Ctrl+C to stop both servers." -ForegroundColor Yellow
Write-Host ""

try {
    while (-not $BackendProc.HasExited -and -not $FrontendProc.HasExited) {
        Start-Sleep -Milliseconds 500
    }
}
finally {
    Write-Host "Stopping servers..." -ForegroundColor Yellow
    if ($BackendProc -and -not $BackendProc.HasExited) {
        Stop-Process -Id $BackendProc.Id -Force -ErrorAction SilentlyContinue
    }
    if ($FrontendProc -and -not $FrontendProc.HasExited) {
        # Kill cmd.exe and child node processes
        taskkill /PID $FrontendProc.Id /T /F 2>$null | Out-Null
    }
    Write-Host "Stopped." -ForegroundColor Green
}
