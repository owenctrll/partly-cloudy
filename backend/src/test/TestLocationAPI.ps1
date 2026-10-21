# Partly Cloudy - Location REST API verification
# Start Spring Boot before running this script.
# Uses a dedicated Firebase test account. Never commit credentials.
param([string]$BaseUrl = 'http://localhost:8080')

$ErrorActionPreference = 'Stop'
$results = [System.Collections.Generic.List[object]]::new()
$locationId = $null
$headers = @{}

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

    # Set up the HTTP request
    $params = @{
        Uri = "$BaseUrl$Path"
        Method = $Method
        Headers = $RequestHeaders
        UseBasicParsing = $true
        ErrorAction = 'Stop'
    }

    # Only attach a JSON body when one was actually supplied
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
        $message = $_.Exception.Message

        # Extract the HTTP status if the server responded
        if ($null -ne $_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
        }

        # Show unexpected PowerShell errors
        if ($status -eq 0) {
            Write-Host "Request error ($Method $Path): $message"
        }

        return [pscustomobject]@{
            Status = $status
            Body = ''
            Error = $message
        }
    }
}

# Automatically retrieve the Firebase Web API key.
$googleServicesPath = Join-Path $PSScriptRoot '..\..\..\mobile\android\app\google-services.json'

$googleServices = Get-Content $googleServicesPath -Raw | ConvertFrom-Json

$apiKey = $googleServices.client[0].api_key[0].current_key
$email = Read-Host 'Firebase test account email'
$securePassword = Read-Host 'Firebase test account password' -AsSecureString
$credential = [System.Net.NetworkCredential]::new('', $securePassword)
$loginBody = @{ email = $email; password = $credential.Password; returnSecureToken = $true } | ConvertTo-Json
try {
    $auth = Invoke-RestMethod `
        -Uri "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$apiKey" `
        -Method POST -ContentType 'application/json' -Body $loginBody
    if ([string]::IsNullOrWhiteSpace($auth.idToken)) {
        throw 'Firebase did not return an ID token'
    }
    $headers = @{ Authorization = "Bearer $($auth.idToken)" }
    Record-Test 'Firebase sign-in' $true 'ID token received'
}
catch {
    Record-Test 'Firebase sign-in' $false 'Unable to authenticate; check credentials and Firebase project'
    $results | Format-Table -AutoSize
    exit 1
}
finally {
    $loginBody = $null
    $credential = $null
    $securePassword = $null
}

$sample = Send-Request GET '/api/locations/test'
$sampleValid = $false
if ($sample.Status -eq 200) {
    try {
        $data = $sample.Body | ConvertFrom-Json
        $sampleValid = ($data.cityName -eq 'Stillwater' -and $data.stateName -eq 'OK')
    }
    catch { Write-Host "Sample JSON parsing error: $($_.Exception.Message)" }
} 
Record-Test 'GET sample location' $sampleValid "HTTP $($sample.Status), expected Stillwater, OK"

$noAuth = Send-Request GET '/api/locations'
Record-Test 'GET without token' ($noAuth.Status -eq 401) "HTTP $($noAuth.Status), expected 401"

$badAuth = Send-Request GET '/api/locations' @{ Authorization = 'Bearer invalid-token' }
Record-Test 'GET invalid token' ($badAuth.Status -eq 401) "HTTP $($badAuth.Status), expected 401"

$all = Send-Request GET '/api/locations' $headers
$allValid = $false
if ($all.Status -eq 200) {
    try {
        $null = ConvertFrom-Json -InputObject $all.Body
        $allValid = $all.Body.TrimStart().StartsWith('[')
    }
    catch { Write-Host "Locations JSON parsing error: $($_.Exception.Message)" }
}
Record-Test 'GET all locations' $allValid "HTTP $($all.Status), expected JSON array"

$payload = @{
    cityName = 'Stillwater'
    stateName = 'OK'
    placeId = 'test-place-id'
    latitude = 36.1156
    longitude = -97.0584
} | ConvertTo-Json

