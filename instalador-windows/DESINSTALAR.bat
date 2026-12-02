@echo off
rem Quita el arranque automatico del kiosco. Los pedidos y el menu se conservan en %LOCALAPPDATA%\Kioskito\perfil
echo. > "%LOCALAPPDATA%\Kioskito\PAUSA"
taskkill /im chrome.exe /f >nul 2>&1
taskkill /im node.exe /f >nul 2>&1
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Kioskito.lnk" >nul 2>&1
echo Kioskito ya no arranca solo. Para volver a instalarlo: INSTALAR.bat
pause
