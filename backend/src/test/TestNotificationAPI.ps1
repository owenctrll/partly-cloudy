# Partly Cloudy - Notification REST API verification
# Start Spring Boot first. Use a dedicated Firebase test account.
# No credentials or tokens are written to the CSV report.
param(
    [string]$BaseUrl = 'http://localhost:8080',
    [string]$GoogleServicesPath = ''
)

$ErrorActionPreference = 'Stop'
$results = [System.Collections.Generic.List[object]]::new()
$headers = @{}
$originalSettings = $null
$settingsChanged = $false
$deviceId = 'notification-api-test-' + [guid]::NewGuid().ToString('N').Substring(0, 12)

function Record-Test([string]$Name, [bool]$Passed, [string]$Details) {
    $results.Add([pscustomobject]@{
        Test = $Name
        Result = $(if ($Passed) { 'PASS' } else { 'FAIL' })
        Details = $Details
    })
    Write-Host "$(if ($Passed) { 'PASS' } else { 'FAIL' }): $Name - $Details"
}

function Send-Request {
    param(
        [string]$Method,
        [string]$Path,
        [hashtable]$RequestHeaders = @{},
        [string]$JsonBody = $null
    )
    $params = @{
        Uri = "$($BaseUrl.TrimEnd('/'))$Path"
        Method = $Method
        Headers = $RequestHeaders
        UseBasicParsing = $true
        ErrorAction = 'Stop'
    }
    if (-not [string]::IsNullOrEmpty($JsonBody)) {
        $params.Body = $JsonBody
        $params.ContentType = 'application/json'
    }
    try {
        $response = Invoke-WebRequest @params
        return [pscustomobject]@{
            Status = [int]$response.StatusCode
            Body = [string]$response.Content
            Error = ''
        }
    }
    catch {
        $status = 0
        if ($null -ne $_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
        }
        if ($status -eq 0) {
            Write-Host "Request error ($Method $Path): $($_.Exception.Message)"
        }
        return [pscustomobject]@{
            Status = $status
            Body = ''
            Error = $_.Exception.Message
        }
    }
}

function Get-JsonObject([string]$Body) {
    if ([string]::IsNullOrWhiteSpace($Body)) { return $null }
    try { return ($Body | ConvertFrom-Json) }
    catch { return $null }
}

function Save-Report {
    Write-Host "`n--- NOTIFICATION API TEST SUMMARY ---"
    $results | Format-Table -AutoSize
    $passCount = @($results | Where-Object { $_.Result -eq 'PASS' }).Count
    Write-Host "$passCount / $($results.Count) passed"
    $reportPath = Join-Path $PSScriptRoot 'NotificationAPI-TestResults.csv'
    $results | Export-Csv -Path $reportPath -NoTypeInformation
    Write-Host "Report saved to: $reportPath"
    if ($passCount -ne $results.Count) { exit 1 }
}

# Find google-services.json whether this script is in backend/, backend/tests/,
# or the same src/test/... directory as the existing location test.
if ([string]::IsNullOrWhiteSpace($GoogleServicesPath)) {
    $candidates = @(
        (Join-Path $PSScriptRoot '..\mobile\android\app\google-services.json'),
        (Join-Path $PSScriptRoot '..\..\mobile\android\app\google-services.json'),
        (Join-Path $PSScriptRoot '..\..\..\mobile\android\app\google-services.json'),
        (Join-Path $PSScriptRoot '..\..\..\..\mobile\android\app\google-services.json')
    )
    $GoogleServicesPath = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $GoogleServicesPath -or -not (Test-Path $GoogleServicesPath)) {
    throw 'Could not find google-services.json. Pass -GoogleServicesPath with its full path.'
}
$googleServices = Get-Content $GoogleServicesPath -Raw | ConvertFrom-Json
$apiKey = $googleServices.client[0].api_key[0].current_key

$email = Read-Host 'Firebase test account email'
$securePassword = Read-Host 'Firebase test account password' -AsSecureString
$credential = [System.Net.NetworkCredential]::new('', $securePassword)
$loginBody = @{ email = $email; password = $credential.Password; returnSecureToken = $true } | ConvertTo-Json
try {
    $auth = Invoke-RestMethod `
        -Uri "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$apiKey" `
        -Method POST -ContentType 'application/json' -Body $loginBody
    if ([string]::IsNullOrWhiteSpace($auth.idToken)) { throw 'No Firebase ID token returned' }
    $headers = @{ Authorization = "Bearer $($auth.idToken)" }
    Record-Test 'Firebase sign-in' $true 'ID token received'
}
catch {
    Write-Host "Firebase authentication error:"
    Write-Host $_.Exception.Message

    Record-Test 'Firebase sign-in' $false 'Unable to authenticate'
    Save-Report
    exit 1
}
finally {
    $loginBody = $null
    $credential = $null
    $securePassword = $null
}

$path = '/api/users/me/notification-settings'

