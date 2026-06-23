@echo off
echo Starting TwinDrive Version 2 Backend...
start cmd /k "cd backend && python main.py"

echo Waiting for backend to initialize...
timeout /t 2 /nobreak >nul

echo Starting TwinDrive AI Version 2 Frontend...
cd frontend
start cmd /k "npm run electron:start"

echo Both services launched successfully!
