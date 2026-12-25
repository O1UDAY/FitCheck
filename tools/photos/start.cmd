@echo off
title Photo maker
set H=%PHOTO_MAKER_HOME%
if "%H%"=="" set H=D:\Wardrobe-ai
"%H%\venv\Scripts\python.exe" "%~dp0maker.py" "%H%"
pause
