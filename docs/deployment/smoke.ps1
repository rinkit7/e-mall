param(
    [Parameter(Mandatory = $true)][uri]$UserWeb,
    [Parameter(Mandatory = $true)][uri]$AdminWeb
)

$ErrorActionPreference = 'Stop'
$userOrigin = $UserWeb.AbsoluteUri.TrimEnd('/')
$adminOrigin = $AdminWeb.AbsoluteUri.TrimEnd('/')
$adminName = $env:EMALL_ADMIN_USERNAME
if (-not $adminName) { $adminName = 'admin' }
if (-not $env:EMALL_ADMIN_PASSWORD) { throw '请设置验收管理员的 EMALL_ADMIN_PASSWORD' }

function Check([string]$Name, [bool]$Passed) {
    if (-not $Passed) { throw "FAIL $Name" }
    Write-Output "PASS $Name"
}

foreach ($entry in @(
    @{ name = '用户端'; origin = $userOrigin; route = '/orders' },
    @{ name = '运营后台'; origin = $adminOrigin; route = '/order/after-sale' }
)) {
    $page = Invoke-WebRequest -Uri ($entry.origin + $entry.route) -UseBasicParsing -TimeoutSec 10
    Check "$($entry.name)深链接返回应用" ($page.StatusCode -eq 200 -and $page.Content -match 'id="app"')
    $health = Invoke-RestMethod -Uri ($entry.origin + '/api/health') -TimeoutSec 10
    Check "$($entry.name) API 代理" ($health.status -eq 'UP')
}

$products = Invoke-RestMethod -Uri "$userOrigin/api/v1/products?page=1&page_size=1" -TimeoutSec 10
Check '用户端商品接口访问数据库' ($products.code -eq 0 -and $null -ne $products.data.list)

$credentials = @{ username = $adminName; password = $env:EMALL_ADMIN_PASSWORD } | ConvertTo-Json -Compress
$login = @{
    Uri = "$adminOrigin/api/v1/admin/auth/login"
    Method = 'Post'
    ContentType = 'application/json'
    Body = [Text.Encoding]::UTF8.GetBytes($credentials)
    TimeoutSec = 10
}
$session = Invoke-RestMethod @login
Check '代理下管理员登录' ($session.code -eq 0 -and [bool]$session.data.token)

$headers = @{ Authorization = 'Bearer ' + $session.data.token }
$overview = Invoke-RestMethod -Uri "$adminOrigin/api/v1/admin/stats/overview" -Headers $headers -TimeoutSec 10
Check '管理端展示所需的交易统计' ($overview.code -eq 0 -and
    $null -ne $overview.data.today_sales_amount_cent -and $null -ne $overview.data.today_order_count)
