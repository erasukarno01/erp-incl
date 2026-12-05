@echo off
setlocal
REM ============================================================
REM  PU Rack FULL WIPE (SEKALI KLIK).
REM  Jalankan file ini 2x klik -> dialog UAC muncul -> klik YES.
REM  Target: stock_fg.db di folder ini (DB untuk stock.chaolong-india.com).
REM  Menghapus SEMUA slot aktif + SEMUA history rack.
REM  Aman: preview dulu (dry-run), hitung mundur 10 detik
REM  (tekan Ctrl+C untuk batal), backup otomatis, baru hapus.
REM ============================================================

REM --- Minta hak Admin (memicu dialog UAC) ---
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Meminta hak Admin - klik YES pada dialog UAC...
  powershell -NoProfile -Command "Start-Process '%~f0' -Verb RunAs"
  exit /b
)

cd /d "%~dp0"

REM --- Cari node ---
set NODE=node
where node >nul 2>&1
if %errorlevel% neq 0 set NODE="C:\Program Files\nodejs\node.exe"

echo.
echo === 1. Update kode terbaru (boleh gagal, lanjut dengan kode lokal) ===
git pull
echo.

echo === 2. PREVIEW - apa yang akan dihapus (TANPA menghapus) ===
%NODE% scripts\rack-reset.js --all
if %errorlevel% neq 0 (
  echo [GAGAL] Preview gagal. Batal.
  pause
  exit /b 1
)
echo.
echo Lanjut hapus dalam 10 detik. Tekan Ctrl+C lalu Y untuk BATAL.
timeout /t 10

echo.
echo === 3. EKSEKUSI (backup otomatis dulu) ===
%NODE% scripts\rack-reset.js --all --yes
echo.
echo Selesai. Refresh halaman Rack PU di browser.
pause
