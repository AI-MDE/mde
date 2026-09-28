@echo off
cd /d %~dp0
python build_walkthrough.py %* --watch --serve
