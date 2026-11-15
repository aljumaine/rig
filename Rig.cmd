@echo off
rem Rig: opens the app full screen in Edge's app mode (no tabs or address bar). Chrome is used if Edge is missing.
setlocal
set "HERE=%~dp0"
set "APP=file:///%HERE:\=/%index.html"
set "PROFILE=%LOCALAPPDATA%\Rig\browser"
if not exist "%PROFILE%" mkdir "%PROFILE%"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
set "FLAGS=--app=%APP% --user-data-dir=%PROFILE% --start-fullscreen --autoplay-policy=no-user-gesture-required --disable-features=msEdgeSidebar,msHubApps --no-first-run --no-default-browser-check"
if exist "%EDGE%" ( start "" "%EDGE%" %FLAGS% & exit /b )
if exist "%CHROME%" ( start "" "%CHROME%" %FLAGS% & exit /b )
echo Rig needs Microsoft Edge or Google Chrome. Opening in your default browser instead.
start "" "%APP%"
