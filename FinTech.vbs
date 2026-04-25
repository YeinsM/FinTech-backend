Set WshShell = CreateObject("WScript.Shell")
WshShell.Run """" & Replace(WScript.ScriptFullName, "FinTech.vbs", "start_app.bat") & """", 1, False
