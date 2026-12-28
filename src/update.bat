@echo off
cd /d "%~dp0"
git add src docs supabase README.md
git commit -m "Sync kitchen state and ETA across devices"
git pull --rebase --autostash
git push
pause
