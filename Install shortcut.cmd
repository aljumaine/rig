@echo off
rem Puts a "Rig" shortcut on the Start menu and the desktop, so you can pin it like any app.
setlocal
set "HERE=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
 "$w = New-Object -ComObject WScript.Shell; foreach ($dir in @([Environment]::GetFolderPath('Desktop'), ([Environment]::GetFolderPath('StartMenu') + '\Programs'))) { $s = $w.CreateShortcut($dir + '\Rig.lnk'); $s.TargetPath = '%HERE%Rig.cmd'; $s.WorkingDirectory = '%HERE%'; $s.IconLocation = '%HERE%rig.ico'; $s.Description = 'Rig music studio'; $s.WindowStyle = 7; $s.Save() }"
echo Done. Rig is on your desktop and Start menu. You can now pin it to Start or the taskbar.
pause
