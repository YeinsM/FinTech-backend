@echo off
:: Crea un acceso directo en el Escritorio para FinTech
set "SCRIPT_DIR=%~dp0"
set "SHORTCUT=%USERPROFILE%\Desktop\FinTech Simulator.lnk"
set "VBS_TEMP=%TEMP%\create_shortcut.vbs"

echo Set oWS = WScript.CreateObject("WScript.Shell") > "%VBS_TEMP%"
echo sLinkFile = "%SHORTCUT%" >> "%VBS_TEMP%"
echo Set oLink = oWS.CreateShortcut(sLinkFile) >> "%VBS_TEMP%"
echo oLink.TargetPath = "%SCRIPT_DIR%start_app.bat" >> "%VBS_TEMP%"
echo oLink.WorkingDirectory = "%SCRIPT_DIR%" >> "%VBS_TEMP%"
echo oLink.Description = "FinTech Withdrawal Simulator" >> "%VBS_TEMP%"
echo oLink.WindowStyle = 1 >> "%VBS_TEMP%"
echo oLink.Save >> "%VBS_TEMP%"

cscript /nologo "%VBS_TEMP%"
del "%VBS_TEMP%"

echo.
echo Acceso directo creado en el Escritorio: "FinTech Simulator"
echo.
pause
