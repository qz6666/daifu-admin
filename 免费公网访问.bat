@echo off
chcp 65001 >nul
title 代付系统 · 免费公网访问

cd /d "%~dp0"

echo.
echo   ==========================================================
echo      代付系统 · 免费公网部署（Cloudflare Tunnel）
echo   ==========================================================
echo.
echo   原理：用 Cloudflare 的免费隧道，把你这台电脑的服务
echo         映射到一个 https 公网地址，别人在哪都能访问。
echo.
echo   优点：完全免费、自带 HTTPS、不用买服务器、不用备案
echo   限制：你的电脑必须开着，关了服务就断
echo.
echo   ----------------------------------------------------------
echo.

if not exist "tools\cloudflared.exe" (
  echo   [错误] 找不到 tools\cloudflared.exe
  echo   请确认 tools 目录里有这个文件。
  echo.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo   [错误] 没有找到 Node.js
  echo   请先安装：https://nodejs.org
  echo.
  pause
  exit /b 1
)

echo   [1/3] 启动服务端...
start "代付服务端" /min cmd /c "node server\index.js"

timeout /t 4 /nobreak >nul

echo   [2/3] 检查服务是否就绪...
node -e "require('http').get('http://127.0.0.1:3000/api/ping',r=>{process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1))"
if errorlevel 1 (
  echo   [错误] 服务端启动失败
  echo   单独运行 node server\index.js 看看报什么错
  echo.
  pause
  exit /b 1
)
echo         服务端已就绪

echo.
echo   [3/3] 建立公网隧道...
echo.
echo   ==========================================================
echo    稍等 10 秒，下面会出现一个 https://xxx.trycloudflare.com
echo    那个就是公网地址，发给别人即可。
echo.
echo    第一次打开可能显示一个 Cloudflare 提示页，
echo    点一下 "Continue" 就进去了。
echo   ==========================================================
echo.

tools\cloudflared.exe tunnel --url http://127.0.0.1:3000 --no-autoupdate

echo.
echo   隧道已关闭。
echo.
pause
