module.exports = {
  preset: '@react-native/jest-preset',
  // React Navigation ships untranspiled ESM; let Babel transform it.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-screens|react-native-safe-area-context)/)',
  ],
};
