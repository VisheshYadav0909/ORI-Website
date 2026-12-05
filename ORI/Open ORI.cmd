@echo off
rem Starts the ORI site and opens it in the browser. Needs nothing installed: it uses PowerShell, built into Windows.
rem Keep this window open while viewing; close it to stop.
title ORI
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
