@echo off
title Restart Keeping Server
echo ========================================================
echo   Restarting Keeping Server (keeping-server)
echo ========================================================
echo.

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Script ini memerlukan hak akses Administrator!
    echo Silakan klik kanan file ini lalu pilih "Run as administrator".
    echo.
    pause
    exit /b 1
)

echo Menghentikan service keeping-server...
net stop keeping-server 2>nul
if %errorlevel% neq 0 (
    nssm stop keeping-server
)

echo Memulai kembali service keeping-server...
net start keeping-server 2>nul
if %errorlevel% neq 0 (
    nssm start keeping-server
)

echo.
echo ========================================================
echo   Service berhasil di-restart!
echo   Silakan refresh browser (Ctrl + F5) di:
echo   https://stock.chaolong-india.com/
echo ========================================================
echo.
pause
