@echo off
setlocal
cd /d "%~dp0"
title 41 Card Battle - Local Game

echo ==========================================
echo       41 CARD BATTLE - LOCAL PREVIEW
echo ==========================================
echo.
echo [INFO] Menjalankan server bawaan Windows...
echo [INFO] Tidak memerlukan Python atau instalasi tambahan.
echo.

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
set "ERR=%ERRORLEVEL%"
if not "%ERR%"=="0" (
  echo.
  echo [ERROR] Server berhenti dengan kode %ERR%.
)
echo.
echo Tekan tombol apa saja untuk menutup jendela ini.
pause >nul
exit /b %ERR%
