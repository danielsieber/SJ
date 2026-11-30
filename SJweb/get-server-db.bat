@echo off
rem Copy the SIE database of the server (sieberlab) to C:\SJdata\sie.db.
rem The old local DB is kept in C:\SJdata\backups. See sie\server_db.py.
setlocal
cd /d "%~dp0"
set "PYTHON=python"
where py >nul 2>nul && set "PYTHON=py"
%PYTHON% -m sie.server_db %*
set "exit_code=%ERRORLEVEL%"
echo.
if not "%exit_code%"=="0" echo Copy failed with exit code %exit_code%.
pause
exit /b %exit_code%
