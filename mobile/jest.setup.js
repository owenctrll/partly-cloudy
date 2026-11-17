/* eslint-env jest */

// Stand-ins for the native modules the app imports. Under Jest there's no
// phone, so these keep the real ones (and Firebase's web SDK, which Jest
// can't load) out of the tests. Each does the least the app needs: the
// user starts signed out, storage starts empty, and location and icons do
// nothing.

jest.mock('@react-native-firebase/auth', () => {
  const auth = { currentUser: null };
  return {
    getAuth: jest.fn(() => auth),
    onAuthStateChanged: jest.fn((_auth, callback) => {
      callback(null);
      return jest.fn();
    }),
    createUserWithEmailAndPassword: jest.fn(),
    signInWithEmailAndPassword: jest.fn(),
    sendPasswordResetEmail: jest.fn(() => Promise.resolve()),
    signOut: jest.fn(),
    getIdToken: jest.fn(() => Promise.resolve('test-token')),
    EmailAuthProvider: { credential: jest.fn((email, password) => ({ email, password })) },
    reauthenticateWithCredential: jest.fn(() => Promise.resolve()),
    deleteUser: jest.fn(() => Promise.resolve()),
  };
});

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(() => Promise.resolve('test-push-token')),
  deleteToken: jest.fn(() => Promise.resolve()),
  hasPermission: jest.fn(() => Promise.resolve(1)),
  onTokenRefresh: jest.fn(() => jest.fn()),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(() => Promise.resolve(null)),
  setBackgroundMessageHandler: jest.fn(),
}));

// SafeAreaProvider waits for the phone's screen edges before drawing
// anything, which never come under Jest; the library's mock gives it some.
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: jest.fn(),
  setRNConfiguration: jest.fn(),
}));

jest.mock('lottie-react-native', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: View };
});
