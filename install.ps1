param(
  [ValidateSet("custom-layout", "auto-title", "quick-search", "quota-monitor", "ovis-control")]
  [string]$Package = "custom-layout",
  [switch]$Force
)

$ErrorActionPreference = "Stop"
$TargetRoot = Join-Path $env:USERPROFILE ".config\herdr-app"
if (-not (Test-Path $TargetRoot)) {
  throw "Herdr Desktop config folder not found: $TargetRoot"
}

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$PkgRoot = Join-Path $RepoRoot $Package
if (-not (Test-Path $PkgRoot)) {
  throw "Package folder not found: $PkgRoot"
}

$LayoutsSrc = Join-Path $PkgRoot "layouts"
if (Test-Path $LayoutsSrc) {
  $LayoutsDst = Join-Path $TargetRoot "layouts"
  New-Item -ItemType Directory -Force -Path $LayoutsDst | Out-Null
  Get-ChildItem $LayoutsSrc -Filter "*.json" | ForEach-Object {
    $dstFile = Join-Path $LayoutsDst $_.Name
    if ((Test-Path $dstFile) -and -not $Force) {
      Write-Host "Skipped existing $dstFile (use -Force to overwrite)"
    } else {
      Copy-Item $_.FullName $dstFile -Force
      Write-Host "Installed $dstFile"
    }
  }
}

$InstalledMods = @()
$ModsSrc = Join-Path $PkgRoot "mods"
if (Test-Path $ModsSrc) {
  Get-ChildItem $ModsSrc -Directory | ForEach-Object {
    $modName = $_.Name
    $InstalledMods += $modName
    $dstDir = Join-Path $TargetRoot "mods\$modName"
    New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
    Get-ChildItem $_.FullName -File | Where-Object { $_.Name -notin @("gpui-kit.d.ts", "jsconfig.json") } | ForEach-Object {
      $dstFile = Join-Path $dstDir $_.Name
      if ((Test-Path $dstFile) -and -not $Force) {
        Write-Host "Skipped existing $dstFile (use -Force to overwrite)"
      } else {
        Copy-Item $_.FullName $dstFile -Force
        Write-Host "Installed $dstFile"
      }
    }
  }
}

if (Get-Command herdr-app -ErrorAction SilentlyContinue) {
  foreach ($m in $InstalledMods) {
    $modPath = Join-Path $TargetRoot "mods\$m"
    & herdr-app check $modPath
    if ($LASTEXITCODE -ne 0) { throw "herdr-app check failed for $m" }
  }
  Write-Host "All checks passed for package '$Package'."
} else {
  Write-Host "herdr-app CLI not found on PATH; skipped automatic checks."
}
