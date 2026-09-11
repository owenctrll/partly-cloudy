# partly-cloudy

## environment setup

Before running the project, install:

- git
- JDK 21
- Node.js
- Android Studio (see Android setup below)
- an IDE of your choice

Verify each with its version command (e.g. `git --version`, `node -v`) once installed.

Maven does not need to be installed separately — it's bundled with the backend project via the Maven wrapper (`mvnw`).

## clone the repository

```
git clone https://github.com/owenctrll/partly-cloudy.git
cd partly-cloudy
code .
```

## running the backend

Open a terminal in the project directory:

```
cd backend
.\mvnw.cmd spring-boot:run
```

The backend runs at http://localhost:8080. Test endpoint: http://localhost:8080/api/test

## Android setup (one-time)

The mobile app is React Native, built and run through Android Studio's emulator.

1. Install Android Studio. During or after install, make sure these are included (Settings → Languages & Frameworks → Android SDK):
   - Android SDK
   - Android SDK Platform
   - Android SDK Build-Tools
   - Android SDK Command-line Tools
2. Point the project at your SDK. Create `mobile/android/local.properties` (this file is gitignored — you need to create it yourself, it won't come from a clone) containing:
   ```
   sdk.dir=C:\\Users\\yourname\\AppData\\Local\\Android\\Sdk
   ```
   Find your actual SDK path in Android Studio under Settings → Languages & Frameworks → Android SDK.
3. Create an emulator. In Android Studio: Device Manager → Create Virtual Device → choose a phone → choose a system image → finish setup → start the emulator.

You only need to redo this setup if you reinstall Android Studio or switch machines.

## running the mobile app

Make sure the backend is running and an Android emulator is started first (see above).

**1. Install dependencies** (after first clone, or whenever `mobile/package.json` changes):
```
cd mobile
npm install
```

**2. Start Metro**, in its own terminal, and leave it running while you develop:
```
cd mobile
npm start
```
Metro defaults to port 8081. If it says the port's in use and offers to switch to 8082, say no and free up 8081 instead — the app expects Metro on 8081.

**3. Build and run the app**, in a third terminal:
```
cd mobile
npm run android
```
This builds the Android app and installs it on the running emulator.

## Development

Three things need to be running at once, each in its own terminal:

- backend: http://localhost:8080
- Metro bundler (mobile/, `npm start`)
- the Android emulator, with the app installed via `npm run android`
