param([ValidateSet('setup','start','test','stop','db','build')][string]$Action='start')
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$env:PATH="$PWD\.local;$env:PATH"
$env:npm_config_cache="$PWD\.local\cache"
function Invoke-ParcelNpm {
  if(Test-Path .local/npm/bin/npm-cli.js){ & node .local/npm/bin/npm-cli.js @args }
  else { & npm.cmd @args }
  if($LASTEXITCODE){throw "npm failed ($LASTEXITCODE)"}
}
$bin="$PWD\.local\pg\native\bin"
if(!(Test-Path "$bin\pg_ctl.exe")){$bin="$PWD\scripts\pg\node_modules\@embedded-postgres\windows-x64\native\bin"}
$data="$PWD\.local\data"
if($Action -eq 'stop'){
  & "$bin\pg_ctl.exe" -D $data -m fast -w stop
  exit $LASTEXITCODE
}
if($Action -eq 'setup'){
  New-Item -ItemType Directory -Path .local -Force | Out-Null
  if(!(Test-Path "$bin\pg_ctl.exe")){Invoke-ParcelNpm ci --prefix scripts/pg --ignore-scripts}
  Invoke-ParcelNpm ci --ignore-scripts
}
if(!(Test-Path "$bin\postgres.exe")){throw 'Run setup first'}
if(!(Test-Path .env)){
  if(Test-Path "$data\PG_VERSION"){throw 'Missing .env for existing database'}
  $password=[guid]::NewGuid().ToString('N')
  Set-Content -Encoding ascii .env "DATABASE_URL=postgresql://parcel:$password@127.0.0.1:55438/postgres"
}
$line=Get-Content .env | Where-Object {$_ -match '^DATABASE_URL='}
if($line -notmatch '^DATABASE_URL=postgresql://parcel:([A-Za-z0-9_-]+)@127\.0\.0\.1:55438/postgres$'){throw 'Expected a local parcel URL in .env'}
$env:DATABASE_URL=$line.Substring(13)
if(!(Test-Path "$data\PG_VERSION")){
  $tempFile=Join-Path $PWD ('.local/'+[guid]::NewGuid().ToString('N'))
  try {
    Set-Content -Encoding ascii -LiteralPath $tempFile -Value $Matches[1]
    & "$bin\initdb.exe" -D $data -U parcel -A scram-sha-256 --pwfile=$tempFile --locale=C -E UTF8
  } finally {Remove-Item -LiteralPath $tempFile}
  if($LASTEXITCODE){throw 'initdb failed'}
}
& "$bin\pg_ctl.exe" -D $data status | Out-Null
if($LASTEXITCODE){
  # Avoid keeping the calling PowerShell output pipe open through postgres.
  $arguments='-D "{0}" -o "-h 127.0.0.1 -p 55438" -l "{1}" -w start' -f $data,"$PWD\.local\postgres.log"
  $controller=Start-Process -FilePath "$bin\pg_ctl.exe" -ArgumentList $arguments -WindowStyle Hidden -PassThru
  $controller.WaitForExit()
  if($controller.ExitCode){throw 'Check .local/postgres.log'}
}
if($Action -eq 'db'){return}
if($Action -in 'setup','build'){
  Invoke-ParcelNpm run init
  Invoke-ParcelNpm run build
} elseif($Action -eq 'test'){
  Invoke-ParcelNpm test
  Invoke-ParcelNpm run test:ui
} else {Invoke-ParcelNpm start}
