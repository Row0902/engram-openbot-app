param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$SetupArgs = @()
)

$ErrorActionPreference = "Stop"
$jsonMode = $SetupArgs -contains "--json"
$bunBin = Join-Path $HOME ".bun\bin"

if (Test-Path $bunBin) {
  $env:PATH = "$bunBin;$env:PATH"
}

function Fail-WithoutBun {
  $message = "Bun was installed or expected under $bunBin, but bunx is still unavailable on PATH."
  if ($jsonMode) {
    $payload = @{
      ok = $false
      error = @{
        code = "BUN_NOT_AVAILABLE"
        message = $message
      }
    } | ConvertTo-Json -Depth 4
    Write-Output $payload
    exit 1
  }
  Write-Error "engram-openbot install: $message"
  exit 1
}

if (-not (Get-Command bunx -ErrorAction SilentlyContinue)) {
  if ($jsonMode) {
    $installer = Invoke-RestMethod -Uri "https://bun.sh/install.ps1"
    Invoke-Expression $installer | Out-Null
  } else {
    $installer = Invoke-RestMethod -Uri "https://bun.sh/install.ps1"
    Invoke-Expression $installer
  }
  if (Test-Path $bunBin) {
    $env:PATH = "$bunBin;$env:PATH"
  }
}

if (-not (Get-Command bunx -ErrorAction SilentlyContinue)) {
  Fail-WithoutBun
}

$spec = if ($env:ENGRAM_OPENBOT_SPEC) { $env:ENGRAM_OPENBOT_SPEC } else { "engram-openbot@latest" }
& bunx $spec setup @SetupArgs
exit $LASTEXITCODE