try {
    $noAuth = Send-Request GET $path
    Record-Test 'GET settings without token' ($noAuth.Status -eq 401) "HTTP $($noAuth.Status), expected 401"

    $badAuth = Send-Request GET $path @{ Authorization = 'Bearer invalid-token' }
    Record-Test 'GET settings with invalid token' ($badAuth.Status -eq 401) "HTTP $($badAuth.Status), expected 401"

    $initial = Send-Request GET $path $headers
    $initialData = Get-JsonObject $initial.Body
    $initialValid = ($initial.Status -eq 200 -and $null -ne $initialData -and
        $null -ne $initialData.enabled -and
        -not [string]::IsNullOrWhiteSpace([string]$initialData.notifyFor) -and
        $null -ne $initialData.channels -and $null -ne $initialData.locations)
    Record-Test 'GET notification settings' $initialValid "HTTP $($initial.Status), expected settings object"

    if ($initialValid) {
        # Keep a copy to restore after tests. Note: if GET returned defaults rather
        # than a stored map, restoring will write those defaults to Firestore.
        $originalSettings = $initial.Body

        $newLevel = if ($initialData.notifyFor -eq 'aware') { 'prepare' } else { 'aware' }

    $updatedBody = @{
        enabled = $true
        notifyFor = $newLevel
        channels = @{ push = $true; email = $false }
        locations = @{}
        favorites = @()
        favoritesOnly = $false
        } | ConvertTo-Json -Depth 10
        # Mark for restoration before sending, in case a request succeeds but
        # the response is interrupted.
        $settingsChanged = $true
        $put = Send-Request PUT $path $headers $updatedBody
        $putData = Get-JsonObject $put.Body
        Record-Test 'PUT valid notification settings' `
            ($put.Status -eq 200 -and $null -ne $putData -and $putData.updated -eq $true) `
            "HTTP $($put.Status), expected updated=true"

        $afterPut = Send-Request GET $path $headers
        $saved = Get-JsonObject $afterPut.Body
        $savedValid = ($afterPut.Status -eq 200 -and $null -ne $saved -and
        $saved.notifyFor -eq $newLevel -and
        $saved.enabled -eq $true -and
        $saved.channels.push -eq $true -and
        $saved.channels.email -eq $false -and
        $saved.favoritesOnly -eq $false -and
        $null -ne $saved.favorites -and
        @($saved.favorites).Count -eq 0)
        Record-Test 'GET confirms updated settings' $savedValid `
            "HTTP $($afterPut.Status), expected notifyFor=$newLevel"

        $invalidBody = @{
            enabled = $true
            notifyFor = 'banana'
            channels = @{ push = $true; email = $false }
            locations = @{}
            favorites = @()
            favoritesOnly = $false
        } | ConvertTo-Json -Depth 10
        $invalid = Send-Request PUT $path $headers $invalidBody
        Record-Test 'PUT invalid alert test' ($invalid.Status -eq 400) `
            "HTTP $($invalid.Status), expected 400"

        $afterInvalid = Send-Request GET $path $headers
        $unchanged = Get-JsonObject $afterInvalid.Body
        Record-Test 'Invalid PUT does not change settings' `
            ($afterInvalid.Status -eq 200 -and $null -ne $unchanged -and $unchanged.notifyFor -eq $newLevel) `
            "HTTP $($afterInvalid.Status), expected notifyFor=$newLevel"
    }
    else {
        Record-Test 'PUT valid notification settings' $false 'Skipped: initial GET failed'
        Record-Test 'GET confirms updated settings' $false 'Skipped: initial GET failed'
        Record-Test 'PUT invalid alert level' $false 'Skipped: initial GET failed'
        Record-Test 'Invalid PUT does not change settings' $false 'Skipped: initial GET failed'
    }

    $devicePath = '/api/users/me/device-token'
    $deviceBody = @{
        deviceId = $deviceId
        fcmToken = 'test-fcm-token-not-for-delivery'
    } | ConvertTo-Json

    $register = Send-Request POST $devicePath $headers $deviceBody
    $registered = Get-JsonObject $register.Body
    Record-Test 'POST register device' `
        ($register.Status -eq 200 -and $null -ne $registered -and $registered.registered -eq $true) `
        "HTTP $($register.Status), expected registered=true"

    $missingTokenBody = @{ deviceId = $deviceId } | ConvertTo-Json
    $missingToken = Send-Request POST $devicePath $headers $missingTokenBody
    Record-Test 'POST missing FCM token' ($missingToken.Status -eq 400) `
        "HTTP $($missingToken.Status), expected 400"

    $deviceNoAuth = Send-Request POST $devicePath @{} $deviceBody
    Record-Test 'POST device without token' ($deviceNoAuth.Status -eq 401) `
        "HTTP $($deviceNoAuth.Status), expected 401"
}
finally {
    if ($settingsChanged -and $null -ne $originalSettings) {
        $restore = Send-Request PUT $path $headers $originalSettings
        $restoredData = Get-JsonObject $restore.Body
        Record-Test 'Restore original notification settings' `
            ($restore.Status -eq 200 -and $null -ne $restoredData -and $restoredData.updated -eq $true) `
            "HTTP $($restore.Status), expected updated=true"
    }
    Write-Warning "Test device document '$deviceId' may remain under the test user's devices collection; there is no device DELETE endpoint yet."
}

Save-Report
