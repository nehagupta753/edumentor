@echo off
cd /d "%~dp0frontend"
if not exist node_modules\.bin\ng.cmd (
  call npm.cmd ci
  if errorlevel 1 exit /b 1
)
call npm.cmd start
pause
