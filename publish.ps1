param([Parameter(Mandatory=$true)][ValidatePattern('^[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+$')][string]$Repository)
$RemoteUrl="https://github.com/$Repository.git"
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Invoke-CheckedCommand {
  param([string]$Program, [string[]]$Arguments)
  & $Program @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Failed to run $Program" }
}
if (!$env:VITE_FIREBASE_CONFIG -and !(Test-Path .env.production.local)) {throw 'Missing Firebase configuration'}
Invoke-CheckedCommand npm.cmd @('test')
if (Get-Command java -ErrorAction SilentlyContinue) {
  Invoke-CheckedCommand npm.cmd @('run','rules')
} else {
  Write-Warning 'Java 25 ni na voljo, zato preizkus pravil Firestore ni bil izveden.'
}
$env:VITE_DEMO='false'
Invoke-CheckedCommand npm.cmd @('run','build')
$site=Join-Path $PSScriptRoot '.local/web'
if (!(Test-Path "$site/.git")) {
  Invoke-CheckedCommand git @('clone',$RemoteUrl,$site)
}
if ((git -C $site remote get-url origin) -ne $RemoteUrl) {throw 'Unexpected remote'}
if (!(Select-String -Quiet -Path dist/assets/index-*.js -Pattern 'firebaseapp.com')) {throw 'Missing Firebase domain'}
Copy-Item dist/index.html,dist/favicon.ico,dist/site.webmanifest $site
New-Item -ItemType Directory -Force "$site/icons" | Out-Null
Copy-Item dist/icons/* "$site/icons"
New-Item -ItemType Directory -Force "$site/assets" | Out-Null
# Stare zgrajene datoteke ostanejo dosegljive v zgodovini Git.
Get-ChildItem "$site/assets" -File | Remove-Item
Copy-Item dist/assets/*.js,dist/assets/*.css "$site/assets"
Set-Content -Path "$site/.nojekyll" -Value '' -Encoding ascii
Invoke-CheckedCommand git @('-C',$site,'add','index.html','favicon.ico','site.webmanifest','icons','.nojekyll','assets')
git -C $site diff --cached --quiet
if ($LASTEXITCODE -eq 0) { Write-Output 'Ni sprememb za objavo.'; return }
Invoke-CheckedCommand git @('-C',$site,'commit','-m','Publish application')
Invoke-CheckedCommand git @('-C',$site,'push','origin','HEAD:main')
