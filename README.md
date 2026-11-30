# Partly Cloudy

An Android weather app built around severe weather alerts. Save the places you care about, get a push notification when the National Weather Service issues an alert there, and read it in plain language: what's happening, when it ends, and what to do.

CS 4273 Software Engineering, Fall 2026. Team: Cooper Blake, Owen Cantrell, Hudson Cox, Axel Ortiz, Riley Wong.

## Features

- Sign up, sign in, password reset, and account deletion (Firebase Authentication)
- US city search (LocationIQ), saved locations, and favorites
- Current conditions, an hourly graph, and a 7-day forecast from the NWS
- A card for the phone's current location, with an offer to save that city
- Active alerts sorted into three plain levels (Take action, Be prepared, Be aware), plus the past 7 days of alerts
- Push notifications for new alerts at saved locations, with settings for each location, alert level, and favorites only
- Forecaster's Take: Google Gemini turns the NWS forecast discussion into a short summary anyone can read
- Light and dark mode

## How it works

- **App** (`mobile/`): React Native 0.87 with TypeScript, Android only. It signs in with Firebase and gets push notifications from Firebase Cloud Messaging. Everything else goes through our backend.
- **Backend** (`backend/`): Java 21 and Spring Boot 4.1 on Google Cloud Run. It calls the NWS, LocationIQ, and Gemini, caches weather in memory, and reads and writes Cloud Firestore.
- **Alerts:** Cloud Scheduler calls the backend every 5 minutes. The backend checks the NWS for alerts at every saved location and sends new ones through FCM.
- **Deploys:** pushing changes under `backend/` to `main` redeploys the backend automatically (Cloud Build).

Production backend: https://partly-cloudy-backend-487505407271.us-central1.run.app

## Setup

Install:

- git
- JDK 21
- Node.js
- Android Studio (see Android setup below)
- the Google Cloud CLI (`gcloud`), to get backend credentials
- an IDE of your choice

Maven doesn't need to be installed. The backend comes with the Maven wrapper (`mvnw`).

```
git clone https://github.com/owenctrll/partly-cloudy.git
cd partly-cloudy
```

`mobile/android/app/google-services.json` (Firebase config) and the shared debug keystore are already in the repo.

## Running the backend

The backend needs access to the Firebase project `partlycloudy-8c8cd`. Ask a teammate to add your Google account, then sign in once:

```
gcloud auth application-default login
```

It also reads these environment variables:

| Variable | Needed? | What it's for |
|---|---|---|
| `LOCATIONIQ_API_KEY` | Yes | City search |
| `GEMINI_API_KEY` | No | Forecaster's Take. Without it, the backend still starts but this feature returns 503. |

Both keys are in Google Cloud Secret Manager (`locationiq-api-key`, `gemini-api-key`).

macOS / Linux:

```
cd backend
export LOCATIONIQ_API_KEY="$(gcloud secrets versions access latest --secret locationiq-api-key --project partlycloudy-8c8cd)"
export GEMINI_API_KEY="$(gcloud secrets versions access latest --secret gemini-api-key --project partlycloudy-8c8cd)"
./mvnw spring-boot:run
```

Windows (PowerShell):

```
cd backend
$env:LOCATIONIQ_API_KEY = gcloud secrets versions access latest --secret locationiq-api-key --project partlycloudy-8c8cd
$env:GEMINI_API_KEY = gcloud secrets versions access latest --secret gemini-api-key --project partlycloudy-8c8cd
.\mvnw.cmd spring-boot:run
```

The backend runs at http://localhost:8080. Test endpoint: http://localhost:8080/api/test

## Android setup (one-time)

1. Install Android Studio. Make sure these are installed (Settings → Languages & Frameworks → Android SDK):
   - Android SDK
   - Android SDK Platform
   - Android SDK Build-Tools
   - Android SDK Command-line Tools
2. Point the project at your SDK. Create `mobile/android/local.properties`. It's gitignored, so you have to make it yourself:
   ```
   # Windows
   sdk.dir=C:\\Users\\yourname\\AppData\\Local\\Android\\Sdk
   # macOS
   sdk.dir=/Users/yourname/Library/Android/sdk
   ```
   Your actual SDK path is shown under Settings → Languages & Frameworks → Android SDK.
3. Create an emulator: Device Manager → Create Virtual Device → pick a phone (we use Medium Phone) → pick a system image → finish → start it.

The app needs Android 7.0 (API 24) or later.

## Running the app

Start the emulator first.

**1. Install dependencies** (after cloning, or whenever `mobile/package.json` changes):
```
cd mobile
npm install
```

**2. Start Metro** in its own terminal and leave it running:
```
cd mobile
npm start
```
Metro uses port 8081. If it offers to switch to 8082, say no and free up 8081 instead, because the app expects 8081.

**3. Build and install the app** in another terminal:
```
cd mobile
npm run android
```

### Which backend the app uses

Set in `mobile/src/constants/api.ts`:

- **Debug builds** use your local backend (`http://10.0.2.2:8080`, which is your computer as seen from the emulator). Start the backend first.
- **Release builds** use the Cloud Run backend.
- To point a debug build at Cloud Run without running the backend locally, set `USE_CLOUD_RUN_IN_DEV = true`. Don't commit that change.

## Development

When working against the local backend, run each of these in its own terminal:

- the backend (http://localhost:8080)
- Metro (`npm start` in `mobile/`)
- the Android emulator, with the app installed via `npm run android`

## Tests

App (Jest):
```
cd mobile
npm test
```

Backend (JUnit and Cucumber):
```
cd backend
./mvnw test        # Windows: .\mvnw.cmd test
```

The Cucumber features are in `backend/src/test/resources/features/`. PowerShell scripts for testing the API end to end are in `backend/src/test/`.

The Forecaster's Take has an opt-in test that calls the real Gemini API on 9 saved forecast discussions (`backend/src/test/resources/afd/`). It's skipped in a normal test run. Run it after changing the prompt (it uses 9 of the 500 free Gemini requests a day):
```
cd backend
GEMINI_API_KEY=... GEMINI_LIVE_OFFICES=saved ./mvnw test -Dtest=GeminiLiveTest
```

## Project layout

```
backend/
  src/main/java/backend/          controllers, Firestore access, notifications
  src/main/java/backend/service/  NWS, LocationIQ, Gemini, weather cache, alert checks
  src/test/                       JUnit, Cucumber, PowerShell API tests
mobile/
  src/screens/                    app screens
  src/components/                 shared UI pieces
  src/services/                   backend calls, current location
  src/notifications/              push notification handling
  src/utils/                      alert levels, formatting
  src/theme/                      colors, light and dark mode
  __tests__/                      Jest tests
```
