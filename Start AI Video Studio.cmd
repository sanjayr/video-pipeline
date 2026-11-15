@echo off
title AI Video Studio
cd /d "%~dp0"
".venv\Scripts\python.exe" -m pipeline ui
pause
