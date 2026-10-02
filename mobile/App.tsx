/**
 * Partly Cloudy — mobile app entry point.
 *
 * This file decides which screen the user should see based on
 * whether Firebase Authentication says they are signed in.
 */

import React, {useEffect, useState} from 'react';
import {StatusBar} from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

// Firebase Authentication functions.
import {
  getAuth,
  onAuthStateChanged,
} from '@react-native-firebase/auth';

// Login screen shown when the user is signed out.
import TempLoginScreen from './src/screens/TempLoginScreen';

import {DeveloperTestScreen} from './src/screens/DeveloperTestScreen';

// Normal application navigation.
import {AppNavigator} from './src/navigation/AppNavigator';
import {colors} from './src/constants/theme';

// Set to true while testing Firebase/backend functionality.
// Set to false to use the normal application navigation.
const SHOW_DEVELOPER_TESTS = true;

function App() {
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
      <SafeAreaProvider>
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: colors.background,
            justifyContent: 'center',
          }}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />

      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.background,
        }}>
        {/* Show the login screen when nobody is signed in. */}
        {!user && <TempLoginScreen />}

        {/* Show the developer testing screen when testing is enabled. */}
        {user && SHOW_DEVELOPER_TESTS && <DeveloperTestScreen />}

        {/* Show the normal application navigation when developer
            testing is disabled. */}
        {user && !SHOW_DEVELOPER_TESTS && <AppNavigator />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default App;