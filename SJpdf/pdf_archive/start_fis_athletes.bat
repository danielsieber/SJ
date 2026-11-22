@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=python"
where py >nul 2>nul && set "PYTHON=py"

rem FIS athletes (bib, FIS code) of each competition into fis_athletes.csv of
rem its archive folder. Seasons as argument (start_fis_athletes.bat 2016-2027)
rem or asked here. Empty input: 2016 to the current season.
set "SEASON=%~1"
if "%SEASON%"=="" set /p "SEASON=Saisons (z. B. 2026 oder 2016-2027, leer = alle): "
set "ARGS="
if not "%SEASON%"=="" set "ARGS=--season %SEASON%"

%PYTHON% fis_athletes.py %ARGS%
set "exit_code=%ERRORLEVEL%"
if not "%exit_code%"=="0" (
    echo.
    echo FIS-Athleten failed with exit code %exit_code%.
    pause
    exit /b %exit_code%
)
pause
exit /b %exit_code%
