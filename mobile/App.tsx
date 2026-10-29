/**
 * Partly Cloudy — mobile app entry point.
 *
 * This file decides which screen the user should see based on
 * whether Firebase Authentication says they are signed in.
 */

import React, {useEffect, useState} from 'react';
import {StatusBar, View} from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

// Firebase Authentication functions.
import {
  getAuth,
  onAuthStateChanged,
} from '@react-native-firebase/auth';

// Login screen shown when the user is signed out.
import {LoginScreen} from './src/screens/LoginScreen';

import {DeveloperTestScreen} from './src/screens/DeveloperTestScreen';

// Normal application navigation.
import {AppNavigator} from './src/navigation/AppNavigator';
import {ThemeProvider, useScreenTopColor, useTheme} from './src/theme/ThemeContext';
import {NotificationSettingsProvider} from './src/settings/NotificationSettingsContext';
import {DashboardSettingsProvider} from './src/settings/DashboardSettingsContext';
import {LocationsProvider} from './src/locations/LocationsContext';

// Set to true while testing Firebase/backend functionality.
// Set to false to use the normal application navigation.
const SHOW_DEVELOPER_TESTS = false;

function AppContent() {
  const {colors, scheme} = useTheme();
  // The strip behind the status bar matches the top of the focused screen,
  // which may be tinted by its sky (see useClaimScreenTint).
  const topColor = useScreenTopColor();
  const insets = useSafeAreaInsets();

  // Stores the current Firebase user.
  // null means there is no signed-in user.
  const [user, setUser] = useState<any>(null);

  // Tracks whether Firebase is still checking
  // the authentication state.
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get the Firebase Authentication instance.
    const auth = getAuth();

    // Listen for Firebase authentication changes.
    const unsubscribe = onAuthStateChanged(auth, currentUser => {
      // Store the current Firebase user.
      setUser(currentUser);

      // Firebase has finished checking the user.
      setLoading(false);
    });

    // Stop listening when this component is removed.
    return unsubscribe;
  }, []);

  // Display this while Firebase checks the login state.
  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: 'center',
        }}
      />
    );
  }

  return (
    <>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />

      <View style={{height: insets.top, backgroundColor: topColor}} />
      <SafeAreaView
        edges={['left', 'right', 'bottom']}
        style={{
          flex: 1,
          backgroundColor: colors.background,
        }}>
        {/* Show the login screen when nobody is signed in. */}
        {!user && <LoginScreen />}

        {/* Show the developer testing screen when testing is enabled. */}
        {user && SHOW_DEVELOPER_TESTS && <DeveloperTestScreen />}

        {/* Show the normal application navigation when developer
            testing is disabled. */}
        {user && !SHOW_DEVELOPER_TESTS && (
          <LocationsProvider key={user.uid}>
            <AppNavigator />
          </LocationsProvider>
        )}
      </SafeAreaView>
    </>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <NotificationSettingsProvider>
          <DashboardSettingsProvider>
            <AppContent />
          </DashboardSettingsProvider>
        </NotificationSettingsProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;