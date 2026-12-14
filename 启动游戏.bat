@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22.13 or newer.
  goto fail
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=13?0:1)"
if errorlevel 1 (
  echo Please update Node.js to 22.13 or newer.
  goto fail
)
if not exist "dist\index.html" goto build
if not exist "dist\mobile\Host.glb" goto build
if not exist "dist\assets\Host.glb" goto build
if not exist "dist\assets\Patient.glb" goto build
if not exist "dist\assets\Warden.glb" goto build
if not exist "dist\assets\Orderly.glb" goto build
if not exist "dist\assets\Veil.glb" goto build
if not exist "dist\assets\wheelchair_01.glb" goto build
if not exist "dist\assets\iv-fluid-bag.glb" goto build
if not exist "dist\assets\iv-infusion-pump.glb" goto build
if not exist "dist\assets\oxygen-mask-with-tube.glb" goto build
if not exist "dist\assets\metal-medicine-cabinet.glb" goto build
if not exist "dist\assets\surgical-operating-light.glb" goto build
if not exist "dist\assets\hospital-waiting-room-chairs.glb" goto build
if not exist "dist\assets\hospital-gurney-stretcher.glb" goto build
if not exist "dist\assets\hospital-bedside-cabinet.glb" goto build
if not exist "dist\assets\hollow.ogg" goto build
goto launch
:build
where npm.cmd >nul 2>&1
if errorlevel 1 goto fail
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci --ignore-scripts --no-fund
  if errorlevel 1 goto fail
)
call npm.cmd run build
if errorlevel 1 goto fail
:launch
if /i "%~1"=="--no-open" (
  node.exe scripts\launch.mjs --no-open
) else (
  node.exe scripts\launch.mjs
)
if errorlevel 1 goto fail
exit /b 0
:fail
echo [%date% %time%] Startup error. >> "启动日志.log"
echo Startup failed. See the error above.
if /i not "%~1"=="--no-open" pause
exit /b 1
