@echo off
setlocal enabledelayedexpansion
title Kapps - bandeirinha
set "BASE=%LOCALAPPDATA%\kapps"

if not exist "%BASE%" (
  echo Could not find %BASE%. Is Kapps installed on this PC?
  pause
  exit /b 1
)

rem Pick the highest version number, comparing each component numerically. Sorting by name
rem (/o-n) gets this wrong -- it ranks 1.24.9 above 1.24.38 -- which never mattered while only
rem one app-* folder existed, but Squirrel leaves the previous version behind after an update.
rem Building a zero-padded key (1.24.38 -> 00001.00024.00038) makes a plain string compare correct.
set "VERDIR="
set "BESTKEY="
for /f "delims=" %%D in ('dir "%BASE%\app-*" /b /ad 2^>nul') do (
  set "V=%%D"
  set "V=!V:app-=!"
  for /f "tokens=1-4 delims=." %%a in ("!V!") do (
    set "P1=00000%%a" & set "P2=00000%%b" & set "P3=00000%%c" & set "P4=00000%%d"
    set "KEY=!P1:~-5!.!P2:~-5!.!P3:~-5!.!P4:~-5!"
  )
  if not defined BESTKEY (
    set "BESTKEY=!KEY!"
    set "VERDIR=%%D"
  ) else if "!KEY!" GTR "!BESTKEY!" (
    set "BESTKEY=!KEY!"
    set "VERDIR=%%D"
  )
)

if not defined VERDIR (
  echo No app-* folder found under %BASE%.
  pause
  exit /b 1
)

set "EXE=%BASE%\%VERDIR%\Kapps.exe"
set "RES=%BASE%\%VERDIR%\resources"
set "ASAR=%RES%\app.asar"
set "BAK=%RES%\app.asar.original-backup"

if not exist "%EXE%" (
  echo Could not find %EXE%
  pause
  exit /b 1
)

echo Using Kapps install: %BASE%\%VERDIR%
echo.
echo   1 - Apply country flags only  (starts from the original Kapps)
echo   2 - Restore original Kapps  (removes all mods)
echo.
echo   (if nothing is pressed, option 1 runs in 10 seconds)
echo.
choice /c 12 /n /t 10 /d 1 /m "Choose 1 or 2: "
if errorlevel 2 goto RESTORE_ONLY
goto APPLY


:APPLY
rem find the .js before touching anything

set "JS="
for /f "delims=" %%F in ('dir /b /a-d /o-d "%~dp0bandeirinha.js" 2^>nul') do (
  if not defined JS set "JS=%~dp0%%F"
)
if not defined JS (
  echo.
  echo Could not find the update .js file next to this .bat. Nothing was changed.
  echo Put bandeirinha.js in the same folder as this .bat and run it again.
  pause
  exit /b 1
)
echo.
echo Using: %JS%
call :CLOSE_KAPPS
call :RESTORE
if errorlevel 1 (
  pause
  exit /b 1
)
echo.
echo Applying mods...
echo.
rem runs the .js with Kapps' own Node (no Node.js / PowerShell needed)
pushd "%~dp0"
set ELECTRON_RUN_AS_NODE=1
"%EXE%" "%JS%" "%ASAR%"
set "RC=%ERRORLEVEL%"
set ELECTRON_RUN_AS_NODE=
popd
echo.
if not "%RC%"=="0" (
  echo ERROR while applying. Kapps was left with the ORIGINAL file ^(no mods^).
  pause
  exit /b %RC%
)
echo Done! Mods applied.
echo.
choice /c YN /n /t 10 /d Y /m "Open Kapps now? (Y/N, opens in 10 s): "
if errorlevel 2 exit /b 0
call :OPEN_KAPPS
exit /b 0


:RESTORE_ONLY
if not exist "%BAK%" (
  echo.
  echo No backup found in %RES%
  echo Kapps is already the original ^(no mods installed^). Nothing was changed.
  pause
  exit /b 0
)
call :CLOSE_KAPPS
call :RESTORE
if errorlevel 1 (
  pause
  exit /b 1
)
echo.
echo Done! Original Kapps restored, all mods removed.
echo To install the mods again, run this file and choose option 1.
echo.
choice /c YN /n /t 10 /d Y /m "Open Kapps now? (Y/N, opens in 10 s): "
if errorlevel 2 exit /b 0
call :OPEN_KAPPS
exit /b 0


rem ---------------------------------------------------------------------------------
rem Close Kapps (if running) so app.asar is not locked
:CLOSE_KAPPS
tasklist /fi "imagename eq Kapps.exe" 2>nul | find /i "Kapps.exe" >nul
if not errorlevel 1 (
  echo.
  echo Closing Kapps...
  taskkill /im Kapps.exe /f >nul 2>&1
  timeout /t 2 /nobreak >nul
)
exit /b 0


rem Open Kapps the same way the Start menu shortcut does (Update.exe), or Kapps.exe directly
:OPEN_KAPPS
if exist "%BASE%\Update.exe" (
  start "" "%BASE%\Update.exe" --processStart "Kapps.exe"
) else (
  start "" "%EXE%"
)
exit /b 0


rem Delete the modded app.asar and rename app.asar.original-backup -> app.asar.
rem No backup = the current app.asar is already the original (never modded): leave it alone.
:RESTORE
if not exist "%BAK%" (
  echo.
  echo No backup in %RES%
  echo ^(the current app.asar is already the original^) - nothing to restore.
  exit /b 0
)
if exist "%ASAR%" del /f /q "%ASAR%"
if exist "%ASAR%" (
  echo.
  echo ERROR: could not delete app.asar. Quit Kapps from the tray icon ^(Quit Kapps^) and try again.
  exit /b 1
)
ren "%BAK%" app.asar
if not exist "%ASAR%" (
  echo.
  echo ERROR: could not rename the backup. It is still at: %BAK%
  exit /b 1
)
echo.
echo Original restored: app.asar.original-backup -^> app.asar
exit /b 0
