@echo off
rem Detiene el kiosco para dar mantenimiento. Vuelve con ABRIR-KIOSCO.bat o al reiniciar el equipo.
echo. > "%LOCALAPPDATA%\Kioskito\PAUSA"
taskkill /im chrome.exe /f >nul 2>&1
taskkill /im node.exe /f >nul 2>&1
echo Kiosco detenido. Para volver a abrirlo: ABRIR-KIOSCO.bat (o reinicia el equipo).
pause
