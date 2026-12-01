@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 (
  py -3 serve.py
  if not errorlevel 1 exit /b 0
)
where python >nul 2>&1
if not errorlevel 1 (
  python serve.py
  if not errorlevel 1 exit /b 0
)
echo Unable to start the local server. Install Python 3 or check the error above.
pause
exit /b 1
