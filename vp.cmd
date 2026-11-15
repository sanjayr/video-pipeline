@echo off
rem Run the pipeline with the project's own Python environment: vp run projects\fixture-5s
pushd "%~dp0"
".venv\Scripts\python.exe" -m pipeline %*
set RC=%ERRORLEVEL%
popd
exit /b %RC%
