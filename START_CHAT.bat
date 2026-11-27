@echo off
title VESPER - start chat
cd /d "%~dp0"

start "" wscript.exe "%~dp0RUN_SERVER_HIDDEN.vbs"
ping -n 3 127.0.0.1 >nul
start "" "http://localhost:8000/index.html"
