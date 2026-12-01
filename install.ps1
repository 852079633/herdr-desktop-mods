param(
  [switch]$Force
)

$ErrorActionPreference = "Stop"
$TargetRoot = Join-Path $env:USERPROFILE ".config\herdr-app"
if (-not (Test-Path $TargetRoot)) {
  throw "Herdr Desktop config folder not found: $TargetRoot"
}

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ModNames = @("auto-tabs", "auto-pane", "quick-search", "status-pro", "quota-panel", "ovis-control")

New-Item -ItemType Directory -Force -Path (Join-Path $TargetRoot "layouts") | Out-Null
$layoutSrc = Join-Path $RepoRoot "layouts\custom.json"
$layoutDst = Join-Path $TargetRoot "layouts\custom.json"
if ((Test-Path $layoutDst) -and -not $Force) {
  Write-Host "Skipped existing $layoutDst (use -Force to overwrite)"
} else {
  Copy-Item $layoutSrc $layoutDst -Force
  Write-Host "Installed $layoutDst"
}

foreach ($m in $ModNames) {
  $srcDir = Join-Path $RepoRoot "mods\$m"
  $dstDir = Join-Path $TargetRoot "mods\$m"
  New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
  Get-ChildItem $srcDir -File | Where-Object { $_.Name -notin @("gpui-kit.d.ts", "jsconfig.json") } | ForEach-Object {
    $dstFile = Join-Path $dstDir $_.Name
    if ((Test-Path $dstFile) -and -not $Force) {
      Write-Host "Skipped existing $dstFile (use -Force to overwrite)"
    } else {
      Copy-Item $_.FullName $dstFile -Force
      Write-Host "Installed $dstFile"
    }
  }
}

if (Get-Command herdr-app -ErrorAction SilentlyContinue) {
  foreach ($m in $ModNames) {
    $modPath = Join-Path $TargetRoot "mods\$m"
    & herdr-app check $modPath
    if ($LASTEXITCODE -ne 0) { throw "herdr-app check failed for $m" }
  }
  Write-Host "All mod checks passed. Switch layout with: herdr-app do layout.switch --name custom"
} else {
  Write-Host "herdr-app CLI not found on PATH; skipped automatic checks."
}
