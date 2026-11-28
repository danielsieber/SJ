@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=python"
where py >nul 2>nul && set "PYTHON=py"

rem Jumpers of C:\downloaded_FIS_pdf missing in the sheet FIS_Code of SJ-Listen,
rem with substitute FIS codes from 900000 ("Fehlende FIS_Code Archiv.xlsx", data folder).
%PYTHON% missing_jumpers.py %*
set "exit_code=%ERRORLEVEL%"
if not "%exit_code%"=="0" (
    echo.
    echo Fehlende FIS_Code failed with exit code %exit_code%.
    pause
    exit /b %exit_code%
)
for /f "usebackq delims=" %%D in (`%PYTHON% "%~dp0..\sj_paths.py"`) do set "DATA_DIR=%%D"

rem Let Nextcloud upload the new file before Excel locks it (see pdf2xlsx.bat).
if not defined SJPDF_SYNC_WAIT set "SJPDF_SYNC_WAIT=10"
if not "%SJPDF_SYNC_WAIT%"=="0" (
    echo Waiting %SJPDF_SYNC_WAIT% seconds for Nextcloud to upload the workbook ...
    timeout /t %SJPDF_SYNC_WAIT% /nobreak >nul
)
start "" "%DATA_DIR%\Fehlende FIS_Code Archiv.xlsx"
exit /b %exit_code%
