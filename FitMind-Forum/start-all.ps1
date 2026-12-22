# ==============================================================================
# FitJoin Full Stack Launcher (AI Engine + .NET Web API + Angular Frontend)
# ==============================================================================

Write-Host "=============================================================" -ForegroundColor Cyan
Write-Host "   Starting FitJoin Full Application Ecosystem              " -ForegroundColor Green
Write-Host "=============================================================" -ForegroundColor Cyan

# 1. Start Python AI Microservice (Port 8000)
Write-Host "`n[1/3] Launching Python AI Engine (Port 8000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\Ahmad Side\FitJoin-AI-Engine'; Write-Host '--- FitJoin Python AI Microservice ---' -ForegroundColor Green; python app.py"

Start-Sleep -Seconds 2

# 2. Start .NET Web API (Port 5177)
Write-Host "[2/3] Launching ASP.NET Core Web API (Port 5177)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\Ahmad Side\CodeByAhmad-Asp.Net-Core-MVC\WebAPIs\FitMind-API\FitMind-API'; Write-Host '--- FitMind ASP.NET Core Web API ---' -ForegroundColor Cyan; dotnet run --launch-profile 'http'"

Start-Sleep -Seconds 3

# 3. Start Angular Frontend (Port 4200)
Write-Host "[3/3] Launching Angular Frontend (Port 4200)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\Ahmad Side\CodeByAhmad-Angular\FitMind-Forum'; Write-Host '--- FitMind Angular Frontend ---' -ForegroundColor Magenta; npm start"

Write-Host "`n=============================================================" -ForegroundColor Green
Write-Host " All 3 services are launching in separate terminal windows! " -ForegroundColor Green
Write-Host " - AI Microservice: http://127.0.0.1:8000/health             " -ForegroundColor White
Write-Host " - Web API Swagger: http://localhost:5177/swagger            " -ForegroundColor White
Write-Host " - Frontend Forum:  http://localhost:4200                    " -ForegroundColor White
Write-Host "=============================================================" -ForegroundColor Green
