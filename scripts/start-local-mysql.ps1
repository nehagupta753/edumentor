$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$settings = Get-Content -LiteralPath (Join-Path $project '.env')
if ($settings -notcontains 'PROJECT_MYSQL=true') { exit 0 }
$port = 33316
$mysql = Join-Path $env:ProgramFiles 'MySQL\MySQL Server 8.0\bin'
$data = Join-Path $project '.qa\mysql'
function Test-ProjectDatabase {
    $ErrorActionPreference = 'Continue'
    & (Join-Path $mysql 'mysqladmin.exe') --no-defaults --host=127.0.0.1 "--port=$port" --connect-timeout=1 ping 2>$null | Out-Null
    return $LASTEXITCODE -eq 0
}
if (Test-ProjectDatabase) { exit 0 }
$process = Start-Process -FilePath (Join-Path $mysql 'mysqld.exe') -WindowStyle Hidden -PassThru -ArgumentList @('--no-defaults', "--datadir=`"$data`"", '--bind-address=127.0.0.1', "--port=$port", '--mysqlx=OFF')
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    if ($process.HasExited) { throw "Project MySQL stopped. Check the error log in $data." }
    if (Test-ProjectDatabase) { exit 0 }
    Start-Sleep -Seconds 1
}
throw 'Project MySQL did not become ready within 30 seconds.'