try {
    $post = Send-Request POST '/api/locations' $headers $payload
    $created = $null
    if ($post.Status -eq 200) {
        try { $created = $post.Body | ConvertFrom-Json }
        catch { Write-Host "POST JSON parsing error: $($_.Exception.Message)" }
    }
    if ($null -ne $created -and $created.created -eq $true -and -not [string]::IsNullOrWhiteSpace($created.locationId)) {
        $locationId = [string]$created.locationId
    }
    Record-Test 'POST create location' ($null -ne $locationId) "HTTP $($post.Status), expected created=true and locationId"

    if ($null -ne $locationId) {
        $one = Send-Request GET "/api/locations/$locationId" $headers
        $oneValid = $false
        if ($one.Status -eq 200) {
            try {
                $obj = $one.Body | ConvertFrom-Json
                $oneValid = (
                    $obj.id -eq $locationId -and
                    $obj.cityName -eq 'Stillwater' -and
                    $obj.stateName -eq 'OK' -and
                    $obj.placeId -eq 'test-place-id' -and
                    [double]$obj.latitude -eq 36.1156 -and
                    [double]$obj.longitude -eq -97.0584
                )
            }
            catch { Write-Host "GET one JSON parsing error: $($_.Exception.Message)" }
        }
        Record-Test 'GET created location by ID' $oneValid "HTTP $($one.Status), expected matching fields"

        $afterCreate = Send-Request GET '/api/locations' $headers
        $listed = $false
        if ($afterCreate.Status -eq 200) {
            try {
                $items = @($afterCreate.Body | ConvertFrom-Json)
                $listed = @($items | Where-Object { $_.id -eq $locationId }).Count -gt 0
            }
            catch { Write-Host "GET all after POST parsing error: $($_.Exception.Message)" }
        }
        Record-Test 'GET all includes created location' $listed "HTTP $($afterCreate.Status), expected new location ID"


        # Update the existing saved location.
        $updatedPayload = @{
            cityName = 'Tulsa'
            stateName = 'OK'
            placeId = 'updated-test-place-id'
            latitude = 36.154
            longitude = -95.993
        } | ConvertTo-Json

        $put = Send-Request PUT "/api/locations/$locationId" $headers $updatedPayload

        $putValid = $false
        if ($put.Status -eq 200) {
            try {
                $updated = $put.Body | ConvertFrom-Json
                $putValid = (
                    $updated.updated -eq $true -and
                    $updated.locationId -eq $locationId
                )
            }
            catch {
                Write-Host "PUT JSON parsing error: $($_.Exception.Message)"
            }
        }

        Record-Test 'PUT update location' $putValid "HTTP $($put.Status), expected updated=true and matching locationId"

        # Retrieve the location again to verify the changes were saved.
        $afterUpdate = Send-Request GET "/api/locations/$locationId" $headers

        $updateSaved = $false
        if ($afterUpdate.Status -eq 200) {
            try {
                $updatedLocation = $afterUpdate.Body | ConvertFrom-Json
                $updateSaved = (
                    $updatedLocation.id -eq $locationId -and
                    $updatedLocation.cityName -eq 'Tulsa' -and
                    $updatedLocation.stateName -eq 'OK' -and
                    $updatedLocation.placeId -eq 'updated-test-place-id' -and
                    [double]$updatedLocation.latitude -eq 36.154 -and
                    [double]$updatedLocation.longitude -eq -95.993
                )
            }
            catch {
                Write-Host "GET updated location parsing error: $($_.Exception.Message)"
            }
        }

        Record-Test 'GET confirms updated location' $updateSaved "HTTP $($afterUpdate.Status), expected updated Tulsa location"


        $delete = Send-Request DELETE "/api/locations/$locationId" $headers
        Record-Test 'DELETE created location' ($delete.Status -eq 204) "HTTP $($delete.Status), expected 204"

        $after = Send-Request GET "/api/locations/$locationId" $headers
        Record-Test 'GET deleted location' ($after.Status -eq 404) "HTTP $($after.Status), expected 404"
        if ($after.Status -eq 404) { $locationId = $null }
    }

    $missing = @{
        cityName = 'Stillwater'
        stateName = 'OK'
        placeId = 'test-place-id'
        latitude = 36.1156
    } | ConvertTo-Json
    $invalid = Send-Request POST '/api/locations' $headers $missing
    Record-Test 'POST missing longitude' ($invalid.Status -eq 400) "HTTP $($invalid.Status), expected 400"
}
finally {
    if ($null -ne $locationId) {
        $cleanup = Send-Request DELETE "/api/locations/$locationId" $headers
        Write-Host "Cleanup attempt for test location: HTTP $($cleanup.Status)"
        if ($cleanup.Status -ne 204 -and $cleanup.Status -ne 404) {
            Write-Warning "Test location $locationId may remain in Firestore."
        }
    }
}

Write-Host "`n--- TEST SUMMARY ---"
$results | Format-Table -AutoSize
$passCount = @($results | Where-Object { $_.Result -eq 'PASS' }).Count
Write-Host "$passCount / $($results.Count) passed"
$reportPath = Join-Path $PSScriptRoot 'LocationAPI-TestResults.csv'
$results | Export-Csv -Path $reportPath -NoTypeInformation
Write-Host "Report saved to: $reportPath"
if ($passCount -ne $results.Count) { exit 1 }

