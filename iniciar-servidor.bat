@echo off
REM Abre la herramienta con un servidor local para que datos.json se cargue solo.
REM Requiere Python instalado (https://www.python.org).
cd /d "%~dp0"
start "Servidor de la herramienta (cierre esta ventana para detenerlo)" cmd /k "python -m http.server 8000 || py -m http.server 8000"
timeout /t 2 >nul
start "" http://localhost:8000/index.html
