module.exports = {
  preset: '@react-native/jest-preset',
  // Mocks for native modules (Firebase, safe area, storage, location, Lottie).
  setupFiles: ['<rootDir>/jest.setup.js'],
  // React Navigation ships untranspiled ESM; let Babel transform it.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-screens|react-native-safe-area-context|@react-native-async-storage)/)',
  ],
};
