# Connect HQ on this PC to databases whose settings already live on this PC.
# Copies two settings into apps\dashboard\.env.local of this checkout:
#   GAME_DATABASE_URL     from packages\game-database\.env (Donkey Marble Racing)
#   BETTAPE_SUPABASE_URL  and BETTAPE_SUPABASE_KEY from C:\Users\beltr\Betting Log\.env
# Prints setting names only, never values. Safe to run again (skips what is there).
#
# Run from the repo folder:
#   powershell -ExecutionPolicy Bypass -File docs\hq\connect-local.ps1

$ErrorActionPreference = 'Stop'
$repo = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$target = Join-Path $repo 'apps\dashboard\.env.local'

function Read-Env([string]$path) {
  $h = @{}
  if (Test-Path -LiteralPath $path) {
    foreach ($line in Get-Content -LiteralPath $path) {
      if ($line -match '^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        $h[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
      }
    }
  }
  return $h
}

$have = Read-Env $target
$adds = [ordered]@{}

$game = Read-Env (Join-Path $repo 'packages\game-database\.env')
if ($game['GAME_DATABASE_URL'] -and -not $have['GAME_DATABASE_URL']) {
  $adds['GAME_DATABASE_URL'] = $game['GAME_DATABASE_URL']
}

$bet = Read-Env 'C:\Users\beltr\Betting Log\.env'
if ($bet['SUPABASE_URL'] -and $bet['SUPABASE_SERVICE_ROLE_KEY'] -and -not $have['BETTAPE_SUPABASE_URL']) {
  $adds['BETTAPE_SUPABASE_URL'] = $bet['SUPABASE_URL']
  $adds['BETTAPE_SUPABASE_KEY'] = $bet['SUPABASE_SERVICE_ROLE_KEY']
}

if ($adds.Count -eq 0) {
  Write-Host 'Nothing to add. HQ already has these settings.'
} else {
  $lines = @('', '# Added by docs/hq/connect-local.ps1')
  foreach ($k in $adds.Keys) { $lines += "$k=$($adds[$k])" }
  Add-Content -LiteralPath $target -Value $lines -Encoding UTF8
  Write-Host ("Added to apps\dashboard\.env.local: " + ($adds.Keys -join ', '))
}

if (-not $have['ANTHROPIC_API_KEY']) {
  Write-Host 'Not set yet: ANTHROPIC_API_KEY (add it to apps\dashboard\.env.local for the written briefing).'
}
Write-Host 'Restart the dev server (Ctrl+C, then npm run dev:web) and press Run the agent now.'
