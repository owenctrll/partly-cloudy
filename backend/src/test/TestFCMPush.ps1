
# Partly Cloudy - FCM Push Notification Test
# Run while Spring Boot is running with the dev profile.

param(
    [string]$BaseUrl = "http://localhost:8080",
    [string]$GoogleServicesPath = "../../../mobile/android/app/google-services.json"
)

$ErrorActionPreference = "Stop"

try {
    # 1. Read Firebase API key from google-services.json
    $googleServices = Get-Content $GoogleServicesPath -Raw |
        ConvertFrom-Json

    $apiKey = $googleServices.client[0].api_key[0].current_key

    if (-not $apiKey) {
        throw "Firebase API key not found."
    }

    # 2. Authenticate with Firebase
    $email = "testaccount123@example.com"
    $password = Read-Host "Firebase test account password" -AsSecureString

    $credential = [System.Net.NetworkCredential]::new(
        $email, $password
    )
    $plainPassword = $credential.Password

    $authBody = @{
        email = $email
        password = $plainPassword
        returnSecureToken = $true
    } | ConvertTo-Json

    $authUrl = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$apiKey"

    $auth = Invoke-RestMethod `
        -Uri $authUrl `
        -Method POST `
        -ContentType "application/json" `
        -Body $authBody

    $plainPassword = $null
    $authBody = $null

    $idToken = $auth.idToken

    if (-not $idToken) {
        throw "Firebase authentication failed."
    }

    Write-Host "Firebase authentication successful!" -ForegroundColor Green

    # 3. Ask for saved location ID
    $locationId = "MzIwNjk2MjUyOTc2"

    if ([string]::IsNullOrWhiteSpace($locationId)) {
        throw "Location ID cannot be empty."
    }

    # 4. Send test notification
    $headers = @{
        Authorization = "Bearer $idToken"
    }

    $body = @{
        locationId = $locationId
    } | ConvertTo-Json

    Write-Host "Sending test FCM notification..."

    $result = Invoke-RestMethod `
        -Uri "$BaseUrl/api/notifications/test" `
        -Method POST `
        -Headers $headers `
        -ContentType "application/json" `
        -Body $body

    # 5. Display results
    Write-Host "`nFCM Test Results:" -ForegroundColor Cyan
    $result | ConvertTo-Json

    if ($result.successful -gt 0) {
        Write-Host "Firebase accepted the notification!" -ForegroundColor Green
        Write-Host "Check the Android emulator."
    }
    else {
        Write-Host "No notifications were successfully sent." -ForegroundColor Yellow
    }
}
catch {
    Write-Host "FCM test failed:" -ForegroundColor Red
    Write-Host $_.Exception.Message

    if ($_.Exception.Response) {
        $response = $_.Exception.Response
        $reader = New-Object System.IO.StreamReader(
            $response.GetResponseStream()
        )

        Write-Host "Server response:"
        Write-Host $reader.ReadToEnd()
        $reader.Close()
    }
}