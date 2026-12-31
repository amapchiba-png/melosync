@echo off
chcp 65001 >nul
powershell -ExecutionPolicy Bypass -File "%~dp0Install-MeloSync-Desktop.ps1"
echo.
echo デスクトップとスタートメニューに「MeloSync」アプリアイコンを作成しました！
pause
