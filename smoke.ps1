param(
    [string]$Api = "http://127.0.0.1:8080/api",
    [string]$UserWeb = "http://127.0.0.1:5173",
    [string]$AdminWeb = "http://127.0.0.1:5174",
    [string]$AdminUser = "admin",
    [string]$AdminPass = "admin123"
)

$ErrorActionPreference = "Continue"
$script:fail = 0
$api = $Api.TrimEnd('/')

function Check([string]$name, [bool]$ok, [string]$detail) {
    if ($ok) {
        Write-Host ("[PASS] " + $name + "  " + $detail) -ForegroundColor Green
    } else {
        Write-Host ("[FAIL] " + $name + "  " + $detail) -ForegroundColor Red
        $script:fail++
    }
}

try {
    $c = Invoke-RestMethod -Uri "$api/v1/categories" -Method Get -TimeoutSec 15
    Check "categories" ($c.code -eq 0 -and @($c.data).Count -ge 1) ("count=" + @($c.data).Count)
} catch { Check "categories" $false $_.Exception.Message }

try {
    $p = Invoke-RestMethod -Uri "$api/v1/products?page=1&page_size=5" -Method Get -TimeoutSec 15
    Check "products" ($p.code -eq 0 -and @($p.data.list).Count -ge 1) ("total=" + $p.data.total)
} catch { Check "products" $false $_.Exception.Message }

try {
    $body = @{ username = $AdminUser; password = $AdminPass } | ConvertTo-Json
    $a = Invoke-RestMethod -Uri "$api/v1/admin/auth/login" -Method Post -ContentType "application/json" -Body $body -TimeoutSec 15
    Check "admin login" ($a.code -eq 0 -and $a.data.token) ("admin=" + $AdminUser)
    if ($a.code -eq 0 -and $a.data.token) {
        $headers = @{ Authorization = "Bearer " + $a.data.token }
        $u = Invoke-RestMethod -Uri "$api/v1/admin/users?page=1&page_size=1" -Headers $headers -Method Get -TimeoutSec 15
        Check "admin users" ($u.code -eq 0) ("total=" + $u.data.total)
    }
} catch { Check "admin login" $false $_.Exception.Message }

try {
    $r = Invoke-WebRequest -Uri $UserWeb -UseBasicParsing -TimeoutSec 15
    Check "user web" ($r.StatusCode -eq 200 -and $r.Content.Length -gt 100) ("HTTP " + $r.StatusCode)
} catch { Check "user web" $false $_.Exception.Message }

try {
    $r = Invoke-WebRequest -Uri $AdminWeb -UseBasicParsing -TimeoutSec 15
    Check "admin web" ($r.StatusCode -eq 200 -and $r.Content.Length -gt 100) ("HTTP " + $r.StatusCode)
} catch { Check "admin web" $false $_.Exception.Message }

if ($script:fail -gt 0) {
    Write-Host ("失败项：" + $script:fail) -ForegroundColor Red
    exit 1
}
Write-Host "冒烟全部通过" -ForegroundColor Green
exit 0