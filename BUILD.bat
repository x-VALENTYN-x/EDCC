@echo off
title ED Command Center - Builder
cd /d "%~dp0"

echo ==================================================
echo   ED COMMAND CENTER - STANDALONE EXE BUILDER
echo ==================================================
echo.

:: Sluit een eventueel draaiende EDCC af zodat geen bestanden op slot staan
taskkill /F /IM "ED Command Center.exe" >nul 2>&1

:: Houd alle caches en tijdelijke bestanden strikt op P:
set "CACHE_ROOT=P:\Projects\_cache"
if not exist "%CACHE_ROOT%\npm" mkdir "%CACHE_ROOT%\npm"
if not exist "%CACHE_ROOT%\electron" mkdir "%CACHE_ROOT%\electron"
if not exist "%CACHE_ROOT%\electron-builder" mkdir "%CACHE_ROOT%\electron-builder"
if not exist "%CACHE_ROOT%\temp" mkdir "%CACHE_ROOT%\temp"

set "NODE_OPTIONS=--tls-max-v1.2"
set "npm_config_cache=%CACHE_ROOT%\npm"
set "electron_config_cache=%CACHE_ROOT%\electron"
set "ELECTRON_BUILDER_CACHE=%CACHE_ROOT%\electron-builder"
set "TEMP=%CACHE_ROOT%\temp"
set "TMP=%CACHE_ROOT%\temp"

:: Stap 1: Installeer packages alleen opnieuw als node_modules ontbreekt
if not exist "node_modules" (
    echo [1/3] node_modules ontbreekt - packages installeren...
    call npm install
    if errorlevel 1 goto :error
) else (
    echo [1/3] node_modules aanwezig - installatie overgeslagen.
)

:: Stap 2: Oude dist-map leegmaken zodat geen oude versies achterblijven
echo.
echo [2/3] Oude dist-map opschonen...
if exist "dist" rmdir /s /q "dist"
if exist "dist" (
    echo [WAARSCHUWING] Kon dist niet volledig wissen. Sluit open bestanden of Verkenner-vensters in dist.
    goto :error
)

:: Stap 3: Bouw Setup.exe en Portable.exe
echo.
echo [3/3] ED Command Center EXE-bestanden bouwen...
call npm run build
if errorlevel 1 goto :error

echo.
echo ==================================================
echo   BUILD GESLAAGD! Bestanden staan in: dist\
echo ==================================================
echo.
explorer "%~dp0dist"
pause
exit /b 0

:error
echo.
echo ==================================================
echo   BUILD MISLUKT - controleer de foutmelding hierboven.
echo ==================================================
echo.
pause
exit /b 1