// Backend base URL. Debug builds use the Spring Boot server on your machine
// (10.0.2.2 is the host machine as seen from the Android emulator); release
// builds use the Cloud Run deployment.

// Cloud Run service partly-cloudy-backend (project partlycloudy-8c8cd, us-central1).
const CLOUD_RUN_URL = 'https://partly-cloudy-backend-487505407271.us-central1.run.app';

const LOCAL_URL = 'http://10.0.2.2:8080';

// Set to true to point a debug build at Cloud Run instead of localhost.
const USE_CLOUD_RUN_IN_DEV = false;

export const API_BASE_URL =
  __DEV__ && !USE_CLOUD_RUN_IN_DEV ? LOCAL_URL : CLOUD_RUN_URL;
