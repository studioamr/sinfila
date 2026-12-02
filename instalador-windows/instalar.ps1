# Kioskito - instalador para Windows 10/11
# Deja este equipo como kiosco: Chrome a pantalla completa al prender, imprime sin preguntar,
# no se apaga la pantalla y si alguien cierra el navegador se vuelve a abrir solo.
$ErrorActionPreference = 'Stop'

function Paso($t) { Write-Host ''; Write-Host "== $t" -ForegroundColor Yellow }
function Ok($t)   { Write-Host "   OK  $t" -ForegroundColor Green }
function Ojo($t)  { Write-Host "   OJO $t" -ForegroundColor Red }

$esAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $esAdmin) {
  Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  exit
}

Write-Host ''
Write-Host '  KIOSKITO' -ForegroundColor White
Write-Host '  Instalador del modo kiosco' -ForegroundColor Gray

Paso 'Cobro automatico (Mercado Pago Point)'
$dir = "$env:LOCALAPPDATA\Kioskito"
New-Item -ItemType Directory -Force -Path "$dir\cobro" | Out-Null
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
$fuente = @("$PSScriptRoot\..\cobro", "$PSScriptRoot\cobro") | Where-Object { Test-Path "$_\servidor.js" } | Select-Object -First 1
$conCobro = $false
if (-not $node) {
  Ojo 'No encontre Node.js. Sin el, el personal confirma cada pago con PIN.'
  Write-Host '      Para cobrar en automatico: instala Node.js LTS desde nodejs.org y vuelve a correr este instalador.' -ForegroundColor Gray
} elseif (-not $fuente) {
  Ojo 'No encontre la carpeta cobro junto al instalador. Copia la carpeta completa del proyecto.'
} else {
  Copy-Item "$fuente\servidor.js" "$dir\cobro\servidor.js" -Force
  Copy-Item "$fuente\efectivo.js" "$dir\cobro\efectivo.js" -Force
  if (-not (Test-Path "$dir\cobro\config.json")) { Copy-Item "$fuente\config.ejemplo.json" "$dir\cobro\config.json" }
  $conCobro = $true
  Ok "Servidor de cobro en $dir\cobro (Node: $node)"
  $c = Get-Content "$dir\cobro\config.json" -Raw
  if ($c -match 'PEGA-AQUI') {
    Ojo 'Falta pegar la clave de Mercado Pago y el id de la terminal (ver COBRO-AUTOMATICO.md).'
    Write-Host '      Mientras tanto el kiosco funciona igual: el personal confirma con PIN.' -ForegroundColor Gray
    $r = Read-Host '   Abrir config.json para pegarlos ahora? (s/n)'
    if ($r -match '^[sS]') { Start-Process notepad.exe "$dir\cobro\config.json" -Wait }
  } else { Ok 'config.json ya tiene clave y terminal' }
}

Paso 'Direccion del kiosco'
$restaurante = Read-Host '   Id del restaurante (Enter = gazpachos-boulevard)'
if ([string]::IsNullOrWhiteSpace($restaurante)) { $restaurante = 'gazpachos-boulevard' }
$URL_DEFAULT = if ($conCobro) { "http://127.0.0.1:4801/kiosko.html?cliente=$restaurante" } else { "https://studioamr.github.io/sinfila/kiosko.html?cliente=$restaurante" }
$url = Read-Host "   Enter para usar $URL_DEFAULT (o pega otra)"
if ([string]::IsNullOrWhiteSpace($url)) { $url = $URL_DEFAULT }
Ok $url

Paso 'Buscando Google Chrome'
$rutas = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
           "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
           "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")
$chrome = $rutas | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) {
  Ojo 'No encontre Chrome. Instalalo desde google.com/chrome y vuelve a correr este instalador.'
  Read-Host 'Enter para salir'; exit 1
}
Ok $chrome

