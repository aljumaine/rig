@echo off
del "%USERPROFILE%\Desktop\Rig.lnk" 2>nul
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Rig.lnk" 2>nul
echo Shortcuts removed. Delete this folder to remove Rig. Your songs live in %%LOCALAPPDATA%%\Rig and can be deleted there.
pause
