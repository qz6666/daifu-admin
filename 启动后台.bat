@echo off
chcp 65001 >nul
title 代付系统 · 演示服务端

echo.
echo   ========================================
echo      代付系统 · 演示环境
echo   ========================================
echo.
echo   正在启动服务端...
echo.

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo   [错误] 没有找到 Node.js
  echo   请先安装：https://nodejs.org
  echo.
  pause
  exit /b 1
)

echo   管理后台：http://127.0.0.1:3000/admin
echo   API 地址：http://127.0.0.1:3000/api/ping
echo.
echo   按 Ctrl+C 停止服务
echo   ========================================
echo.

start "" "http://127.0.0.1:3000/admin"

node server\index.js

pause