Paso 'Creando el arranque del kiosco'
Remove-Item "$dir\PAUSA" -ErrorAction SilentlyContinue
# perfil propio de Chrome: ahi viven el menu editado y los pedidos de este kiosco
$flags = @('--kiosk', '--kiosk-printing', "--user-data-dir=`"$dir\perfil`"", '--no-first-run',
  '--noerrdialogs', '--disable-session-crashed-bubble', '--disable-infobars', '--disable-translate',
  '--disable-features=Translate,TouchpadOverscrollHistoryNavigation', '--overscroll-history-navigation=0',
  '--disable-pinch', '--password-store=basic', '--check-for-update-interval=31536000') -join ' '
$arranqueCobro = ''
if ($conCobro) {
  $batCobro = @"
@echo off
rem Kioskito: servidor de cobro. Si se cierra se vuelve a abrir. Registro en cobro\servidor.log
cd /d "$dir\cobro"
:otra
if exist "$dir\PAUSA" exit /b
"$node" servidor.js >> "$dir\cobro\servidor.log" 2>&1
timeout /t 3 /nobreak >nul
goto otra
"@
  Set-Content -Path "$dir\kioskito-cobro.bat" -Value $batCobro -Encoding ASCII
  # arranca el servidor y espera a que responda (hasta 20 s) antes de abrir Chrome
  $arranqueCobro = @"
start "" /b cmd /c "$dir\kioskito-cobro.bat"
set n=0
:espera
curl -s -o nul http://127.0.0.1:4801/api/salud && goto otra
set /a n+=1
if %n% lss 20 (timeout /t 1 /nobreak >nul & goto espera)
"@
}
$bat = @"
@echo off
rem Kioskito: abre el kiosco y lo vuelve a abrir si se cierra. Para detenerlo: SALIR-DEL-KIOSCO.bat
if /i "%~1"=="arranque" del "$dir\PAUSA" >nul 2>&1
$arranqueCobro
:otra
if exist "$dir\PAUSA" exit /b
start "" /wait "$chrome" $flags "$url"
timeout /t 3 /nobreak >nul
goto otra
"@
Set-Content -Path "$dir\kioskito.bat" -Value $bat -Encoding ASCII
# lanzador invisible (sin ventana negra)
$vbs = 'CreateObject("WScript.Shell").Run """{0}"" arranque", 0, False' -f "$dir\kioskito.bat"
Set-Content -Path "$dir\kioskito.vbs" -Value $vbs -Encoding ASCII
$inicio = [Environment]::GetFolderPath('Startup')
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut("$inicio\Kioskito.lnk")
$lnk.TargetPath = 'wscript.exe'; $lnk.Arguments = "`"$dir\kioskito.vbs`""; $lnk.WorkingDirectory = $dir
$lnk.Save()
Ok 'Arranca solo al iniciar sesion'

Paso 'Energia: que nunca se apague la pantalla ni se duerma'
powercfg /change monitor-timeout-ac 0 | Out-Null
powercfg /change standby-timeout-ac 0 | Out-Null
powercfg /change hibernate-timeout-ac 0 | Out-Null
powercfg /hibernate off 2>$null | Out-Null
Ok 'Pantalla y equipo siempre encendidos'

Paso 'Bloqueando gestos y avisos de Windows'
New-Item -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\EdgeUI' -Force | Out-Null
Set-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\EdgeUI' -Name 'AllowEdgeSwipe' -Value 0 -Type DWord
New-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications' -Force | Out-Null
Set-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications' -Name 'ToastEnabled' -Value 0 -Type DWord
# Windows Update no reinicia mientras hay sesion abierta
New-Item -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU' -Force | Out-Null
Set-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU' -Name 'NoAutoRebootWithLoggedOnUsers' -Value 1 -Type DWord
Ok 'Sin deslizar desde las orillas, sin notificaciones, sin reinicios sorpresa'

Paso 'Impresora de tickets'
$imp = Get-CimInstance Win32_Printer | Where-Object { $_.Name -match '80|POS|Receipt|Thermal|Termica|XP-|EPSON TM|Rongta|ZKTeco|Hoin' } | Select-Object -First 1
if ($imp) {
  Invoke-CimMethod -InputObject $imp -MethodName SetDefaultPrinter | Out-Null
  Ok "Predeterminada: $($imp.Name)"
} else {
  Ojo 'No vi la impresora termica. Conectala, instala su driver y vuelve a correr el instalador.'
  Write-Host '      Impresoras que si veo:' -ForegroundColor Gray
  Get-CimInstance Win32_Printer | ForEach-Object { Write-Host "      - $($_.Name)" -ForegroundColor Gray }
}

Write-Host ''
Write-Host '  LISTO.' -ForegroundColor Green
Write-Host '  Falta (a mano, ver LEEME.txt): inicio de sesion automatico y papel de 80 mm en la impresora.'
$r = Read-Host '  Abrir el kiosco ahora? (s/n)'
if ($r -match '^[sS]') { Start-Process wscript.exe -ArgumentList "`"$dir\kioskito.vbs`"" }
