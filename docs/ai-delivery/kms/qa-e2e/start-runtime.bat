@echo off
cd /d "c:\Integrated System\integrated-system-campaign-second"
start "" cmd /c "npm run dev:flow-runtime > docs\ai-delivery\kms\qa-e2e\flow-runtime-stdout.log 2>&1"
echo STARTED
