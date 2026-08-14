$ErrorActionPreference = 'Continue'
$base = 'http://localhost:5000'
$curl = 'C:\Windows\System32\curl.exe'

$up = $false
for ($i = 0; $i -lt 25; $i++) {
  Start-Sleep -Seconds 1
  $h = & $curl -s -m 3 "$base/health" 2>$null
  if ($h) { $up = $true; break }
}
Write-Host ("Server ready: " + $up)
if (-not $up) { exit 1 }

function Parse($resp) {
  if (-not $resp) { return $null }
  try { return ($resp | ConvertFrom-Json) } catch { return $null }
}
function Post($path, $body, $tok) {
  $hdr = @('-H', 'Content-Type: application/json')
  if ($tok) { $hdr += @('-H', "Authorization: Bearer $tok") }
  $r = & $curl -s -m 10 -X POST "$base$path" $hdr -d $body 2>$null
  return Parse $r
}
function Get($path, $tok) {
  $hdr = @()
  if ($tok) { $hdr = @('-H', "Authorization: Bearer $tok") }
  $r = & $curl -s -m 10 "$base$path" $hdr 2>$null
  return Parse $r
}

Write-Host '=== 1. BOB LOGIN (curl.exe, fresh conn) ==='
$bob = Post '/api/auth/login' '{"email":"bob@example.com","password":"password123"}' $null
if ($bob) { Write-Host ('Bob OK | tokenLen=' + $bob.data.accessToken.Length) } else { Write-Host 'Bob ERR' }

Write-Host '=== 2. ALICE LOGIN (curl.exe, NO delay after Bob) ==='
$alice = Post '/api/auth/login' '{"email":"alice@example.com","password":"password123"}' $null
if ($alice) { Write-Host ('Alice OK | requires2FA=' + $alice.requires2FA + ' | msg=' + $alice.message) } else { Write-Host 'Alice ERR (empty response)' }

Write-Host '=== 3. CHARLIE LOGIN (curl.exe) ==='
$charlie = Post '/api/auth/login' '{"email":"charlie@example.com","password":"password123"}' $null
if ($charlie) { Write-Host ('Charlie OK | tokenLen=' + $charlie.data.accessToken.Length) } else { Write-Host 'Charlie ERR (empty response)' }

$tok = $bob.data.accessToken

Write-Host '=== 4. analytics/spending-over-time (was date_trunc error) ==='
$an = Get '/api/analytics/spending-over-time?period=monthly' $tok
if ($an) { Write-Host ('Analytics OK | rows=' + ($an.data.Count)) } else { Write-Host 'Analytics ERR' }

Write-Host '=== 5. analytics/balance-history (was date_trunc error) ==='
$bh = Get '/api/analytics/balance-history?period=monthly' $tok
if ($bh) { Write-Host ('BalanceHistory OK | rows=' + ($bh.data.Count)) } else { Write-Host 'BalanceHistory ERR' }

Write-Host '=== 6. P2P transfer Bob->Charlie (regression: was duplicate ref error) ==='
$tr = Post '/api/payments/transfer' '{"amount":25,"recipientEmail":"charlie@example.com","description":"curl regression"}' $tok
if ($tr) { Write-Host ('Transfer OK | status=' + $tr.status + ' | ref=' + $tr.data.referenceNumber + ' | balanceAfter=' + $tr.data.balanceAfter) } else { Write-Host 'Transfer ERR' }

Write-Host '=== 7. Wallet balance (regression) ==='
$wb = Get '/api/wallet/balance' $tok
if ($wb) { Write-Host ('Wallet OK | balance=' + $wb.data.balance) } else { Write-Host 'Wallet ERR' }

Write-Host "=== DONE ==="