@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 goto fail
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=13?0:1)"
if errorlevel 1 goto fail
if /i "%~1"=="--no-open" (
  node.exe scripts\launch.mjs --tap --no-open
) else (
  node.exe scripts\launch.mjs --tap
)
if not errorlevel 1 exit /b 0
:fail
echo TapTap H5 preview failed. Check Node.js 22.13+, output\tap-h5 and port 5196.
echo [%date% %time%] TapTap H5 preview failed. >> tap-preview.log
if /i not "%~1"=="--no-open" pause
exit /b 1
