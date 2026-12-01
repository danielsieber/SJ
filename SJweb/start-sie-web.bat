@echo off
rem Start the SIE web server on http://localhost:8000 and open it in the browser.
rem Close this window (or press Ctrl+C) to stop the server. See sie\web.py.
title SIE web - http://localhost:8000
setlocal
cd /d "%~dp0"
set "PYTHON=python"
where py >nul 2>nul && set "PYTHON=py"
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start "" http://localhost:8000/"
%PYTHON% -m sie.web %*
set "exit_code=%ERRORLEVEL%"
echo.
if not "%exit_code%"=="0" echo Server stopped with exit code %exit_code%.
pause
exit /b %exit_code%
