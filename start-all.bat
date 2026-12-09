@echo off
setlocal
cd /d "%~dp0" || exit /b 1

if defined JAVA_HOME set "PATH=%JAVA_HOME%\bin;%PATH%"
for %%T in (java.exe npm.cmd mvn.cmd) do (
    where %%T >nul 2>&1 || (
        echo Required executable %%T was not found on PATH.
        exit /b 1
    )
)

if not exist ".env" (
    echo Copy .env.example to .env and enter your local MySQL credentials and Gemini key.
    exit /b 1
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\start-local-mysql.ps1 || exit /b 1
java scripts\StartupCheck.java || exit /b 1

echo Building the Angular production site...
pushd frontend || exit /b 1
if not exist node_modules\.bin\ng.cmd (
    call npm.cmd ci --no-audit --no-fund
    if errorlevel 1 exit /b 1
)
call npm.cmd run build -- --configuration production || exit /b 1
if not exist "dist\learnai\browser\index.html" (
    echo The Angular production index.html was not generated.
    exit /b 1
)
popd

echo Packaging EduMentor AI...
cd backend || exit /b 1
call mvn.cmd -B -Punified clean package -DskipTests || exit /b 1

echo Starting EduMentor AI. Open http://localhost:8080 once Spring Boot reports that startup is complete.
java -jar target\learning-platform-1.0.0.jar --server.port=8080 --server.address=localhost
exit /b %errorlevel%
